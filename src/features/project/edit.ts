import type { Flow, Hit, Project, Service } from './types'

let counter = 0
const newId = (kind: string) => `${kind}-${Date.now().toString(36)}-${(counter += 1)}`

const replace = <T extends { id: string }>(items: T[], id: string, patch: Partial<NoInfer<T>>): T[] =>
  items.map((item) => (item.id === id ? { ...item, ...patch } : item))

const inFlow = (project: Project, flowId: string, change: (flow: Flow) => Flow): Project => ({
  ...project,
  flows: project.flows.map((flow) => (flow.id === flowId ? change(flow) : flow)),
})

export function addService(project: Project): Project {
  const service: Service = { id: newId('service'), name: '', type: 'be', address: '' }
  return { ...project, services: [...project.services, service] }
}

export const updateService = (project: Project, id: string, patch: Partial<Omit<Service, 'id'>>): Project => ({
  ...project,
  services: replace(project.services, id, patch),
})

/** Names of the flows that hit or are started by this service. */
export const usedIn = (project: Project, serviceId: string): string[] =>
  project.flows
    .filter((flow) => flow.hits.some((hit) => hit.from === serviceId || hit.to === serviceId))
    .map((flow) => flow.name.trim() || 'an unnamed flow')

/** Leaves the project alone while a flow still uses the service. */
export const removeService = (project: Project, id: string): Project =>
  usedIn(project, id).length > 0 ? project : { ...project, services: project.services.filter((s) => s.id !== id) }

export function addFlow(project: Project): Project {
  const flow: Flow = { id: newId('flow'), name: `Flow ${project.flows.length + 1}`, hits: [] }
  return addHit({ ...project, flows: [...project.flows, flow] }, flow.id)
}

export const renameFlow = (project: Project, flowId: string, name: string): Project =>
  inFlow(project, flowId, (flow) => ({ ...flow, name }))

export const removeFlow = (project: Project, flowId: string): Project => ({
  ...project,
  flows: project.flows.filter((flow) => flow.id !== flowId),
})

/** Guesses the next caller: a backend usually keeps making calls, anything else hands over to what it hit. */
function nextCaller(flow: Flow, services: Service[]): string {
  const type = (id: string) => services.find((s) => s.id === id)?.type
  const last = flow.hits.at(-1)
  if (!last) return services.find((s) => s.type === 'fe')?.id ?? ''
  return type(last.from) === 'be' && type(last.to) !== 'queue' ? last.from : last.to
}

export const addHit = (project: Project, flowId: string): Project =>
  inFlow(project, flowId, (flow) => {
    const hit: Hit = { id: newId('hit'), from: nextCaller(flow, project.services), to: '', endpoint: '' }
    return { ...flow, hits: [...flow.hits, hit] }
  })

export const updateHit = (project: Project, flowId: string, hitId: string, patch: Partial<Omit<Hit, 'id'>>): Project =>
  inFlow(project, flowId, (flow) => ({ ...flow, hits: replace(flow.hits, hitId, patch) }))

export const removeHit = (project: Project, flowId: string, hitId: string): Project =>
  inFlow(project, flowId, (flow) => ({ ...flow, hits: flow.hits.filter((hit) => hit.id !== hitId) }))

/** Moves a hit one place earlier (-1) or later (+1). At either end nothing changes. */
export const moveHit = (project: Project, flowId: string, hitId: string, by: -1 | 1): Project =>
  inFlow(project, flowId, (flow) => {
    const at = flow.hits.findIndex((hit) => hit.id === hitId)
    const other = flow.hits[at + by]
    const hit = flow.hits[at]
    if (!hit || !other) return flow
    const hits = [...flow.hits]
    hits[at] = other
    hits[at + by] = hit
    return { ...flow, hits }
  })
