import { APPLE_YEARS, type FiledYear } from '../apple-accounts'

/** Where a dollar of sales goes: five lines that add up to sales in every year. */
export type LineKey = 'cost' | 'selling' | 'research' | 'tax' | 'net'
export type Role = 'cost' | 'profit'

export const YEARS = APPLE_YEARS
export const LAST = YEARS.length - 1

export const LINES: readonly { key: LineKey; name: string; role: Role; phrase: string }[] = [
  { key: 'cost', name: 'Cost of sales', role: 'cost', phrase: 'spent on what it sold' },
  { key: 'selling', name: 'Selling and admin', role: 'cost', phrase: 'spent on selling and admin' },
  { key: 'research', name: 'Research', role: 'cost', phrase: 'spent on research and development' },
  { key: 'tax', name: 'Tax, net of other income', role: 'cost', phrase: 'paid in tax, net of other income' },
  { key: 'net', name: 'Net income', role: 'profit', phrase: 'kept as net income' },
]

export function amountOf(year: FiledYear, key: LineKey): number {
  if (key === 'cost') return year.costOfSales
  if (key === 'selling') return year.selling
  if (key === 'research') return year.research
  if (key === 'tax') return year.operatingIncome - year.netIncome
  return year.netIncome
}

export const shareOf = (year: FiledYear, key: LineKey): number => amountOf(year, key) / year.sales

/** The chosen line stands on the baseline; the others keep their order above it. */
export function stackOrder(chosen: LineKey): LineKey[] {
  return [...LINES.map((line) => line.key).filter((key) => key !== chosen), chosen]
}

/** USD millions as the page writes them: $478.8B, $782M. */
export const money = (millions: number): string =>
  Math.abs(millions) >= 1000 ? `$${(millions / 1000).toFixed(1)}B` : `$${Math.round(millions)}M`

export const percent = (share: number): string => `${(share * 100).toFixed(1)}%`

/** A figure as it is printed in the filing. */
export const printed = (millions: number): string => millions < 0 ? `(${Math.abs(millions).toLocaleString('en-US')})` : millions.toLocaleString('en-US')

/** The lowest, the highest and the middle half of a line's twenty shares. */
export const RANGE = Object.fromEntries(LINES.map(({ key }) => {
  const sorted = YEARS.map((year) => shareOf(year, key)).sort((left, right) => left - right)
  const at = (quantile: number) => {
    const place = (sorted.length - 1) * quantile
    const below = Math.floor(place)
    return sorted[below] + (sorted[Math.min(sorted.length - 1, below + 1)] - sorted[below]) * (place - below)
  }
  const low = sorted[0], high = sorted[sorted.length - 1]
  const place = (value: number) => (value - low) / (high - low)
  return [key, { low, high, from: place(at(0.25)), to: place(at(0.75)) }]
})) as Record<LineKey, { low: number; high: number; from: number; to: number }>

/* ---- The drawing ---- */

/** Whether the height of a column is its dollars or the whole of its year. */
export type Unit = 'Amount' | '% of sales'
export const UNITS = ['Amount', '% of sales'] as const satisfies readonly Unit[]

/** Record and split share one height, one baseline and one scale, so a year crosses from one to the other level. */
export const HEIGHT = 484
export const TOP = 84
export const STACK = HEIGHT - TOP

const LARGEST = Math.max(...YEARS.map((year) => year.sales))

export const levelOf = (millions: number): number => (millions / LARGEST) * STACK
export const heightOf = (year: FiledYear, unit: Unit): number => unit === 'Amount' ? levelOf(year.sales) : STACK
