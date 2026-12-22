import dagre from '@dagrejs/dagre'
import { orderLanes, spread, type Lane } from './lanes'
import type { Link } from './links'

export type Point = { x: number; y: number }

export type Shape = {
  /** Which way hits run: to the right on a wide board, down on a narrow one. */
  direction: 'right' | 'down'
  nodeWidth: number
  nodeHeight: number
  /** Space between one rank of services and the next. */
  rankGap: number
  /** Space between services in the same rank. */
  siblingGap: number
  /** The straight run into a service. It carries the hit number and, when the hit fails, the open switch. */
  approach: number
  /** How far before the service a failed line stops. */
  breakRoom: number
}

export type Line = {
  /** Points from the border of the caller to the border of the callee. Every stretch is level or upright. */
  points: Point[]
  /** Where the hit number sits, on the straight run into the callee. */
  badge: Point
}

export type Layout = {
  width: number
  height: number
  /** Top left corner of each service. */
  nodes: Record<string, Point>
  lines: Record<string, Line>
}

/**
 * dagre decides ranks and order. The lines are routed here: one turn per gap, with a lane for every source, so lines
 * from different services stay apart. Only a very dense map can still make two of them share a stretch.
 *
 * `main` is the axis hits run along and `cross` the other one, so both directions share one routine.
 */
export function layOut(ids: string[], links: Link[], shape: Shape): Layout {
  const down = shape.direction === 'down'
  const size = down
    ? { main: shape.nodeHeight, cross: shape.nodeWidth }
    : { main: shape.nodeWidth, cross: shape.nodeHeight }

  const graph = new dagre.graphlib.Graph({ multigraph: true })
  graph.setGraph({ rankdir: down ? 'TB' : 'LR', ranksep: shape.rankGap, nodesep: shape.siblingGap, edgesep: 24 })
  for (const id of ids) graph.setNode(id, { width: shape.nodeWidth, height: shape.nodeHeight })
  for (const link of links) graph.setEdge(link.from, link.to, {}, link.id)
  if (ids.length > 0) dagre.layout(graph)

  const axis = (p: Point) => (down ? { main: p.y, cross: p.x } : { main: p.x, cross: p.y })
  const point = (main: number, cross: number): Point => (down ? { x: cross, y: main } : { x: main, y: cross })

  const center = new Map(ids.map((id) => [id, axis(graph.node(id) as Point)]))
  const ranks = [...new Set([...center.values()].map((c) => Math.round(c.main)))].sort((a, b) => a - b)
  const rankOf = (id: string) => ranks.indexOf(Math.round(center.get(id)!.main))

  // The cross positions a link passes on its way, one per rank it crosses, ends included.
  const routes = links.map((link) => {
    const from = rankOf(link.from)
    const to = rankOf(link.to)
    const step = to > from ? 1 : -1
    const bends = (graph.edge(link.from, link.to, link.id) as { points: Point[] }).points.map(axis)
    const via: number[] = []
    for (let rank = from + step; rank !== to; rank += step) {
      const main = ranks[rank]!
      const nearest = bends.reduce((a, b) => (Math.abs(b.main - main) < Math.abs(a.main - main) ? b : a))
      via.push(nearest.cross)
    }
    return { link, from, to, step, via }
  })

  // Lines that meet at one side of a service get their own spot on that side.
  const spot = new Map<string, number>()
  for (const id of ids) {
    const at = center.get(id)!.cross
    const before = (r: (typeof routes)[number]) => r.via.at(-1) ?? center.get(r.link.from)!.cross
    const near = [
      ...routes.filter((r) => r.step === 1 && r.link.to === id).map((r) => ({ key: `${r.link.id} end`, from: before(r) })),
      ...routes.filter((r) => r.step === -1 && r.link.from === id).slice(0, 1).map(() => ({ key: `${id} back`, from: Infinity })),
    ]
    const far = [
      ...routes.filter((r) => r.step === 1 && r.link.from === id).slice(0, 1).map(() => ({ key: `${id} out`, from: at })),
      ...routes.filter((r) => r.step === -1 && r.link.to === id).map((r) => ({ key: `${r.link.id} end`, from: before(r) + 1 })),
    ]
    for (const side of [near, far]) {
      side.sort((a, b) => a.from - b.from)
      // A little more than a hit number is wide, so two of them side by side stay readable.
      const offsets = spread(side.length, 22, size.cross - 20)
      side.forEach((end, i) => spot.set(end.key, at + offsets[i]!))
    }
  }

  // A line that passes a rank close to where it goes next, or where it came from, stays straight if nothing is in the way.
  const isFree = (rank: number, cross: number, route: (typeof routes)[number]) =>
    ids.every((id) => rankOf(id) !== rank || Math.abs(center.get(id)!.cross - cross) > size.cross / 2 + 8) &&
    routes.every((other) => {
      const passes = other.via[(rank - other.from) * other.step - 1]
      return other === route || passes === undefined || Math.abs(passes - cross) > 8
    })
  for (const route of routes) {
    const { via, link } = route
    const start = spot.get(`${link.from} ${route.step === 1 ? 'out' : 'back'}`)!
    const end = spot.get(`${link.id} end`)!
    const straighten = (i: number, neighbour: number) => {
      const near = Math.abs(via[i]! - neighbour) < 24
      if (near && isFree(route.from + route.step * (i + 1), neighbour, route)) via[i] = neighbour
    }
    for (let i = via.length - 1; i >= 0; i--) straighten(i, via[i + 1] ?? end)
    for (let i = 0; i < via.length; i++) if (via[i] !== (via[i + 1] ?? end)) straighten(i, via[i - 1] ?? start)
  }

  // Every line that turns in a gap turns in a lane. Lines from the same spot share theirs.
  const lanes = ranks.map(() => ({ forth: new Map<string, Lane>(), back: new Map<string, Lane>() }))
  const legs = routes.map((route) => {
    const forth = route.step === 1
    const start = spot.get(`${route.link.from} ${forth ? 'out' : 'back'}`)!
    const stops = [start, ...route.via, spot.get(`${route.link.id} end`)!]
    return stops.slice(1).map((leave, i) => {
      const enter = stops[i]!
      const gap = forth ? route.from + i : route.from - i - 1
      const shared = lanes[gap]![forth ? 'forth' : 'back']
      const key = `${route.link.from} ${route.step} ${Math.round(enter)}`
      const lane = shared.get(key) ?? { key, enter, leaves: [] }
      lane.leaves.push(leave)
      shared.set(key, lane)
      return { gap, key, enter, leave }
    })
  })
  // The lane nearest to where the lines are going keeps the full approach free. The others queue up behind it.
  const laneAt = lanes.map(({ forth, back }, gap) => {
    const place = (gapLanes: Map<string, Lane>, last: number, step: 1 | -1) => {
      const ordered = orderLanes([...gapLanes.values()])
      const room = shape.rankGap - shape.approach - 8
      const spacing = ordered.length > 1 ? Math.min(14, room / (ordered.length - 1)) : 0
      return ordered.map((lane, i) => [lane.key, last - step * (ordered.length - 1 - i) * spacing] as const)
    }
    const before = ranks[gap]! + size.main / 2
    const after = (ranks[gap + 1] ?? 0) - size.main / 2
    return new Map([...place(forth, after - shape.approach, 1), ...place(back, before + shape.approach, -1)])
  })

  const lines: Record<string, Line> = {}
  routes.forEach((route, i) => {
    const edge = size.main / 2
    const startMain = center.get(route.link.from)!.main + route.step * edge
    const endMain = center.get(route.link.to)!.main - route.step * edge
    const points = [point(startMain, legs[i]![0]!.enter)]
    for (const leg of legs[i]!) {
      const lane = laneAt[leg.gap]!.get(leg.key)!
      points.push(point(lane, leg.enter), point(lane, leg.leave))
    }
    const endCross = legs[i]!.at(-1)!.leave
    points.push(point(endMain, endCross))
    lines[route.link.id] = {
      points: withoutRepeats(points),
      badge: point(endMain - route.step * (shape.breakRoom + (shape.approach - shape.breakRoom) / 2), endCross),
    }
  })

  const nodes: Record<string, Point> = {}
  for (const id of ids) {
    const { x, y } = graph.node(id) as Point
    nodes[id] = { x: x - shape.nodeWidth / 2, y: y - shape.nodeHeight / 2 }
  }
  return fromOrigin(nodes, lines, shape)
}

/** Measures services and lines together, since a line can run around the outside, and moves the lot to start at 0. */
function fromOrigin(nodes: Layout['nodes'], lines: Layout['lines'], shape: Shape): Layout {
  const corners = Object.values(nodes).flatMap((p) => [p, { x: p.x + shape.nodeWidth, y: p.y + shape.nodeHeight }])
  const all = [...corners, ...Object.values(lines).flatMap((line) => line.points)]
  if (all.length === 0) return { width: 0, height: 0, nodes, lines }
  const left = Math.min(...all.map((p) => p.x))
  const top = Math.min(...all.map((p) => p.y))
  const move = (p: Point) => ({ x: p.x - left, y: p.y - top })
  return {
    width: Math.max(...all.map((p) => p.x)) - left,
    height: Math.max(...all.map((p) => p.y)) - top,
    nodes: Object.fromEntries(Object.entries(nodes).map(([id, p]) => [id, move(p)])),
    lines: Object.fromEntries(
      Object.entries(lines).map(([id, line]) => [id, { points: line.points.map(move), badge: move(line.badge) }]),
    ),
  }
}

/** Drops points that sit on the previous one or in the middle of a straight stretch. */
function withoutRepeats(points: Point[]): Point[] {
  const same = (a: number, b: number) => Math.abs(a - b) < 0.5
  const kept: Point[] = []
  for (const p of points) {
    const a = kept.at(-1)
    if (a && same(a.x, p.x) && same(a.y, p.y)) continue
    const b = kept.at(-2)
    if (a && b && ((same(a.x, p.x) && same(b.x, p.x)) || (same(a.y, p.y) && same(b.y, p.y)))) kept.pop()
    kept.push(p)
  }
  return kept
}
