import type { Flow, Service } from '../project'
import type { FlowImpact, FlowStatus, ServiceStatus, Step, Target } from './types'

// Within one flow a service starts idle and becomes ok when it is reached. From there it only gets worse.
const SERVICE_RANK: Record<ServiceStatus, number> = { idle: 0, ok: 1, backlog: 2, failed: 3, down: 4 }
const FLOW_RANK: Record<FlowStatus, number> = { ok: 0, delayed: 1, broken: 2, blocked: 3 }

/**
 * Runs one flow with at most one thing down.
 * Expects a flow that passed `checkFlow`: at least one hit, and every caller reached before it calls.
 */
export function simulateFlow(flow: Flow, services: Service[], target: Target | null): FlowImpact {
  const typeOf = new Map(services.map((s) => [s.id, s.type]))
  const status: Record<string, ServiceStatus> = {}
  const trace: Step[] = []
  let flowStatus: FlowStatus = 'ok'
  let atHit: number | null = null

  const worsen = (id: string, to: ServiceStatus) => {
    if (SERVICE_RANK[to] > SERVICE_RANK[status[id] ?? 'idle']) status[id] = to
  }
  // Only a worse status replaces the current one, so `atHit` stays on the first break that caused it.
  const settle = (to: FlowStatus, hit: number) => {
    if (FLOW_RANK[to] > FLOW_RANK[flowStatus]) {
      flowStatus = to
      atHit = hit
    }
  }
  const result = (): FlowImpact => ({ flowId: flow.id, status: flowStatus, atHit, services: status, trace })

  for (const hit of flow.hits) {
    status[hit.from] = 'idle'
    status[hit.to] = 'idle'
  }
  const first = flow.hits[0]?.from
  if (first === undefined) return result()
  if (target?.serviceId === first && target.endpoint === undefined) {
    status[first] = 'down'
    flowStatus = 'blocked'
    return result()
  }
  worsen(first, 'ok')

  const worked = new Set<number>()

  /** The nearest earlier hit that worked and called this service, or 0. */
  const calledBy = (id: string, before: number) => {
    for (let n = before - 1; n >= 1; n--) if (worked.has(n) && flow.hits[n - 1]?.to === id) return n
    return 0
  }

  /** Fails whoever made hit `broken`, then whoever called them, until a queue stops it or nobody is left. */
  const walkBack = (broken: number) => {
    let via = broken
    // `via` always moves to a smaller hit number, so this ends even when services call each other.
    for (;;) {
      const caller = flow.hits[via - 1]!.from
      if (typeOf.get(caller) === 'queue') {
        worsen(caller, 'backlog')
        trace.push({ kind: 'pile-up', hit: via })
        settle('delayed', broken)
        return
      }
      if (via !== broken) trace.push({ kind: 'error', hit: via })
      worsen(caller, 'failed')
      via = calledBy(caller, via)
      if (via === 0) {
        settle('broken', broken)
        return
      }
    }
  }

  flow.hits.forEach((hit, i) => {
    const n = i + 1
    const caller = status[hit.from]
    // A queue with a backlog still delivers to its other readers.
    if (caller !== 'ok' && caller !== 'backlog') return
    const isDown = target?.serviceId === hit.to && (target.endpoint === undefined || target.endpoint === hit.endpoint.trim())
    if (isDown) {
      worsen(hit.to, 'down')
      trace.push({ kind: 'break', hit: n })
      walkBack(n)
    } else {
      worked.add(n)
      worsen(hit.to, 'ok')
      trace.push({ kind: 'go', hit: n })
    }
  })
  return result()
}
