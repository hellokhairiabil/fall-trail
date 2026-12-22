import { expect, it } from 'vitest'
import { fullAddress } from './address'

it.each([
  ['https://order.example', 'POST /orders', 'POST https://order.example/orders'],
  ['https://order.example/v1/', 'get /orders', 'GET https://order.example/v1/orders'],
  ['https://order.example', '/orders', 'https://order.example/orders'],
  ['queue://order.created', 'publish', 'publish queue://order.created'],
  ['', 'POST /orders', 'POST /orders'],
  ['https://order.example', '', 'https://order.example'],
])('%s and %s read as %s', (address, endpoint, expected) => {
  expect(fullAddress(address, endpoint)).toBe(expected)
})
