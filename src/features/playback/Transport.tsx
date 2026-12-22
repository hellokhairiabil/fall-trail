import type { ReactNode } from 'react'
import type { Flow } from '../project'
import type { FlowStatus } from '../simulation'

export type FlowOption = {
  flow: Flow
  /** `incomplete` when the flow cannot be simulated yet. */
  status: FlowStatus | 'incomplete'
  words: string
}

type Props = {
  options: FlowOption[]
  selected: string | undefined
  onSelect: (flowId: string) => void
  /** Status words only matter once something is down or a flow is incomplete. */
  showWords: boolean
  running: boolean
  onPlay: () => void
  onStop: () => void
  caption: string
  /** Extra controls next to the play button. */
  children?: ReactNode
}

/** Picks a flow and replays it. */
export function Transport({ options, selected, onSelect, showWords, running, onPlay, onStop, caption, children }: Props) {
  const chosen = options.find((option) => option.flow.id === selected)
  const playable = chosen !== undefined && chosen.status !== 'incomplete'
  const hint = (() => {
    if (!chosen) return 'Add a flow to the list to play it here.'
    if (!playable) return 'This flow has rows to fix before it can play.'
    return 'Pick a flow and play it to follow its hits one by one.'
  })()

  return (
    <section aria-label="Replay a flow" className="border-t border-rule bg-panel px-4 py-3 desk:px-8 desk:py-4">
      <p aria-live="polite" className="min-h-10 text-sm leading-5 desk:min-h-5">
        {caption || hint}
      </p>
      <div className="mt-2 flex flex-col gap-3 desk:mt-3 desk:flex-row desk:items-center">
        <fieldset className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-1 desk:mx-0 desk:flex-wrap desk:px-0 desk:pb-0">
          <legend className="sr-only">Flow</legend>
          {options.map(({ flow, status, words }) => (
            <label key={flow.id} className="flow-tab" data-status={showWords || status === 'incomplete' ? status : 'calm'}>
              <input
                type="radio"
                name="flow"
                className="sr-only"
                checked={flow.id === selected}
                onChange={() => onSelect(flow.id)}
              />
              <span className="text-sm font-bold desk:text-base">{flow.name.trim() || 'Unnamed flow'}</span>
              {(showWords || status === 'incomplete') && <span className="text-xs">{words}</span>}
            </label>
          ))}
        </fieldset>
        <div className="flex gap-2 desk:ml-auto">
          {children}
          <button type="button" className="button flex-1 desk:flex-none" onClick={running ? onStop : onPlay} disabled={!playable}>
            <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
              <path d={running ? 'M1 1h10v10H1z' : 'M2 0l10 6-10 6z'} fill="currentColor" />
            </svg>
            {running ? 'Stop' : 'Play'}
          </button>
        </div>
      </div>
    </section>
  )
}
