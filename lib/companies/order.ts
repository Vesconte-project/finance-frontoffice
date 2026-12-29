/**
 * The order the reader makes.
 *
 * Number  = 100 × (companies behind + half of those equal) ÷ (all others with the figure),
 *           in the reader's direction.
 * Average = Σ(weight × number) ÷ Σ(weights). The highest comes first.
 *
 * Nothing here knows which direction is better or which weight is usual: both come from the
 * reader. A company that misses a counted figure has no average and no position.
 */
import { valueOf, type Company, type FigureKey } from './contract'

export type Direction = 'high' | 'low'
export type Rule = { key: FigureKey; direction: Direction; weight: number }

/** The values of one figure, smallest first. */
export type Spread = readonly number[]
export type Spreads = Readonly<Partial<Record<FigureKey, Spread>>>

export type Standing = { others: number; behind: number; same: number; number: number }

export type RankedCompany = { company: Company; average: number; position: number }
export type Order = { rows: readonly RankedCompany[]; missing: readonly Company[] }

/** Averages this close are the same average: only the arithmetic of the computer tells them apart. */
const SAME = 1e-9
/** With as many decimals as that, no two different averages look equal. */
const MOST_DECIMALS = 9

export function spreadsOf(companies: readonly Company[], keys: readonly FigureKey[]): Spreads {
  return Object.fromEntries(keys.map((key) => [
    key,
    companies.map((company) => valueOf(company, key)).filter((value) => value !== null).sort((a, b) => a - b),
  ]))
}

/** As many companies above it as below: half way between the two in the middle when their number is even. */
export function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const half = sorted.length >> 1
  return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2
}

/** How many values of a sorted list come before `value`, with or without those equal to it. */
export function countBelow(sorted: Spread, value: number, andEqual = false): number {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (sorted[middle]! < value || (andEqual && sorted[middle] === value)) low = middle + 1
    else high = middle
  }
  return low
}

/** Where one value stands among all the companies that have the figure. */
export function standing(spread: Spread, value: number, direction: Direction): Standing {
  const below = countBelow(spread, value)
  const upTo = countBelow(spread, value, true)
  const others = spread.length - 1
  const same = upTo - below - 1
  const behind = direction === 'high' ? below : spread.length - upTo
  return { others, same, behind, number: others > 0 ? (100 * (behind + same / 2)) / others : 50 }
}

const totalOf = (rules: readonly Rule[]) => rules.reduce((sum, rule) => sum + rule.weight, 0)

/** The share of one weight in all of them, in percent. */
export function shareOf(rule: Rule, rules: readonly Rule[]): number {
  return (rule.weight / totalOf(rules)) * 100
}

/** The companies in the reader's order, and those without a position, both A to Z where nothing else decides. */
export function orderCompanies(companies: readonly Company[], spreads: Spreads, rules: readonly Rule[]): Order {
  const total = totalOf(rules)
  const missing: Company[] = []
  const rows: RankedCompany[] = []
  for (const company of companies) {
    const values = rules.map((rule) => valueOf(company, rule.key))
    if (values.includes(null)) {
      missing.push(company)
      continue
    }
    const average = rules.reduce(
      (sum, rule, index) => sum + standing(spreads[rule.key]!, values[index]!, rule.direction).number * (rule.weight / total),
      0,
    )
    rows.push({ company, average, position: 0 })
  }
  // The companies come A to Z and the sort is stable, so equal averages stay A to Z.
  rows.sort((a, b) => (Math.abs(b.average - a.average) < SAME ? 0 : b.average - a.average))
  rows.forEach((row, index) => {
    const before = rows[index - 1]
    row.position = before && Math.abs(before.average - row.average) < SAME ? before.position : index + 1
  })
  return { rows, missing }
}

/**
 * The nearest different positions above and below a row, with as many decimals as it takes to
 * tell the averages apart.
 */
export function neighbours(rows: readonly RankedCompany[], index: number): { near: RankedCompany[]; decimals: number } {
  const row = rows[index]!
  const above = rows.slice(0, index).reverse().find((other) => other.position !== row.position)
  const below = rows.slice(index).find((other) => other.position !== row.position)
  const near = [above, below].filter((other) => other !== undefined)
  let decimals = 1
  while (decimals < MOST_DECIMALS && near.some((other) => other.average.toFixed(decimals) === row.average.toFixed(decimals))) decimals += 1
  return { near, decimals }
}
