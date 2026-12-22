import type { Project } from '../project'
import type { FlowStatus, Outcome, ServiceStatus, Target } from '../simulation'
import { FLOW_WORD, SERVICE_WORD } from './words'

export type ReadOutLine = {
  label: string
  text: string
}

export type ReadOut = {
  headline: string
  lines: ReadOutLine[]
}

const flowName = (name: string) => name.trim() || 'Unnamed flow'
const serviceName = (name: string) => name.trim() || 'Unnamed service'

export function nameOfTarget(project: Project, target: Target): string {
  const name = serviceName(project.services.find((s) => s.id === target.serviceId)?.name ?? '')
  return target.endpoint === undefined ? name : `${target.endpoint} on ${name}`
}

/** The outcome in words: what is down, which flows and services that hits, and what still works. */
export function readOut(project: Project, target: Target | null, outcome: Outcome): ReadOut {
  const lines: ReadOutLine[] = []
  const add = (label: string, items: string[]) => {
    if (items.length > 0) lines.push({ label, text: items.join(', ') })
  }

  const flows = (status: FlowStatus) =>
    project.flows.flatMap((flow) => {
      const impact = outcome.flows[flow.id]
      if (impact?.status !== status) return []
      return [impact.atHit === null ? flowName(flow.name) : `${flowName(flow.name)} at hit ${impact.atHit}`]
    })
  const services = (status: ServiceStatus) =>
    project.services.filter((s) => outcome.services[s.id]?.status === status).map((s) => serviceName(s.name))
  const unchecked = project.flows.filter((flow) => !outcome.flows[flow.id]).map((flow) => flowName(flow.name))

  if (target) {
    add(FLOW_WORD.blocked, flows('blocked'))
    add(FLOW_WORD.broken, flows('broken'))
    add(FLOW_WORD.delayed, flows('delayed'))
    add(SERVICE_WORD.failed, services('failed'))
    add(SERVICE_WORD.backlog, services('backlog'))
    add('Still fine', flows('ok'))
  }
  add('Incomplete', unchecked)

  return {
    headline: target ? `${nameOfTarget(project, target)} is down` : 'Everything is running',
    lines,
  }
}
