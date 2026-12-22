import { describe, expect, it } from 'vitest'
import { exampleProject } from '../project'
import { orderLanes, spread } from './lanes'
import { layOut, type Layout, type Point, type Shape } from './layout'
import { linkId, linksOf, type Link } from './links'
import { headingAtEnd, roundedPath, shortened } from './path'
import { NARROW, WIDE } from './shapes'

const link = (pair: string): Link => {
  const [from = '', to = ''] = pair.split('>')
  return { id: linkId(from, to), from, to }
}
const idsOf = (links: Link[]) => [...new Set(links.flatMap((l) => [l.from, l.to]))]

const inside = (p: Point, corner: Point, shape: Shape) =>
  p.x > corner.x + 0.5 && p.x < corner.x + shape.nodeWidth - 0.5 && p.y > corner.y + 0.5 && p.y < corner.y + shape.nodeHeight - 0.5

/** Points every few pixels along a line. */
function along(points: Point[]): Point[] {
  return points.slice(1).flatMap((to, i) => {
    const from = points[i]!
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4) || 1
    return Array.from({ length: steps + 1 }, (_, k) => ({
      x: from.x + ((to.x - from.x) * k) / steps,
      y: from.y + ((to.y - from.y) * k) / steps,
    }))
  })
}

function expectClean(layout: Layout, links: Link[], shape: Shape) {
  for (const { id, from, to } of links) {
    const { points, badge } = layout.lines[id]!
    for (const p of along(points)) {
      for (const [node, corner] of Object.entries(layout.nodes)) {
        expect(inside(p, corner, shape), `${id} runs through ${node}`).toBe(false)
      }
    }
    // It starts and ends on the border of the right services, and turns only at right angles.
    const grown = { ...shape, nodeWidth: shape.nodeWidth + 2, nodeHeight: shape.nodeHeight + 2 }
    const corner = (node: string) => ({ x: layout.nodes[node]!.x - 1, y: layout.nodes[node]!.y - 1 })
    expect(inside(points[0]!, corner(from), grown), `${id} starts at ${from}`).toBe(true)
    expect(inside(points.at(-1)!, corner(to), grown), `${id} ends at ${to}`).toBe(true)
    points.slice(1).forEach((p, i) => {
      const before = points[i]!
      expect(Math.min(Math.abs(p.x - before.x), Math.abs(p.y - before.y))).toBeLessThan(0.5)
    })
    const [last, end] = points.slice(-2) as [Point, Point]
    expect(Math.hypot(end.x - badge.x, end.y - badge.y)).toBeLessThan(Math.hypot(end.x - last.x, end.y - last.y))
  }
}

describe.each([
  ['wide', WIDE],
  ['narrow', NARROW],
])('the %s layout', (_, shape) => {
  it('keeps the example clear of its own lines', () => {
    const links = linksOf(exampleProject)
    const layout = layOut(exampleProject.services.map((s) => s.id), links, shape)
    expect(links.map((l) => l.id)).toEqual(['web>order', 'order>stock', 'order>payment', 'order>queue', 'queue>notif', 'web>stock'])
    expectClean(layout, links, shape)
  })

  it.each([
    ['services that call each other', ['web>a', 'a>b', 'b>a', 'b>c']],
    ['a call that skips ranks', ['web>a', 'a>b', 'b>c', 'web>c', 'web>b', 'c>a']],
    ['many callers of one service', ['w1>a', 'w2>a', 'w3>a', 'w4>a', 'w5>a', 'a>b']],
    ['two separate groups', ['web>a', 'x>y']],
  ])('routes %s', (_, pairs) => {
    const links = pairs.map(link)
    expectClean(layOut(idsOf(links), links, shape), links, shape)
  })

  it('gives lines from different services their own lane', () => {
    const links = linksOf(exampleProject)
    const { lines } = layOut(exampleProject.services.map((s) => s.id), links, shape)
    const upright = (id: string) => along(lines[id]!.points)
    const shared = upright('web>stock').filter((p) =>
      upright('order>payment').some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 3),
    )
    // They may cross, but never run along each other.
    expect(shared.length).toBeLessThan(6)
  })

  it('counts lines that run around the outside when it measures the map', () => {
    const links = ['a>b', 'b>c', 'c>d', 'a>d', 'd>a', 'c>a', 'd>b'].map(link)
    const { width, height, lines } = layOut(idsOf(links), links, shape)
    const points = Object.values(lines).flatMap((l) => l.points)
    expect(Math.min(...points.map((p) => Math.min(p.x, p.y)))).toBeGreaterThanOrEqual(0)
    expect(Math.max(...points.map((p) => p.x))).toBeLessThanOrEqual(width)
    expect(Math.max(...points.map((p) => p.y))).toBeLessThanOrEqual(height)
  })

  it('keeps the numbers of a call and its answer apart', () => {
    const links = ['a>b', 'b>a'].map(link)
    const { lines } = layOut(['a', 'b'], links, shape)
    const [there, back] = [lines['a>b']!.badge, lines['b>a']!.badge]
    expect(Math.hypot(there.x - back.x, there.y - back.y)).toBeGreaterThanOrEqual(20)
  })

  it('passes a rank in a straight line when there is room', () => {
    const links = linksOf(exampleProject)
    const { points } = layOut(exampleProject.services.map((s) => s.id), links, shape).lines['web>stock']!
    // Out of shop-web, one turn into its lane, one turn out of it, into stock-api.
    expect(points).toHaveLength(4)
  })

  it('places a service that nothing calls, and copes with none at all', () => {
    expect(layOut(['alone'], [], shape).nodes['alone']).toEqual({ x: 0, y: 0 })
    expect(layOut([], [], shape)).toEqual({ width: 0, height: 0, nodes: {}, lines: {} })
  })
})

it('fits the narrow example on a 390 px screen without shrinking it', () => {
  const layout = layOut(exampleProject.services.map((s) => s.id), linksOf(exampleProject), NARROW)
  expect(layout.width).toBeLessThanOrEqual(390 - 24)
})

describe('lines', () => {
  const corner: Point[] = [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 30 }]

  it('rounds turns and keeps both ends', () => {
    expect(roundedPath(corner)).toBe('M0 0L32 0Q40 0 40 8L40 30')
    expect(roundedPath([])).toBe('')
  })

  it('stops short of the end and knows where it was heading', () => {
    expect(shortened(corner, 10).at(-1)).toEqual({ x: 40, y: 20 })
    expect(headingAtEnd(corner)).toBe(90)
  })

  it('spreads ends evenly and squeezes them when there is no room', () => {
    expect(spread(1, 16, 40)).toEqual([0])
    expect(spread(3, 16, 40)).toEqual([-16, 0, 16])
    expect(spread(5, 16, 40)).toEqual([-20, -10, 0, 10, 20])
  })

  it('orders lanes so that lines do not cross when they do not have to', () => {
    const upper = { key: 'upper', enter: 0, leaves: [20] }
    const lower = { key: 'lower', enter: 10, leaves: [30] }
    expect(orderLanes([upper, lower]).map((l) => l.key)).toEqual(['lower', 'upper'])
  })
})
