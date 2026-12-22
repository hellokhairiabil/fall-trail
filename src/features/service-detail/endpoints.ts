import { checkFlow, fullAddress, type Project } from '../project'

export type Endpoint = {
  endpoint: string
  /** Service address and path together. Empty when the service has no address. */
  address: string
  /** Names of the flows that call it. */
  flows: string[]
}

/** What the flows call on a service. A queue has no endpoints: it is one topic, on or off. */
export function endpointsOf(project: Project, serviceId: string): Endpoint[] {
  const service = project.services.find((s) => s.id === serviceId)
  if (!service || service.type === 'queue') return []
  const found = new Map<string, Endpoint>()
  for (const flow of project.flows) {
    const check = checkFlow(flow, project.services)
    for (const hit of flow.hits) {
      const endpoint = hit.endpoint.trim()
      if (hit.to !== serviceId || check.hits[hit.id] || !endpoint) continue
      const entry = found.get(endpoint) ?? { endpoint, address: fullAddress(service.address, endpoint), flows: [] }
      const name = flow.name.trim() || 'Unnamed flow'
      if (!entry.flows.includes(name)) entry.flows.push(name)
      found.set(endpoint, entry)
    }
  }
  return [...found.values()]
}
