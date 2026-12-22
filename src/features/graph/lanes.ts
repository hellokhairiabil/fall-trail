/** An upright run in the gap between two ranks: a line comes in at `enter` and leaves towards each of `leaves`. */
export type Lane = {
  key: string
  enter: number
  leaves: number[]
}

/** `count` offsets around zero, `step` apart, closer together when they would not fit in `room`. */
export function spread(count: number, step: number, room: number): number[] {
  const gap = count > 1 ? Math.min(step, room / (count - 1)) : 0
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * gap)
}

const spans = (lane: Lane, cross: number) => {
  const all = [lane.enter, ...lane.leaves]
  return cross > Math.min(...all) && cross < Math.max(...all)
}

/** How often lines cross when `left` runs before `right`. */
const crossings = (left: Lane, right: Lane) =>
  left.leaves.filter((leave) => spans(right, leave)).length + (spans(left, right.enter) ? 1 : 0)

/** Puts lanes in the order with the fewest crossings, one lane at a time. */
export function orderLanes(lanes: Lane[]): Lane[] {
  const placed: Lane[] = []
  for (const lane of lanes) {
    const cost = (at: number) =>
      placed.reduce((sum, other, i) => sum + (i < at ? crossings(other, lane) : crossings(lane, other)), 0)
    let best = 0
    for (let at = 1; at <= placed.length; at++) if (cost(at) < cost(best)) best = at
    placed.splice(best, 0, lane)
  }
  return placed
}
