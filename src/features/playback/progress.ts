import type { Flow } from '../project'
import type { FlowImpact, ServiceStatus } from '../simulation'

/**
 * How one hit looks. waiting: not made yet. go: worked. broken: reached something that is down.
 * error: worked, then an error came back over it. stuck: its message went back to the queue. skipped: never made.
 */
export type HitLook = 'waiting' | 'go' | 'broken' | 'error' | 'stuck' | 'skipped'

export type Progress = {
  services: Record<string, ServiceStatus | 'waiting'>
  hits: HitLook[]
}

const RANK = { waiting: 0, idle: 0, ok: 1, backlog: 2, failed: 3, down: 4 }

/**
 * What can be seen after the first `done` steps. Only the steps decide, so a replay cannot tell a different story
 * from the simulation: after the last step, whatever was never reached is idle, and the rest is already right.
 */
export function progressAfter(flow: Flow, impact: FlowImpact, done = impact.trace.length): Progress {
  const over = done >= impact.trace.length
  const services: Progress['services'] = {}
  for (const id of Object.keys(impact.services)) services[id] = over ? 'idle' : 'waiting'
  const worsen = (id: string, to: ServiceStatus) => {
    if (RANK[to] > RANK[services[id] ?? 'waiting']) services[id] = to
  }

  const first = flow.hits[0]?.from
  if (first !== undefined) worsen(first, impact.status === 'blocked' ? 'down' : 'ok')

  const hits: HitLook[] = flow.hits.map(() => (over ? 'skipped' : 'waiting'))
  for (const step of impact.trace.slice(0, done)) {
    const at = step.hit - 1
    const hit = flow.hits[at]
    if (!hit) continue
    if (step.kind === 'go') {
      hits[at] = 'go'
      worsen(hit.to, 'ok')
    } else if (step.kind === 'break') {
      hits[at] = 'broken'
      worsen(hit.to, 'down')
      // A queue does not fail when its reader does. Its own step follows.
      if (impact.services[hit.from] !== 'backlog') worsen(hit.from, 'failed')
    } else if (step.kind === 'error') {
      hits[at] = 'error'
      worsen(hit.from, 'failed')
    } else {
      if (hits[at] === 'go') hits[at] = 'stuck'
      worsen(hit.from, 'backlog')
    }
  }
  return { services, hits }
}
