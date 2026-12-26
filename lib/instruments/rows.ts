/** How a long list shortens and how a table puts its rows in order. Pure, with no imports. */

/** Rows a list opens with on a phone, and a table; and at each end of a list with two sides. */
export const LIST_FIRST = 5, TABLE_FIRST = 8, EACH_END = 3
/** A button for one or two rows costs more than the rows. */
const SPARE = 2

export type Late = 'phone' | 'always' | undefined

/**
 * Which rows wait for "Show all": `phone` on a phone only, `always` at every width. Rows that
 * `keep` says stay (the rest of a list, the chosen one) are never late. A list that runs from
 * one side to the other (sells to buys, helped to harmed) opens on `bothEnds`, not on one side.
 * With `opens` those that stay are among so many, wherever they are, and the two ends share the rest.
 */
export function lateRows(count: number, { bothEnds = false, first = bothEnds ? EACH_END * 2 : LIST_FIRST, opens, wide = Infinity, keep }: { bothEnds?: boolean; first?: number; opens?: number; wide?: number; keep?: (index: number) => boolean } = {}): Late[] {
  if (bothEnds && opens !== undefined) {
    const free = Array.from({ length: count }, (_, index) => index).filter((index) => !keep?.(index)), left = Math.max(SPARE, opens - (count - free.length)), head = Math.ceil(left / 2)
    const late = new Set(count > opens + SPARE ? free.slice(head, free.length - (left - head)) : [])
    return Array.from({ length: count }, (_, index) => (late.has(index) ? 'phone' : undefined))
  }
  return Array.from({ length: count }, (_, index) => {
    if (keep?.(index)) return undefined
    if (count > wide + SPARE && index >= wide) return 'always'
    if (bothEnds) return count > first + SPARE && index >= EACH_END && index < count - EACH_END ? 'phone' : undefined
    return count > first + SPARE && index >= first ? 'phone' : undefined
  })
}

/** The first row after the ones left out of the middle: a line there says that some are missing. */
export const afterGap = (late: readonly Late[], index: number) => index > 0 && late[index] === undefined && late[index - 1] === 'phone'

export type SortValue = number | string | null

/** Rows in the order of one value. What is missing goes last either way; equal rows keep their order. */
export function sortRows<Row>(rows: readonly Row[], valueOf: (row: Row) => SortValue, down: boolean): Row[] {
  return [...rows].sort((a, b) => {
    const one = valueOf(a), two = valueOf(b)
    if (one === null || two === null) return one === two ? 0 : one === null ? 1 : -1
    const by = typeof one === 'number' && typeof two === 'number' ? one - two : String(one).localeCompare(String(two))
    return down ? -by : by
  })
}
