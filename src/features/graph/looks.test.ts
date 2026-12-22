import { describe, expect, it } from 'vitest'
import { progressAfter } from '../playback'
import { exampleProject as shop } from '../project'
import { simulate, type Target } from '../simulation'
import { linksOf } from './links'
import { cascade, lineLooks } from './looks'

const checkout = shop.flows[0]!
const looks = (target: Target | null) =>
  lineLooks(linksOf(shop), checkout, progressAfter(checkout, simulate(shop, target).flows['checkout']!).hits)

describe('lineLooks', () => {
  it('numbers the lines of the selected flow and leaves the others aside', () => {
    expect(looks(null)).toMatchObject({
      'web>order': { state: 'go', numbers: [1] },
      'queue>notif': { state: 'go', numbers: [5] },
      'web>stock': { state: 'aside', numbers: [] },
    })
  })

  it('shows where a flow broke, where the error went, and what was never called', () => {
    expect(looks({ serviceId: 'payment' })).toMatchObject({
      'web>order': { state: 'error' },
      'order>stock': { state: 'go' },
      'order>payment': { state: 'broken' },
      'order>queue': { state: 'skipped' },
    })
  })

  it('lets the loudest hit decide when two share a line', () => {
    const twice = { ...checkout, hits: [checkout.hits[0]!, checkout.hits[2]!, checkout.hits[2]!] }
    expect(lineLooks(linksOf(shop), twice, ['go', 'broken', 'go'])['order>payment']).toEqual({ state: 'broken', numbers: [2, 3] })
  })
})

it('orders the fall from the dead service back to the frontend, idle ones last', () => {
  const target = { serviceId: 'payment' }
  expect(cascade(shop, simulate(shop, target))).toEqual({ payment: 0, order: 1, web: 2, stock: 3, queue: 3, notif: 3 })
})
