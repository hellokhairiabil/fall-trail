import { describe, expect, it } from 'vitest'
import { exampleProject as shop, type Project } from '../project'
import { simulate, type Target } from '../simulation'
import { readOut } from './read-out'
import { flowWords, serviceWords } from './words'

const read = (project: Project, target: Target | null) => {
  const { headline, lines } = readOut(project, target, simulate(project, target))
  return [headline, ...lines.map((l) => `${l.label}: ${l.text}`)]
}

describe('the outcome in words', () => {
  it('names what breaks, who it takes along, and what still works', () => {
    expect(read(shop, { serviceId: 'payment' })).toEqual([
      'payment-api is down',
      'Broken: Checkout at hit 3',
      'Failing: shop-web, order-api',
      'Still fine: View orders, Browse items',
    ])
  })

  it('says a queue holds the work when its reader is gone', () => {
    expect(read(shop, { serviceId: 'notif' })).toEqual([
      'notif-worker is down',
      'Delayed: Checkout at hit 5',
      'Backed up: order-queue',
      'Still fine: View orders, Browse items',
    ])
  })

  it('names the endpoint when only that is down', () => {
    expect(read(shop, { serviceId: 'order', endpoint: 'POST /orders' })).toEqual([
      'POST /orders on order-api is down',
      'Broken: Checkout at hit 1',
      'Failing: shop-web',
      'Still fine: View orders, Browse items',
    ])
  })

  it('says flows do not start when the frontend is gone', () => {
    expect(read(shop, { serviceId: 'web' })).toEqual([
      'shop-web is down',
      'Not started: Checkout, View orders, Browse items',
    ])
  })

  it('has nothing to report when nothing is down, except flows that are not filled in', () => {
    expect(read(shop, null)).toEqual(['Everything is running'])
    const draft: Project = { ...shop, flows: [...shop.flows, { id: 'x', name: ' ', hits: [] }] }
    expect(read(draft, null)).toEqual(['Everything is running', 'Incomplete: Unnamed flow'])
  })
})

it('only counts flows when a status is not the same in all of them', () => {
  expect(serviceWords({ status: 'failed', flows: 1, of: 2 })).toEqual({ words: 'Failing in 1/2 flows', short: 'Failing 1/2' })
  expect(serviceWords({ status: 'down', flows: 2, of: 2 })).toEqual({ words: 'Down', short: 'Down' })
  expect(serviceWords({ status: 'down', flows: 0, of: 0 })).toEqual({ words: 'Down', short: 'Down' })
  expect(serviceWords({ status: 'ok', flows: 1, of: 2 })).toEqual({ words: 'OK', short: 'OK' })
  const { flows } = simulate(shop, { serviceId: 'payment' })
  expect(Object.values(flows).map(flowWords)).toEqual(['Broken at hit 3', 'OK', 'OK'])
})
