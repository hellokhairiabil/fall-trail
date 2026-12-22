import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { CSSProperties } from 'react'
import type { Service } from '../project'
import type { Shape } from './layout'
import type { PlateLook } from './looks'
import { TypeMark } from './TypeMark'

export type PlateNode = Node<
  {
    service: Service
    look: PlateLook
    direction: Shape['direction']
    /** Place in the fall, 0 first. */
    order: number
    inspected: boolean
    onInspect: (serviceId: string) => void
  },
  'plate'
>

/** One service on the board. Pressing it opens its details. */
export function ServicePlate({ data }: NodeProps<PlateNode>) {
  const { service, look, direction, order, inspected, onInspect } = data
  const down = direction === 'down'
  const short = down && look.short !== undefined && look.short !== look.words
  return (
    <>
      <Handle type="target" position={down ? Position.Top : Position.Left} isConnectable={false} />
      <button
        type="button"
        className="plate nodrag nopan"
        data-state={look.state}
        data-type={service.type}
        style={{ '--order': order } as CSSProperties}
        aria-expanded={inspected}
        onClick={() => onInspect(service.id)}
      >
        <span className="plate-name">{service.name.trim() || 'Unnamed'}</span>
        <span className="plate-words">
          <TypeMark type={service.type} named={look.state !== 'calm'} />
          <span key={look.words} className="truncate">
            {short && <span aria-hidden="true">{look.short}</span>}
            <span className={short ? 'sr-only' : undefined}>{look.words}</span>
          </span>
        </span>
        {service.type === 'queue' && (
          <span className="plate-slots" aria-hidden="true">
            {/* Messages pile up from the reader's side. */}
            {[4, 3, 2, 1, 0].map((place) => (
              <i key={place} style={{ '--place': place } as CSSProperties} />
            ))}
          </span>
        )}
      </button>
      <Handle type="source" position={down ? Position.Bottom : Position.Right} isConnectable={false} />
    </>
  )
}
