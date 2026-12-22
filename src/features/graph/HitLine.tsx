import type { Edge, EdgeProps } from '@xyflow/react'
import type { CSSProperties } from 'react'
import type { Line } from './layout'
import type { LineLook } from './looks'
import { headingAtEnd, roundedPath, shortened } from './path'

export type HitEdge = Edge<
  {
    line: Line
    look: LineLook
    breakRoom: number
    /** Place in the fall, 0 first. */
    order: number
  },
  'hit'
>

/**
 * The line between two services. A hit that reaches something dead is drawn the way a circuit diagram draws an open
 * switch: the line stops short and its blade hangs loose.
 */
export function HitLine({ data }: EdgeProps<HitEdge>) {
  if (!data) return null
  const { line, look, breakRoom, order } = data
  const end = line.points.at(-1)
  if (!end) return null
  const broken = look.state === 'broken'
  const numbers = look.numbers.join(', ')
  const badgeWidth = Math.max(20, 12 + numbers.length * 7)

  return (
    <g className="hit-line" data-state={look.state} style={{ '--order': order } as CSSProperties}>
      <path className="hit-line-body" d={roundedPath(shortened(line.points, broken ? breakRoom : 8))} />
      {/* From here on, x runs in the direction of travel and the callee starts at 0. */}
      <g transform={`translate(${end.x} ${end.y}) rotate(${headingAtEnd(line.points)})`}>
        {broken ? (
          <>
            <path className="hit-line-body" d={`M${-breakRoom} 0L-8 -${breakRoom * 0.5}`} />
            <circle className="hit-line-contact" cx={-breakRoom} r="3.5" />
            <circle className="hit-line-contact" cx="-4" r="3.5" />
          </>
        ) : (
          <path className="hit-line-head" d="M-11 -6.5L-1 0L-11 6.5z" />
        )}
      </g>
      {numbers && (
        <g className="hit-line-number" transform={`translate(${line.badge.x} ${line.badge.y})`}>
          <rect x={-badgeWidth / 2} y="-10" width={badgeWidth} height="20" rx="10" />
          <text textAnchor="middle" dominantBaseline="central">
            {numbers}
          </text>
        </g>
      )}
    </g>
  )
}
