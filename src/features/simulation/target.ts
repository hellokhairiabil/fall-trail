import type { Project } from '../project'
import type { Target } from './types'

/** What is down after an edit: the same, or null when the service is gone or nothing calls that endpoint any more. */
export function targetAfterEdit(project: Project, target: Target | null): Target | null {
  const service = project.services.find((s) => s.id === target?.serviceId)
  if (!target || !service) return null
  if (target.endpoint === undefined) return target
  const isCalled = project.flows.some((flow) =>
    flow.hits.some((hit) => hit.to === service.id && hit.endpoint.trim() === target.endpoint),
  )
  return isCalled && service.type !== 'queue' ? target : null
}
