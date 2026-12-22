/** What is taken down: a whole service, or one endpoint of it, written without spaces around it. */
export type Target = {
  serviceId: string
  endpoint?: string
}

/**
 * ok: working. idle: healthy, but its work never arrived. backlog: a queue nobody reads.
 * failed: called something that is down, directly or through others. down: what you took down.
 */
export type ServiceStatus = 'ok' | 'idle' | 'backlog' | 'failed' | 'down'

/** ok: finishes. delayed: finishes, with work stuck in a queue. broken: ends in an error. blocked: cannot start. */
export type FlowStatus = 'ok' | 'delayed' | 'broken' | 'blocked'

/**
 * One thing that happens, in order. `hit` is a hit number, counted from 1 as on screen.
 * go: the hit works. break: the hit reaches something that is down.
 * error: an error goes back over an earlier hit. pile-up: the message of this hit stays in its queue.
 */
export type Step = {
  kind: 'go' | 'break' | 'error' | 'pile-up'
  hit: number
}

export type FlowImpact = {
  flowId: string
  status: FlowStatus
  /** The hit that decided the status, counted from 1. */
  atHit: number | null
  /** Only services this flow uses. */
  services: Record<string, ServiceStatus>
  trace: Step[]
}
