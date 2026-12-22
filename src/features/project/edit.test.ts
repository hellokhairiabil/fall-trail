import { describe, expect, it } from 'vitest'
import { addFlow, addHit, addService, moveHit, removeHit, removeService, updateHit, updateService, usedIn } from './edit'
import { exampleProject as shop } from './example'

const checkout = (project: typeof shop) => project.flows[0]!

describe('editing the list', () => {
  it('never changes the project it was given', () => {
    const before = structuredClone(shop)
    addService(shop)
    addFlow(shop)
    updateHit(shop, 'checkout', 'checkout-1', { endpoint: 'PUT /orders' })
    moveHit(shop, 'checkout', 'checkout-1', 1)
    removeHit(shop, 'checkout', 'checkout-1')
    expect(shop).toEqual(before)
  })

  it('keeps hits pointing at a service that is renamed', () => {
    const next = updateService(shop, 'payment', { name: 'billing-api' })
    expect(next.services.find((s) => s.id === 'payment')?.name).toBe('billing-api')
    expect(checkout(next).hits[2]?.to).toBe('payment')
  })

  it('refuses to remove a service that a flow still uses', () => {
    expect(usedIn(shop, 'stock')).toEqual(['Checkout', 'Browse items'])
    expect(removeService(shop, 'stock')).toBe(shop)
    const added = addService(shop)
    const id = added.services.at(-1)!.id
    expect(removeService(added, id).services).toEqual(shop.services)
  })

  it('moves a hit one place and stops at the ends', () => {
    const order = (project: typeof shop) => checkout(project).hits.map((h) => h.id.slice(-1)).join('')
    expect(order(moveHit(shop, 'checkout', 'checkout-3', -1))).toBe('13245')
    expect(order(moveHit(shop, 'checkout', 'checkout-1', -1))).toBe('12345')
    expect(order(moveHit(shop, 'checkout', 'checkout-5', 1))).toBe('12345')
  })

  it('guesses who makes the next hit', () => {
    const last = (project: typeof shop, flowId: string) => project.flows.find((f) => f.id === flowId)!.hits.at(-1)!
    // After a frontend, its backend. After a backend, the same backend. After a queue, the queue.
    expect(last(addHit(shop, 'view-orders'), 'view-orders').from).toBe('order')
    expect(last(addHit(shop, 'checkout'), 'checkout').from).toBe('notif')
    const upToPublish = removeHit(shop, 'checkout', 'checkout-5')
    expect(last(addHit(upToPublish, 'checkout'), 'checkout').from).toBe('queue')
    const upToPayment = removeHit(upToPublish, 'checkout', 'checkout-4')
    expect(last(addHit(upToPayment, 'checkout'), 'checkout').from).toBe('order')
  })

  it('starts a new flow at the frontend with one hit to fill in', () => {
    const flow = addFlow(shop).flows.at(-1)!
    expect(flow.name).toBe('Flow 4')
    expect(flow.hits).toMatchObject([{ from: 'web', to: '', endpoint: '' }])
  })
})
