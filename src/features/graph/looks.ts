import type { HitLook } from '../playback'
import type { Flow, Project } from '../project'
import type { Outcome, ServiceStatus } from '../simulation'
import { linkId, type Link } from './links'

/** calm: nothing is down, so nothing is lit. waiting: a replay has not got there. aside: not part of this replay. */
export type PlateLook = {
  state: ServiceStatus | 'calm' | 'waiting' | 'aside'
  words: string
  /** The same, for a plate with less room. */
  short?: string
}

export type LineLook = {
  /** aside: the selected flow does not use this line. */
  state: HitLook | 'aside'
  /** Hits of the selected flow on this line. */
  numbers: number[]
}

/** When several hits share a line, or lines share a stretch, the one with the most to say wins. */
const LOUDNESS: LineLook['state'][] = ['aside', 'waiting', 'skipped', 'go', 'stuck', 'error', 'broken']
export const loudness = (state: LineLook['state'] = 'aside') => LOUDNESS.indexOf(state)

export function lineLooks(links: Link[], flow: Flow | undefined, hits: HitLook[]): Record<string, LineLook> {
  const looks: Record<string, LineLook> = {}
  for (const link of links) looks[link.id] = { state: 'aside', numbers: [] }
  flow?.hits.forEach((hit, i) => {
    const look = looks[linkId(hit.from, hit.to)]
    const state = hits[i]
    if (!look || !state) return
    look.numbers.push(i + 1)
    if (loudness(state) > loudness(look.state)) look.state = state
  })
  return looks
}

/**
 * The order in which services change when something goes down: the dead one first, then back through its callers.
 * Services that are only left without work come last.
 */
export function cascade(project: Project, outcome: Outcome): Record<string, number> {
  const order: Record<string, number> = {}
  let last = 0
  for (const flow of project.flows) {
    let place = 0
    const mark = (id: string | undefined) => {
      if (id === undefined) return
      order[id] = Math.min(order[id] ?? Infinity, place)
      place += 1
    }
    for (const step of outcome.flows[flow.id]?.trace ?? []) {
      const hit = flow.hits[step.hit - 1]
      if (step.kind === 'break') mark(hit?.to)
      if (step.kind === 'break' || step.kind === 'error') mark(hit?.from)
    }
    last = Math.max(last, place)
  }
  for (const { id } of project.services) order[id] ??= last
  return order
}
