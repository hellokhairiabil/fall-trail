import type { Flow, Service } from '../project'
import type { FlowImpact, Step } from '../simulation'

const nameIn = (services: Service[]) => (id: string) =>
  services.find((s) => s.id === id)?.name.trim() || 'Unnamed service'

/** One sentence for one step of a replay. */
export function captionOf(step: Step, flow: Flow, services: Service[]): string {
  const hit = flow.hits[step.hit - 1]
  if (!hit) return ''
  const name = nameIn(services)
  const type = (id: string) => services.find((s) => s.id === id)?.type
  const endpoint = hit.endpoint.trim()
  const call =
    type(hit.to) === 'queue'
      ? `${name(hit.from)} publishes to ${name(hit.to)}`
      : type(hit.from) === 'queue'
        ? `${name(hit.to)} picks it up from ${name(hit.from)}`
        : `${name(hit.from)} calls ${name(hit.to)}${endpoint ? `, ${endpoint}` : ''}`

  switch (step.kind) {
    case 'go':
      return `Hit ${step.hit}. ${call}.`
    case 'break':
      return type(hit.from) === 'queue'
        ? `Hit ${step.hit}. ${name(hit.to)} is not there to pick it up.`
        : `Hit ${step.hit}. ${call}. No answer.`
    case 'error':
      return `${name(hit.to)} fails, so ${name(hit.from)} gets an error.`
    case 'pile-up':
      return `The message stays in ${name(hit.from)}.`
  }
}

/** One sentence for how the flow ended. */
export function endingOf(impact: FlowImpact, flow: Flow, services: Service[]): string {
  const flowName = flow.name.trim() || 'This flow'
  switch (impact.status) {
    case 'ok':
      return `${flowName} finishes.`
    case 'delayed':
      return `${flowName} finishes, but the work after hit ${impact.atHit} waits.`
    case 'broken':
      return `${flowName} ends in an error at hit ${impact.atHit}.`
    case 'blocked':
      return `${flowName} cannot start. ${nameIn(services)(flow.hits[0]?.from ?? '')} is down.`
  }
}
