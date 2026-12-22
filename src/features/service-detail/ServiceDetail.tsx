import { useLayoutEffect, useRef } from 'react'
import { TYPE_WORD } from '../graph'
import type { Project, Service } from '../project'
import type { Target } from '../simulation'
import { endpointsOf } from './endpoints'

type Props = {
  project: Project
  service: Service
  /** How the service is doing, in words. Null while nothing is down. */
  status: string | null
  target: Target | null
  onTarget: (target: Target | null) => void
  onClose: () => void
}

/** Where a service lives, what is called on it, and the switches to take it or one endpoint down. */
export function ServiceDetail({ project, service, status, target, onTarget, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const name = service.name.trim() || 'Unnamed service'
  const endpoints = endpointsOf(project, service.id)
  const here = target?.serviceId === service.id
  const allDown = here && target.endpoint === undefined

  // Focus moves in when it opens, and back to the plate when it closes.
  useLayoutEffect(() => {
    const opener = document.activeElement
    const element = panel.current
    element?.focus({ preventScroll: true })
    return () => {
      if (element?.contains(document.activeElement) && opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={name}
      tabIndex={-1}
      className="detail"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-bold break-words">{name}</h2>
          <p className="mt-0.5 text-sm text-soft">
            {TYPE_WORD[service.type]}
            {status && `. ${status}.`}
          </p>
        </div>
        <button type="button" className="button-quiet shrink-0" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="mt-3 wrap-anywhere">{service.address.trim() || 'No address yet'}</p>

      {endpoints.length > 0 && (
        <ul className="mt-4 border-t border-rule">
          {endpoints.map(({ endpoint, address, flows }) => {
            const down = here && target.endpoint === endpoint
            return (
              <li key={endpoint} className="border-b border-rule py-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="min-w-0 text-base font-bold wrap-anywhere">{endpoint}</h3>
                  <button
                    type="button"
                    className="button-quiet shrink-0"
                    aria-label={down ? `Bring ${endpoint} back` : `Take ${endpoint} down`}
                    onClick={() => onTarget(down ? null : { serviceId: service.id, endpoint })}
                  >
                    {down ? 'Bring back' : 'Take down'}
                  </button>
                </div>
                {address && <p className="mt-1 wrap-anywhere">{address}</p>}
                <p className="mt-0.5 text-soft">Used by {flows.join(', ')}</p>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        className={`${allDown ? 'button' : 'button-danger'} mt-4 w-full`}
        onClick={() => onTarget(allDown ? null : { serviceId: service.id })}
      >
        {allDown ? `Bring ${name} back` : `Take ${name} down`}
      </button>
    </div>
  )
}
