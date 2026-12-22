/** How a long list shortens and how a table puts its rows in order. Pure, with no imports. */

/** Rows a list opens with on a phone, and a table. */
export const LIST_FIRST = 5, TABLE_FIRST = 8
/** A button for one or two rows costs more than the rows. */
const SPARE = 2

export type Late = 'phone' | 'always' | undefined

/**
 * Which rows wait for "Show all": `phone` on a phone only, `always` at every width. Rows that
 * `keep` says stay (the rest of a list, the chosen one) are never late.
 */
export function lateRows(count: number, { first = LIST_FIRST, wide = Infinity, keep }: { first?: number; wide?: number; keep?: (index: number) => boolean } = {}): Late[] {
  return Array.from({ length: count }, (_, index) => {
    if (keep?.(index)) return undefined
    if (count > wide + SPARE && index >= wide) return 'always'
    return count > first + SPARE && index >= first ? 'phone' : undefined
  })
}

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
