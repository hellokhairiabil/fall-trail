import { useEffect, useRef } from 'react'
import type { Point } from './layout'
import { roundedPath, shortened } from './path'

export type Pulse = {
  /** Different for every step, so the same line can be travelled twice in a row. */
  key: string
  linkId: string
  /** go: arrives. break: stops where the line is cut. error: travels back. */
  kind: 'go' | 'break' | 'error'
}

type Props = {
  points: Point[]
  kind: Pulse['kind']
  breakRoom: number
  onArrive: () => void
}

const lengthOf = (points: Point[]) =>
  points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y), 0)

/** Slow enough to follow, but long lines do not take forever. */
const duration = (length: number) => Math.min(1000, Math.max(450, length * 3.2))

/** The call itself, travelling along its line. */
export function PulseDot({ points, kind, breakRoom, onArrive }: Props) {
  const dot = useRef<HTMLDivElement>(null)
  const arrive = useRef(onArrive)
  useEffect(() => {
    arrive.current = onArrive
  })

  const route = kind === 'break' ? shortened(points, breakRoom) : points
  const path = roundedPath(route)
  const time = duration(lengthOf(route))

  useEffect(() => {
    const frames = [{ offsetDistance: '0%' }, { offsetDistance: '100%' }]
    const animation = dot.current?.animate(kind === 'error' ? frames.reverse() : frames, {
      duration: time,
      easing: 'cubic-bezier(0.5, 0, 0.4, 1)',
      fill: 'forwards',
    })
    if (!animation) return
    animation.onfinish = () => arrive.current()
    return () => animation.cancel()
  }, [path, kind, time])

  return <div ref={dot} className="pulse" data-kind={kind} style={{ offsetPath: `path("${path}")` }} />
}
