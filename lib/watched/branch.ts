/**
 * The line of a figure: it falls from the middle value through the rows, and at each company it
 * branches to that company's value. Left is less, right is more.
 */
import type { Cloud } from '../companies/cloud'

/** How round the branch leaves the line. */
const BEND = 9
/** The air between a number and the line it stands beside. */
const AIR = 5
const LEAST_AIR = 3
/** The line reaches a little into the branch, so no joint shows. */
const OVERLAP = 2

export type Branch = {
  path: string
  /** Where the number starts. */
  left: number
  /** The number stands over the line. */
  crosses: boolean
}

type Fall = { stem: number; at: number; y: number }
/** The value is less than the middle one, more, or the same: too near to tell from where it stands. */
type Side = -1 | 0 | 1

const bendOf = ({ stem, at }: Pick<Fall, 'stem' | 'at'>) => Math.min(BEND, Math.abs(at - stem))

/** How far down the line goes before the branch leaves it. */
export const leavesAt = ({ stem, at, y }: Fall) => y - bendOf({ stem, at })

/** `at` is where the value stands in a column `width` wide, `stem` where the line falls, and `text` the width of the number. */
export function branchOf({ stem, at, y, width, text, side }: Fall & { width: number; text: number; side: Side }): Branch {
  const away = at - stem
  const bend = bendOf({ stem, at })
  const left = numberAt({ stem, at, width, text, side })
  return {
    path: `M${stem} ${y - bend - OVERLAP}Q${stem} ${y} ${(stem + Math.sign(away) * bend).toFixed(2)} ${y}H${at.toFixed(2)}`,
    left,
    crosses: left < stem + 2 && left + text > stem - 2,
  }
}

/** The number stands over its dot, on its own side of the line; where that side is too narrow, on the other. */
function numberAt({ stem, at, width, text, side }: { stem: number; at: number; width: number; text: number; side: Side }): number {
  const inside = (left: number) => Math.max(0, Math.min(width - text, left))
  const over = at - text / 2
  if (over >= stem + AIR || over + text <= stem - AIR) return inside(over)
  const goesLeft = side < 0 || (side === 0 && stem > width / 2)
  const [left, right] = [stem - AIR - 1 - text, stem + AIR + 1]
  if (goesLeft) return inside(left < 0 && stem + AIR + text <= width ? stem + AIR : left)
  // Against the end of the column it can stand a little nearer to the line.
  const touches = width - text < stem + LEAST_AIR
  return inside(touches && stem - AIR - text >= 0 ? stem - AIR - text : right)
}

/**
 * A scale as wide as the column, for a number with no line falling to it. It breaks where the
 * company stands apart from the scale, as in the crowd.
 */
export function shortScaleOf({ apart, line, xOf }: Pick<Cloud, 'apart' | 'line' | 'xOf'>, value: number, y: number, width: number): string {
  const at = xOf(value)
  const under = !apart.zeros && apart.under > 0 && at <= apart.under
  const over = apart.over < width && at >= apart.over
  const before = apart.zeros || (under ? apart.under : 0)
  const parts = [
    before ? `M0 ${y}H${before.toFixed(1)}` : '',
    `M${(before ? line[0] : 0).toFixed(1)} ${y}H${(over ? line[1] : width).toFixed(1)}`,
    over ? `M${apart.over.toFixed(1)} ${y}H${width}` : '',
  ]
  return parts.join('')
}

/** What the line meets in a row: the company's value, a figure it does not have, or nothing of this figure. */
export type Meets = 'value' | 'missing' | 'nothing'
/** How the line stands in a row: it goes on, it ends at this company, or it is not there. */
export type Stem = 'through' | 'last' | 'none'

/** The line ends at the last company with a value, and stops at the rule over one without. */
export function stemsOf(rows: readonly Meets[]): Stem[] {
  const last = rows.lastIndexOf('value')
  return rows.map((meets, index) => (index > last || meets === 'missing' ? 'none' : index === last ? 'last' : 'through'))
}
