import { expect, it } from 'vitest'
import { fullAddress } from './address'

it.each([
  ['https://order.example', 'POST /orders', 'https://order.example/orders'],
  ['https://order.example/v1/', ' get  /orders ', 'https://order.example/v1/orders'],
  ['https://order.example', '/orders', 'https://order.example/orders'],
  ['queue://order.created', 'publish', 'queue://order.created'],
  ['https://order.example', '', 'https://order.example'],
  ['  ', 'POST /orders', ''],
])('%s with %s lives at %s', (address, endpoint, expected) => {
  expect(fullAddress(address, endpoint)).toBe(expected)
})
