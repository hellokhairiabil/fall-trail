import { useCallback, useEffect, useState } from 'react'
import type { FlowImpact } from '../simulation'

type Position = {
  /** Index in the trace. */
  step: number
  /** The dot has arrived, so what this step does can be seen. */
  landed: boolean
}

export type Replay = {
  /** The step being shown, or null when nothing is running. */
  at: Position | null
  /** Ran to the end and has not been reset since. */
  ended: boolean
  /** How many steps have taken effect. */
  done: number
  play: () => void
  stop: () => void
  /** To be called when the dot of the current step arrives. */
  land: () => void
}

/** How long a step stays on screen after it landed. Without movement the sentence is all there is, so it gets longer. */
const DWELL = { moving: 650, still: 1500 }

/**
 * Walks through the steps of a simulated flow, one at a time. With `still` nothing travels: each step simply appears.
 * A different impact (another flow, another failure, an edited list) resets it.
 */
export function useReplay(impact: FlowImpact | undefined, still: boolean): Replay {
  const [state, setState] = useState<{ of: FlowImpact | undefined; at: Position | null; ended: boolean }>({
    of: impact,
    at: null,
    ended: false,
  })
  // Cleared for good, so a replay that was left halfway does not carry on when its flow is picked again.
  if (state.of !== impact) setState({ of: impact, at: null, ended: false })
  const { at, ended } = state.of === impact ? state : { at: null, ended: false }
  const trace = impact?.trace ?? []

  const land = useCallback(() => {
    setState((s) => (s.at ? { ...s, at: { ...s.at, landed: true } } : s))
  }, [])

  useEffect(() => {
    if (!at) return
    const step = trace[at.step]
    // Nothing travels when a message stays in its queue.
    if (!at.landed && (still || step?.kind === 'pile-up')) {
      const timer = setTimeout(land, 120)
      return () => clearTimeout(timer)
    }
    if (!at.landed) return
    const timer = setTimeout(
      () =>
        setState((s) => {
          if (!s.at) return s
          const next = s.at.step + 1
          return next < trace.length ? { ...s, at: { step: next, landed: false } } : { ...s, at: null, ended: true }
        }),
      still ? DWELL.still : DWELL.moving,
    )
    return () => clearTimeout(timer)
  }, [at, land, still, trace])

  return {
    at,
    ended,
    done: at ? at.step + (at.landed ? 1 : 0) : trace.length,
    play: () => setState({ of: impact, at: trace.length > 0 ? { step: 0, landed: false } : null, ended: trace.length === 0 }),
    stop: () => setState({ of: impact, at: null, ended: false }),
    land,
  }
}
