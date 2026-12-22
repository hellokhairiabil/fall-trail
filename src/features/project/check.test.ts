import { describe, expect, it } from 'vitest'
import { canSimulate, checkFlow, checkServices } from './check'
import { exampleProject } from './example'
import type { Flow, Service } from './types'

const services: Service[] = [
  { id: 'web', name: 'web', type: 'fe', address: '' },
  { id: 'a', name: 'a', type: 'be', address: '' },
  { id: 'b', name: 'b', type: 'be', address: '' },
  { id: 'q', name: 'q', type: 'queue', address: 'queue://q' },
  { id: 'r', name: 'r', type: 'queue', address: 'queue://r' },
]
const flow = (...pairs: [string, string][]): Flow => ({
  id: 'f',
  name: 'f',
  hits: pairs.map(([from, to], i) => ({ id: `h${i + 1}`, from, to, endpoint: '' })),
})

describe('checkFlow', () => {
  it('accepts every flow of the example', () => {
    for (const f of exampleProject.flows) expect(canSimulate(checkFlow(f, exampleProject.services))).toBe(true)
  })

  it('accepts a backend that starts a flow and one that is called back', () => {
    expect(canSimulate(checkFlow(flow(['a', 'b'], ['b', 'a'], ['a', 'q'], ['q', 'b']), services))).toBe(true)
  })

  it.each([
    ['nothing picked as caller', flow(['', 'a']), { h1: 'Pick who makes this hit.' }],
    ['nothing picked as target', flow(['web', '']), { h1: 'Pick what gets hit.' }],
    ['a service that was removed', flow(['web', 'gone']), { h1: 'Pick what gets hit.' }],
    ['a service hitting itself', flow(['web', 'a'], ['a', 'a']), { h2: 'A service cannot hit itself.' }],
    ['a flow that starts at a queue', flow(['q', 'a']), { h1: 'A flow starts at a frontend or a backend.' }],
    ['a frontend publishing', flow(['web', 'q']), { h1: 'A frontend can only hit a backend.' }],
    ['a backend hitting a frontend', flow(['web', 'a'], ['a', 'web']), { h2: 'A backend can hit another backend or a queue.' }],
    ['a queue feeding a queue', flow(['web', 'a'], ['a', 'q'], ['q', 'r']), { h3: 'A queue can only be read by a backend.' }],
    ['a caller nobody reached', flow(['web', 'a'], ['b', 'a']), { h2: 'b is not reached before this hit.' }],
  ])('explains %s', (_, f, hits) => {
    expect(checkFlow(f, services)).toEqual({ flow: null, hits })
  })

  it('asks for a hit when the flow is empty', () => {
    const check = checkFlow(flow(), services)
    expect(check.flow).toBe('Add at least one hit.')
    expect(canSimulate(check)).toBe(false)
  })
})

describe('checkServices', () => {
  it('has nothing to say about the example', () => {
    expect(checkServices(exampleProject.services)).toEqual({})
  })

  it('notes missing names, repeated names and shared topics', () => {
    const notes = checkServices([
      { id: '1', name: 'orders', type: 'be', address: '' },
      { id: '2', name: ' orders ', type: 'be', address: '' },
      { id: '3', name: '  ', type: 'be', address: '' },
      { id: '4', name: 'created', type: 'queue', address: 'queue://order' },
      { id: '5', name: 'updated', type: 'queue', address: 'queue://order' },
    ])
    expect(notes).toEqual({
      2: 'Another service is already called orders.',
      3: 'Give this service a name.',
      5: 'created already uses this topic.',
    })
  })
})
