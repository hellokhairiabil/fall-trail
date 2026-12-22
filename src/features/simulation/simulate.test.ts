import { describe, expect, it } from 'vitest'
import { canSimulate, checkFlow, exampleProject as shop, type Project, type ServiceType } from '../project'
import { simulate } from './simulate'
import { simulateFlow } from './simulate-flow'
import type { FlowImpact, Target } from './types'

const nameOf = (id: string) => shop.services.find((s) => s.id === id)!.name
const say = (impact: FlowImpact) => (impact.atHit === null ? impact.status : `${impact.status} at ${impact.atHit}`)
const steps = (impact: FlowImpact) => impact.trace.map((s) => `${s.kind} ${s.hit}`).join(', ')

describe('the example shop', () => {
  // The table of expected outcomes from the spec. Columns: Checkout, View orders, Browse items, who else is hit.
  it.each<[string, Target, string, string, string, string]>([
    ['payment-api', { serviceId: 'payment' }, 'broken at 3', 'ok', 'ok', 'shop-web failed, order-api failed'],
    ['stock-api', { serviceId: 'stock' }, 'broken at 2', 'ok', 'broken at 1', 'shop-web failed, order-api failed'],
    ['order-queue', { serviceId: 'queue' }, 'broken at 4', 'ok', 'ok', 'shop-web failed, order-api failed'],
    ['notif-worker', { serviceId: 'notif' }, 'delayed at 5', 'ok', 'ok', 'order-queue backlog'],
    ['order-api', { serviceId: 'order' }, 'broken at 1', 'broken at 1', 'ok', 'shop-web failed'],
    ['POST /orders', { serviceId: 'order', endpoint: 'POST /orders' }, 'broken at 1', 'ok', 'ok', 'shop-web failed'],
    ['shop-web', { serviceId: 'web' }, 'blocked', 'blocked', 'blocked', ''],
  ])('%s down', (_, target, checkout, viewOrders, browseItems, affected) => {
    const { flows, services } = simulate(shop, target)
    expect(shop.flows.map((f) => say(flows[f.id]!))).toEqual([checkout, viewOrders, browseItems])
    const hit = Object.entries(services)
      .filter(([, s]) => s.status === 'failed' || s.status === 'backlog')
      .map(([id, s]) => `${nameOf(id)} ${s.status}`)
    expect(hit.join(', ')).toBe(affected)
  })

  it('finishes every flow when nothing is down', () => {
    const { flows, services } = simulate(shop, null)
    expect(Object.values(flows).map(say)).toEqual(['ok', 'ok', 'ok'])
    expect(Object.values(services).every((s) => s.status === 'ok')).toBe(true)
  })

  it('counts in how many flows a service has its worst status', () => {
    expect(simulate(shop, { serviceId: 'payment' }).services).toMatchObject({
      web: { status: 'failed', flows: 1, of: 3 },
      order: { status: 'failed', flows: 1, of: 2 },
      stock: { status: 'ok', flows: 2, of: 2 },
      queue: { status: 'idle', flows: 1, of: 1 },
    })
    // stock-api is idle in Checkout and fine in Browse items. Idle is the worse of the two.
    expect(simulate(shop, { serviceId: 'order' }).services['stock']).toEqual({ status: 'idle', flows: 1, of: 2 })
    // One dead endpoint: down where that endpoint is called, fine elsewhere.
    const oneEndpoint = simulate(shop, { serviceId: 'order', endpoint: 'POST /orders' })
    expect(oneEndpoint.services['order']).toEqual({ status: 'down', flows: 1, of: 2 })
  })

  it('leaves out flows that are not filled in, and still marks an unused service as down', () => {
    const project: Project = {
      services: [...shop.services, { id: 'new', name: 'new', type: 'be', address: '' }],
      flows: [...shop.flows, { id: 'draft', name: 'Draft', hits: [] }],
    }
    const { flows, services } = simulate(project, { serviceId: 'new' })
    expect(Object.keys(flows)).toEqual(['checkout', 'view-orders', 'browse-items'])
    expect(services['new']).toEqual({ status: 'down', flows: 0, of: 0 })
  })
})

/** `web` is a frontend, names starting with `q` are queues, the rest are backends. */
const typeOf = (id: string): ServiceType => (id === 'web' ? 'fe' : id.startsWith('q') ? 'queue' : 'be')
function project(...hits: string[]): Project {
  const parsed = hits.map((text, i) => {
    const [pair = '', endpoint = ''] = text.split(' ')
    const [from = '', to = ''] = pair.split('>')
    return { id: `h${i + 1}`, from, to, endpoint }
  })
  const ids = [...new Set(parsed.flatMap((h) => [h.from, h.to]))]
  return {
    services: ids.map((id) => ({ id, name: id, type: typeOf(id), address: '' })),
    flows: [{ id: 'f', name: 'f', hits: parsed }],
  }
}
const run = (p: Project, target: Target | null) => simulateFlow(p.flows[0]!, p.services, target)

describe('cases that are easy to get wrong', () => {
  it('replays the steps in order, with the error going back over the hit that called', () => {
    expect(steps(simulate(shop, { serviceId: 'payment' }).flows['checkout']!)).toBe('go 1, go 2, break 3, error 1')
    expect(steps(simulate(shop, { serviceId: 'notif' }).flows['checkout']!)).toBe('go 1, go 2, go 3, go 4, break 5, pile-up 5')
  })

  it('stops at the queue when a reader is alive but what it calls is not, and carries on with the rest', () => {
    const impact = run(project('web>a', 'a>q', 'q>w', 'w>x', 'a>b'), { serviceId: 'x' })
    expect(say(impact)).toBe('delayed at 4')
    expect(impact.services).toEqual({ web: 'ok', a: 'ok', q: 'backlog', w: 'failed', x: 'down', b: 'ok' })
    expect(steps(impact)).toBe('go 1, go 2, go 3, break 4, pile-up 3, go 5')
  })

  it('still delivers a message that was published before the break', () => {
    const impact = run(project('web>a', 'a>q', 'a>x', 'q>w'), { serviceId: 'x' })
    expect(say(impact)).toBe('broken at 3')
    expect(impact.services['w']).toBe('ok')
    expect(steps(impact)).toBe('go 1, go 2, break 3, error 1, go 4')
  })

  it('ends when services call each other', () => {
    const impact = run(project('web>a', 'a>b', 'b>a', 'a>x'), { serviceId: 'x' })
    expect(say(impact)).toBe('broken at 4')
    expect(steps(impact)).toBe('go 1, go 2, go 3, break 4, error 3, error 2, error 1')
  })

  it('fails every caller of a long chain', () => {
    const impact = run(project('web>a', 'a>b', 'b>c', 'c>x'), { serviceId: 'x' })
    expect(impact.services).toEqual({ web: 'failed', a: 'failed', b: 'failed', c: 'failed', x: 'down' })
  })

  it('keeps delivering to the other reader of a topic', () => {
    const impact = run(project('web>a', 'a>q', 'q>x', 'q>w'), { serviceId: 'x' })
    expect(say(impact)).toBe('delayed at 3')
    expect(impact.services).toMatchObject({ q: 'backlog', w: 'ok' })
  })

  it('reports the worst break, and the first one that caused it', () => {
    expect(say(run(project('web>a', 'a>q', 'q>x', 'a>x'), { serviceId: 'x' }))).toBe('broken at 4')
    expect(say(run(project('web>a', 'a>q', 'a>x', 'q>x'), { serviceId: 'x' }))).toBe('broken at 3')
    expect(say(run(project('web>a', 'web>b', 'a>x', 'b>x'), { serviceId: 'x' }))).toBe('broken at 3')
  })

  it('keeps a service down when it also sits on the way back', () => {
    const impact = run(project('web>a GET', 'a>b', 'b>a POST'), { serviceId: 'a', endpoint: 'POST' })
    expect(impact.services).toEqual({ web: 'failed', a: 'down', b: 'failed' })
  })

  it('knows an endpoint by its text, not by the spaces a phone keyboard adds', () => {
    const [checkout] = shop.flows
    const hits = checkout!.hits.map((hit) => ({ ...hit, endpoint: `${hit.endpoint} ` }))
    const target = { serviceId: 'payment', endpoint: 'POST /charge' }
    expect(simulateFlow({ ...checkout!, hits }, shop.services, target)).toMatchObject({ status: 'broken', atHit: 3 })
  })

  it('ignores an endpoint that this flow never calls', () => {
    expect(run(project('a>b GET'), { serviceId: 'a', endpoint: 'POST' }).status).toBe('ok')
    expect(run(project('web>a GET'), { serviceId: 'a', endpoint: 'POST' }).status).toBe('ok')
  })
})

describe('any flow', () => {
  // Small seeded generator, so a failure can be reproduced.
  const random = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  it('ends, leaves untouched flows alone, and never reports the dead service as fine', () => {
    const next = random(1)
    const pick = <T>(items: T[]) => items[Math.floor(next() * items.length)]!
    const ids = ['web', 'a', 'b', 'c', 'd', 'q1', 'q2']
    const canHit = (from: string, to: string) =>
      from !== to && ['fe>be', 'be>be', 'be>queue', 'queue>be'].includes(`${typeOf(from)}>${typeOf(to)}`)

    for (let round = 0; round < 4000; round++) {
      const reached = [pick(['web', 'a'])]
      const hits: string[] = []
      for (let i = 0; i < 1 + next() * 9; i++) {
        const from = i === 0 ? reached[0]! : pick(reached)
        const to = pick(ids.filter((id) => canHit(from, id)))
        hits.push(`${from}>${to} ${pick(['GET', 'POST'])}`)
        if (!reached.includes(to)) reached.push(to)
      }
      const p = project(...hits)
      const flow = p.flows[0]!
      expect(canSimulate(checkFlow(flow, p.services)), hits.join(', ')).toBe(true)

      const calm = run(p, null)
      expect(calm.status).toBe('ok')
      for (const serviceId of ids) {
        const impact = run(p, { serviceId })
        const used = flow.hits.some((h) => h.from === serviceId || h.to === serviceId)
        if (!used) expect(impact).toEqual(calm)
        else expect(impact.services[serviceId], hits.join(', ')).toBe('down')
        expect(impact.trace.length).toBeLessThanOrEqual(flow.hits.length ** 2 + flow.hits.length)
      }
    }
  })
})
