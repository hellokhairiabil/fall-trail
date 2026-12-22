import type { ServiceType } from '../project'

export const TYPE_WORD: Record<ServiceType, string> = { fe: 'Frontend', be: 'Backend', queue: 'Queue' }

/** A window, a machine, a stack of messages. */
const MARK: Record<ServiceType, string> = {
  fe: 'M1.5 2.5h13v11h-13zM1.5 6h13',
  be: 'M1.5 2.5h13v4.75h-13zM1.5 8.75h13v4.75h-13zM4 4.9h2M4 11.1h2',
  queue: 'M2 2.5v11M6 2.5v11M10 2.5v11M14 2.5v11',
}

/** `named` reads the type out loud, for where it is not written next to the mark. */
export function TypeMark({ type, named }: { type: ServiceType; named: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      {...(named ? { role: 'img', 'aria-label': TYPE_WORD[type] } : { 'aria-hidden': true })}
    >
      <path d={MARK[type]} />
    </svg>
  )
}
