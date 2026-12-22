import { canSimulate, checkFlow, type Project } from '../project'
import { simulateFlow } from './simulate-flow'
import type { FlowImpact, ServiceStatus, Target } from './types'

/** Across flows, a service that never got its work is worse off than one that did. */
const ACROSS_FLOWS: ServiceStatus[] = ['ok', 'idle', 'backlog', 'failed', 'down']

export type ServiceOutcome = {
  /** The worst status over all flows. */
  status: ServiceStatus
  /** How many flows have that status, out of the simulated flows that use the service. */
  flows: number
  of: number
}

export type Outcome = {
  flows: Record<string, FlowImpact>
  services: Record<string, ServiceOutcome>
}

/** Runs every flow that can be simulated. Flows that cannot are missing from the result. */
export function simulate(project: Project, target: Target | null): Outcome {
  const runnable = project.flows.filter((flow) => canSimulate(checkFlow(flow, project.services)))
  const impacts = runnable.map((flow) => simulateFlow(flow, project.services, target))

  const services: Record<string, ServiceOutcome> = {}
  for (const { id } of project.services) {
    const seen = impacts.map((impact) => impact.services[id]).filter((status) => status !== undefined)
    const worst = seen.reduce<ServiceStatus>(
      (a, b) => (ACROSS_FLOWS.indexOf(b) > ACROSS_FLOWS.indexOf(a) ? b : a),
      // A service that no flow uses can still be switched off.
      target?.serviceId === id && target.endpoint === undefined ? 'down' : 'ok',
    )
    services[id] = { status: worst, flows: seen.filter((status) => status === worst).length, of: seen.length }
  }
  return { flows: Object.fromEntries(impacts.map((impact) => [impact.flowId, impact])), services }
}
