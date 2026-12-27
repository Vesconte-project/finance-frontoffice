import type { OwnDots } from '../companies/cloud'

/** The measures of a figure's column that the drawings and the style sheets share, by the shape of the page. */
export type Shape = 'desk' | 'tablet' | 'phone'

/** Four or five figures on a phone leave no room for a falling line: each number has its own short scale. */
export const isFlat = (shape: Shape, figures: number) => shape === 'phone' && figures > 3

/** The crowds stand taller when almost nothing stands under them. */
export function crowdHeight(shape: Shape, { figures, companies, open }: { figures: number; companies: number; open: boolean }): number {
  if (companies === 1 || (shape !== 'phone' && companies === 2 && !open)) return 120
  if (shape === 'phone') return isFlat(shape, figures) ? 88 : 66
  return 76
}

const largestRadius = (width: number) => (width < 80 ? 2 : width < 130 ? 2.5 : width < 200 ? 3 : 3.5)
/** Still larger than a dot of the others beside it. */
const SMALLEST_RADIUS = 1.2

/** The radius of the reader's own dots in a crowd this wide: smaller as the list grows, for each to stand at its value beside the others. */
export const ownRadius = (width: number, companies: number) =>
  Math.min(largestRadius(width), Math.max(SMALLEST_RADIUS, 1.25 * Math.sqrt(width / companies)))
/** The radius of the ring on the middle value. */
export const ringRadius = (width: number) => (width < 80 ? 5 : 6.5)
/** The radius that the ring of a company alone on the list keeps free. */
const LONE_ROOM = 6.5

/** What the reader's own companies need in a crowd this wide. `alone`: the only company of the list, which has a ring around its dot. */
export const ownDots = (places: readonly number[], width: number, alone: boolean): OwnDots => ({
  places,
  room: alone ? LONE_ROOM : ownRadius(width, places.length),
  middle: ringRadius(width) + 1,
})

export const isTight = (shape: Shape, width: number) => shape !== 'phone' && width < 100
/** The width of one character of a number in a row. */
export const numberCharacter = (shape: Shape, width: number) => (shape === 'phone' ? 6.97 : isTight(shape, width) ? 7.21 : 7.81)

/** How far down its cell a company's branch runs, and the radius of the dot at its end. */
export const BRANCH_Y: Record<Shape, number> = { desk: 38.5, tablet: 37.5, phone: 31 }
export const DOT: Record<Shape, number> = { desk: 4.5, tablet: 4.5, phone: 4 }
/** The least height of a cell with a short scale. */
export const FLAT_CELL = 46
