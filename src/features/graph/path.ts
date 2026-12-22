import type { Point } from './layout'

const towards = (from: Point, to: Point, by: number): Point => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  return { x: from.x + ((to.x - from.x) / length) * by, y: from.y + ((to.y - from.y) / length) * by }
}

const at = (p: Point) => `${round(p.x)} ${round(p.y)}`
const round = (n: number) => Math.round(n * 10) / 10

/** An SVG path through the points, with rounded turns. */
export function roundedPath(points: Point[], radius = 8): string {
  const [first, ...rest] = points
  if (!first) return ''
  let path = `M${at(first)}`
  rest.forEach((corner, i) => {
    const before = points[i]!
    const after = points[i + 2]
    if (!after) {
      path += `L${at(corner)}`
      return
    }
    const reach = Math.min(
      radius,
      Math.hypot(corner.x - before.x, corner.y - before.y) / 2,
      Math.hypot(after.x - corner.x, after.y - corner.y) / 2,
    )
    path += `L${at(towards(corner, before, reach))}Q${at(corner)} ${at(towards(corner, after, reach))}`
  })
  return path
}

/** The same points, stopping `by` short of the end. */
export function shortened(points: Point[], by: number): Point[] {
  const end = points.at(-1)
  const before = points.at(-2)
  if (!end || !before) return points
  return [...points.slice(0, -1), towards(end, before, by)]
}

/** The direction of travel at the end, in degrees. 0 is to the right, 90 is down. */
export function headingAtEnd(points: Point[]): number {
  const end = points.at(-1)
  const before = points.at(-2)
  return end && before ? (Math.atan2(end.y - before.y, end.x - before.x) * 180) / Math.PI : 0
}
