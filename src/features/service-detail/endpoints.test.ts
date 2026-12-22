import { expect, it } from 'vitest'
import { exampleProject as shop, type Project } from '../project'
import { endpointsOf } from './endpoints'

it('lists every endpoint of a service once, with its full address and who calls it', () => {
  expect(endpointsOf(shop, 'order')).toEqual([
    { endpoint: 'POST /orders', address: 'https://order.shop.example/orders', flows: ['Checkout'] },
    { endpoint: 'GET /orders', address: 'https://order.shop.example/orders', flows: ['View orders'] },
  ])
  const checkout = shop.flows[0]!
  const twice: Project = { ...shop, flows: [checkout, { ...checkout, id: 'copy', name: 'Reorder' }] }
  expect(endpointsOf(twice, 'payment').map((e) => e.flows)).toEqual([['Checkout', 'Reorder']])
})

it('has none for a frontend nobody calls, a queue, or a service that is gone', () => {
  expect(endpointsOf(shop, 'web')).toEqual([])
  expect(endpointsOf(shop, 'queue')).toEqual([])
  expect(endpointsOf(shop, 'gone')).toEqual([])
})
