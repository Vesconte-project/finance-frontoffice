/**
 * The report's chart, in its own units. One of them is never less than a pixel, so the words have at least the room they
 * are given here: the heading over the curve, the curve's name over or under it, and the benchmark's name at the end of its
 * line, beside the curve.
 */
export const HIGH = 158
/** Over the curve, under it, and under a curve whose name stands below its end. */
const ROOM = { over: 29, under: 10, name: 30 }
/** The curve's name is as long as the last two years at the narrowest, and a little more. */
const NAMED = 27

/** Where the benchmark's level lies, how high a point is, and what the curve's name has to clear. A run fills the chart from top to bottom, whichever way it went. */
export function chartOf(path: readonly number[]) {
  const behind = path[path.length - 1] < 0
  const last = path.slice(-NAMED)
  const top = Math.max(...path), foot = -Math.min(...path), named = -Math.min(...last)
  const scale = Math.min(10, (HIGH - ROOM.over - ROOM.under) / (top + foot), behind ? (HIGH - ROOM.over - ROOM.name) / (top + named) : Infinity)
  const under = Math.max(foot * scale + ROOM.under, behind ? named * scale + ROOM.name : 0)
  const level = ROOM.over + top * scale + (HIGH - ROOM.over - top * scale - under) / 2
  const high = (value: number) => level - value * scale
  return { behind, level, high, name: high(behind ? -named : Math.max(...last)) }
}
