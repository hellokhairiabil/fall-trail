import type { ReactNode } from 'react'
import type { ReadOut as Outcome } from './read-out'

type Props = {
  outcome: Outcome
  /** Shown under the headline while there is nothing to report. */
  invitation: string
  action: ReactNode
}

/** The answer, before the map. It keeps room for three lines, so the map does not jump when something goes down. */
export function ReadOut({ outcome, invitation, action }: Props) {
  return (
    <section aria-label="Outcome" className="px-4 pt-5 pb-4 desk:px-8 desk:pt-6 desk:pb-5">
      <div className="flex min-h-46 flex-col gap-4 desk:min-h-37 desk:flex-row desk:flex-wrap desk:content-start desk:justify-between desk:gap-x-8 desk:gap-y-3">
        <div aria-live="polite" aria-atomic="true" className="contents">
          <h1 className="-mb-2 text-[clamp(1.625rem,1.15rem+2vw,2.625rem)] leading-[1.12] font-bold text-balance wrap-break-word desk:mb-0 desk:w-full">
            {outcome.headline}
          </h1>
          {outcome.lines.length === 0 && <p className="max-w-[42ch] text-soft">{invitation}</p>}
          {outcome.lines.length > 0 && (
            <dl className="grid min-w-0 grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 desk:flex-1 desk:content-start">
              {outcome.lines.map((line) => (
                <div key={line.label} className="contents">
                  <dt className="text-soft">{line.label}</dt>
                  <dd className="font-bold wrap-break-word">{line.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="mt-auto shrink-0 desk:mt-0">{action}</div>
      </div>
    </section>
  )
}
