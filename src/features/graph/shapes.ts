import type { Shape } from './layout'

/** For a board with room to run to the right. */
export const WIDE: Shape = {
  direction: 'right',
  nodeWidth: 176,
  nodeHeight: 68,
  rankGap: 112,
  siblingGap: 36,
  approach: 60,
  breakRoom: 30,
}

/** For a phone: hits run down, and three services still fit side by side. */
export const NARROW: Shape = {
  direction: 'down',
  nodeWidth: 114,
  nodeHeight: 60,
  rankGap: 80,
  siblingGap: 8,
  approach: 52,
  breakRoom: 24,
}
