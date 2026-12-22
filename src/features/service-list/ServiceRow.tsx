import { useState } from 'react'
import type { Service, ServiceType } from '../project'
import { Breaker } from './Breaker'
import { IconButton } from './IconButton'

const TYPES: [ServiceType, string][] = [
  ['fe', 'Frontend'],
  ['be', 'Backend'],
  ['queue', 'Queue'],
]

type Props = {
  service: Service
  down: boolean
  /** Something about this row that makes the words on screen ambiguous. */
  note: string | undefined
  /** Names of the flows that use this service. It can only be removed when there are none. */
  usedIn: string[]
  onToggle: () => void
  onChange: (patch: Partial<Omit<Service, 'id'>>) => void
  onRemove: () => void
}

export function ServiceRow({ service, down, note, usedIn, onToggle, onChange, onRemove }: Props) {
  const [refused, setRefused] = useState(false)
  const name = service.name.trim() || 'Unnamed service'
  const inUse = refused && usedIn.length > 0

  return (
    <li className="flex gap-3 border-b border-rule py-3">
      <Breaker name={name} on={!down} onToggle={onToggle} />
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5">
        <div className="flex gap-2">
          <input
            className="field min-w-0 flex-1 font-bold"
            aria-label="Service name"
            placeholder="Name"
            value={service.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
          <select
            className="field w-27 shrink-0"
            aria-label={`Type of ${name}`}
            value={service.type}
            onChange={(event) => onChange({ type: event.target.value as ServiceType })}
          >
            {TYPES.map(([type, word]) => (
              <option key={type} value={type}>
                {word}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <input
            className="field min-w-0 flex-1"
            aria-label={`Address of ${name}`}
            placeholder={service.type === 'queue' ? 'queue://topic' : 'https://'}
            inputMode="url"
            autoCapitalize="off"
            spellCheck={false}
            value={service.address}
            onChange={(event) => onChange({ address: event.target.value })}
          />
          <IconButton
            icon="remove"
            label={`Remove ${name}`}
            onClick={() => (usedIn.length > 0 ? setRefused(true) : onRemove())}
          />
        </div>
        {(note || inUse) && (
          <p role="status" className="text-sm text-failing-ink">
            {inUse ? `Used in ${usedIn.join(', ')}. Remove those hits first.` : note}
          </p>
        )}
      </div>
    </li>
  )
}
