import type { Flow, Service, ServiceType } from './types'

/** Why a flow cannot be simulated yet. Empty means it can. */
export type FlowCheck = {
  /** A reason that belongs to the flow as a whole. */
  flow: string | null
  /** Reasons by hit id. */
  hits: Record<string, string>
}

const ALLOWED = new Set(['fe>be', 'be>be', 'be>queue', 'queue>be'])

const PAIR_REASON: Record<ServiceType, string> = {
  fe: 'A frontend can only hit a backend.',
  be: 'A backend can hit another backend or a queue.',
  queue: 'A queue can only be read by a backend.',
}

const label = (service: Service) => service.name.trim() || 'This service'

export function checkFlow(flow: Flow, services: Service[]): FlowCheck {
  const byId = new Map(services.map((s) => [s.id, s]))
  const reached = new Set<string>()
  const hits: Record<string, string> = {}

  flow.hits.forEach((hit, i) => {
    const from = byId.get(hit.from)
    const to = byId.get(hit.to)
    const reason = (() => {
      if (!from) return 'Pick who makes this hit.'
      if (!to) return 'Pick what gets hit.'
      if (from.id === to.id) return 'A service cannot hit itself.'
      if (i === 0 && from.type === 'queue') return 'A flow starts at a frontend or a backend.'
      if (!ALLOWED.has(`${from.type}>${to.type}`)) return PAIR_REASON[from.type]
      if (i > 0 && !reached.has(from.id)) return `${label(from)} is not reached before this hit.`
      return null
    })()
    if (reason) hits[hit.id] = reason
    // Later rows are judged as if this one were right, so one mistake is reported once.
    if (from && i === 0) reached.add(from.id)
    if (to) reached.add(to.id)
  })

  return { flow: flow.hits.length === 0 ? 'Add at least one hit.' : null, hits }
}

export const canSimulate = (check: FlowCheck) => check.flow === null && Object.keys(check.hits).length === 0

/** Notes on services by id. They do not stop the simulation, but the words on screen would be ambiguous. */
export function checkServices(services: Service[]): Record<string, string> {
  const notes: Record<string, string> = {}
  const names = new Map<string, string>()
  const topics = new Map<string, string>()
  for (const service of services) {
    const name = service.name.trim()
    const topic = service.type === 'queue' ? service.address.trim() : ''
    if (!name) notes[service.id] = 'Give this service a name.'
    else if (names.has(name)) notes[service.id] = `Another service is already called ${name}.`
    else if (topic && topics.has(topic)) notes[service.id] = `${topics.get(topic)} already uses this topic.`
    if (name && !names.has(name)) names.set(name, service.id)
    if (topic && !topics.has(topic)) topics.set(topic, name || 'Another queue')
  }
  return notes
}
