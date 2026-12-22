/** `POST /orders` on `https://order.example` reads as `POST https://order.example/orders`. */
export function fullAddress(address: string, endpoint: string): string {
  const base = address.trim().replace(/\/+$/, '')
  const call = endpoint.trim()
  const [, method, path] = /^([A-Za-z]+)\s+(\/.*)$/.exec(call) ?? []
  if (method && path) return `${method.toUpperCase()} ${base}${path}`
  if (call.startsWith('/')) return `${base}${call}`
  // publish, consume and anything else that is not a path: say what and where.
  return [call, base].filter(Boolean).join(' ')
}
