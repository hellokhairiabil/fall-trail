import type { Hit, Service } from '../project'
import { IconButton } from './IconButton'

type Props = {
  number: number
  of: number
  hit: Hit
  services: Service[]
  /** Why this hit does not make sense yet. */
  problem: string | undefined
  onChange: (patch: Partial<Omit<Hit, 'id'>>) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}

function ServiceSelect({ label, value, services, onChange }: { label: string; value: string; services: Service[]; onChange: (id: string) => void }) {
  const known = services.some((s) => s.id === value)
  return (
    <select className="field min-w-0 flex-1" aria-label={label} value={known ? value : ''} onChange={(event) => onChange(event.target.value)}>
      <option value="" disabled>
        Pick one
      </option>
      {services.map((service) => (
        <option key={service.id} value={service.id}>
          {service.name.trim() || 'Unnamed service'}
        </option>
      ))}
    </select>
  )
}

export function HitRow({ number, of, hit, services, problem, onChange, onMove, onRemove }: Props) {
  return (
    <li className="flex gap-3 py-2">
      <span aria-hidden="true" className="w-7.5 shrink-0 pt-2 text-center font-bold">
        {number}
      </span>
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5">
        <div className="flex items-center gap-2">
          <ServiceSelect label={`Hit ${number}, from`} value={hit.from} services={services} onChange={(from) => onChange({ from })} />
          <span aria-hidden="true">→</span>
          <ServiceSelect label={`Hit ${number}, to`} value={hit.to} services={services} onChange={(to) => onChange({ to })} />
        </div>
        <div className="flex gap-1">
          <input
            className="field mr-1 min-w-0 flex-1"
            aria-label={`Hit ${number}, endpoint`}
            placeholder="POST /orders"
            autoCapitalize="off"
            spellCheck={false}
            value={hit.endpoint}
            onChange={(event) => onChange({ endpoint: event.target.value })}
          />
          <IconButton icon="up" label={`Move hit ${number} up`} disabled={number === 1} onClick={() => onMove(-1)} />
          <IconButton icon="down" label={`Move hit ${number} down`} disabled={number === of} onClick={() => onMove(1)} />
          <IconButton icon="remove" label={`Remove hit ${number}`} onClick={onRemove} />
        </div>
        {problem && (
          <p role="status" className="text-sm text-failing-ink">
            {problem}
          </p>
        )}
      </div>
    </li>
  )
}
