import { APPLE_YEARS } from '../../apple-accounts'

/** The parts of a year's sales in the order they are taken. */
export const NAMES = ['Cost of sales', 'Operating costs', 'Tax and other', 'Kept'] as const

/**
 * Whole numbers that make a hundred together, as a reader who adds them up expects: each part gets its whole points, and
 * those still missing go to the largest remainders.
 */
export function points(parts: readonly number[]) {
  const all = parts.reduce((sum, part) => sum + part, 0)
  const exact = parts.map((part) => (100 * part) / all)
  const given = exact.map(Math.floor)
  const missing = 100 - given.reduce((sum, part) => sum + part, 0)
  const next = exact.map((part, order) => ({ order, rest: part - given[order] })).sort((a, b) => b.rest - a.rest)
  for (const { order } of next.slice(0, missing)) given[order] += 1
  return given
}

/**
 * A year of Apple's sales as shares of a hundred: `parts` as they are drawn, `whole` as they are written. What is neither
 * cost, tax nor profit is a third of one in a hundred: it goes with the tax, so that the four make the whole.
 */
export const SHARES = APPLE_YEARS.map(({ fiscalYear, sales, costOfSales, research, selling, netIncome }) => {
  const amounts = [costOfSales, research + selling, sales - costOfSales - research - selling - netIncome, netIncome]
  return { year: fiscalYear, net: netIncome, parts: amounts.map((amount) => (100 * amount) / sales), whole: points(amounts) }
})
