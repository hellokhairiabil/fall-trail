import { expect, it } from 'vitest'
import { exampleProject as shop, updateHit, updateService, type Project } from '../project'
import { targetAfterEdit } from './target'

const charge = { serviceId: 'payment', endpoint: 'POST /charge' }
const hitId = shop.flows[0]!.hits[2]!.id

it('keeps what is down while it is still there', () => {
  const renamed = updateService(shop, 'payment', { name: 'billing-api' })
  expect(targetAfterEdit(renamed, { serviceId: 'payment' })).toEqual({ serviceId: 'payment' })
  expect(targetAfterEdit(renamed, charge)).toEqual(charge)
  expect(targetAfterEdit(shop, null)).toBeNull()
})

it('brings everything back once the service or the endpoint is gone', () => {
  const without: Project = { ...shop, services: shop.services.filter((s) => s.id !== 'payment') }
  expect(targetAfterEdit(without, { serviceId: 'payment' })).toBeNull()
  expect(targetAfterEdit(updateHit(shop, 'checkout', hitId, { endpoint: 'POST /pay' }), charge)).toBeNull()
  expect(targetAfterEdit(updateService(shop, 'payment', { type: 'queue' }), charge)).toBeNull()
})
