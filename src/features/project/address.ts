/**
 * Where an endpoint lives: `POST /orders` on `https://order.example` is at `https://order.example/orders`.
 * An endpoint without a path, like `publish`, lives at the address of the service itself.
 */
export function fullAddress(address: string, endpoint: string): string {
  const base = address.trim().replace(/\/+$/, '')
  if (!base) return ''
  const [, path = ''] = /^(?:[A-Za-z]+\s+)?(\/.*)$/.exec(endpoint.trim()) ?? []
  return base + path
}
