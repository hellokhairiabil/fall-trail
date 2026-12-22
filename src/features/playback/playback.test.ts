import { describe, expect, it } from 'vitest'
import { exampleProject as shop, type Flow, type Project } from '../project'
import { simulateFlow, type Target } from '../simulation'
import { captionOf, endingOf } from './captions'
import { progressAfter } from './progress'

const checkout = shop.flows[0]!
const run = (target: Target | null, flow: Flow = checkout, services = shop.services) => simulateFlow(flow, services, target)

describe('progressAfter', () => {
  it('reveals services and hits one step at a time', () => {
    const impact = run({ serviceId: 'payment' })
    expect(progressAfter(checkout, impact, 0)).toEqual({
      services: { web: 'ok', order: 'waiting', stock: 'waiting', payment: 'waiting', queue: 'waiting', notif: 'waiting' },
      hits: ['waiting', 'waiting', 'waiting', 'waiting', 'waiting'],
    })
    const atBreak = progressAfter(checkout, impact, 3)
    expect(atBreak.hits).toEqual(['go', 'go', 'broken', 'waiting', 'waiting'])
    expect(atBreak.services).toMatchObject({ web: 'ok', order: 'failed', stock: 'ok', payment: 'down', queue: 'waiting' })
    expect(progressAfter(checkout, impact).hits).toEqual(['error', 'go', 'broken', 'skipped', 'skipped'])
  })

  it('shows a queue filling up without failing it', () => {
    const impact = run({ serviceId: 'notif' })
    expect(progressAfter(checkout, impact, 5).services['queue']).toBe('ok')
    expect(progressAfter(checkout, impact, 6)).toMatchObject({ services: { queue: 'backlog', notif: 'down' } })
  })

  it('ends exactly where the simulation ends, whatever is down', () => {
    const extra: Project = {
      services: ['web', 'a', 'b', 'x', 'q', 'w'].map((id) => ({
        id,
        name: id,
        type: id === 'web' ? 'fe' : id === 'q' ? 'queue' : 'be',
        address: '',
      })),
      flows: [
        ['web>a', 'a>q', 'q>w', 'w>x', 'a>b'],
        ['web>a', 'a>q', 'a>x', 'q>w'],
        ['web>a', 'a>b', 'b>a', 'a>x'],
        ['web>a', 'a>q', 'q>x', 'q>w', 'w>b'],
      ].map((pairs, f) => ({
        id: `f${f}`,
        name: `f${f}`,
        hits: pairs.map((pair, i) => ({ id: `${f}-${i}`, from: pair.split('>')[0]!, to: pair.split('>')[1]!, endpoint: 'GET' })),
      })),
    }
    for (const project of [shop, extra]) {
      for (const flow of project.flows) {
        for (const target of [null, ...project.services.map((s) => ({ serviceId: s.id }))]) {
          const impact = run(target, flow, project.services)
          expect(progressAfter(flow, impact).services, `${flow.id}, ${target?.serviceId}`).toEqual(impact.services)
        }
      }
    }
  })
})

describe('captions', () => {
  const told = (target: Target | null) => {
    const impact = run(target)
    return [...impact.trace.map((step) => captionOf(step, checkout, shop.services)), endingOf(impact, checkout, shop.services)]
  }

  it('tells a broken checkout as a story', () => {
    expect(told({ serviceId: 'payment' })).toEqual([
      'Hit 1. shop-web calls order-api, POST /orders.',
      'Hit 2. order-api calls stock-api, POST /reserve.',
      'Hit 3. order-api calls payment-api, POST /charge. No answer.',
      'order-api fails, so shop-web gets an error.',
      'Checkout ends in an error at hit 3.',
    ])
  })

  it('tells a delayed one differently', () => {
    expect(told({ serviceId: 'notif' }).slice(3)).toEqual([
      'Hit 4. order-api publishes to order-queue.',
      'Hit 5. notif-worker is not there to pick it up.',
      'The message stays in order-queue.',
      'Checkout finishes, but the work after hit 5 waits.',
    ])
  })

  it('says when there is nothing to replay', () => {
    expect(told({ serviceId: 'web' })).toEqual(['Checkout cannot start. shop-web is down.'])
    expect(told(null).at(-1)).toBe('Checkout finishes.')
  })
})
