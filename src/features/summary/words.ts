import type { FlowImpact, FlowStatus, ServiceOutcome, ServiceStatus } from '../simulation'

/** One word per status, used everywhere on screen. */
export const SERVICE_WORD: Record<ServiceStatus, string> = {
  ok: 'OK',
  idle: 'Idle',
  backlog: 'Backed up',
  failed: 'Failing',
  down: 'Down',
}

export const FLOW_WORD: Record<FlowStatus, string> = {
  ok: 'OK',
  delayed: 'Delayed',
  broken: 'Broken',
  blocked: 'Not started',
}

/**
 * "Failing in 1/2 flows", or just "Failing" when that is true of every flow that uses the service.
 * `short` is for plates without room for the rest: "Failing 1/2".
 */
export function serviceWords({ status, flows, of }: ServiceOutcome): { words: string; short: string } {
  const word = SERVICE_WORD[status]
  if (status === 'ok' || flows === of) return { words: word, short: word }
  return { words: `${word} in ${flows}/${of} flows`, short: `${word} ${flows}/${of}` }
}

/** "Broken at hit 3". */
export const flowWords = ({ status, atHit }: FlowImpact): string =>
  atHit === null ? FLOW_WORD[status] : `${FLOW_WORD[status]} at hit ${atHit}`
