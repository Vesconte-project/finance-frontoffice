import { formatInstrumentDate } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesGap, SeriesPoint, SeriesRange, SeriesSpan } from './view'

/**
 * Whether banks made loans to companies harder or easier to get, by the quarter of the survey that asked them (`/study?line=lending_standards`):
 * the shape its block draws, and every word about it. The figure is the share of banks that tightened less the share that eased: over zero more
 * tightened. It says neither how many did, nor how strict they are.
 */

export type Balance = 'tightened' | 'eased' | 'as_many'
/** What banks said of one size of borrower. */
export type Borrowers = {
  key: string
  /** "Small firms". */
  label: string
  points: readonly SeriesPoint[]
  breaks?: InstrumentSeries['breaks']
  gaps: readonly SeriesGap[]
  /** Its last quarter: one size can come later than the other. */
  newest: { date: InstrumentDate; value: number }
  balance: Balance
  usual: { low: number; high: number } | null
  /** How far back the usual range goes. */
  years: number
  /** The quarters in a row in which more banks tightened, oldest first. */
  stretches: readonly { from: InstrumentDate; to: InstrumentDate }[]
  /** When the one that goes on began, if that was before the last quarter. */
  since: InstrumentDate | null
}
export type Lending = { /** The larger borrowers first. */ sizes: readonly Borrowers[]; ranges: readonly SeriesRange[]; sources: IndicatorSources }

export const SHARE: InstrumentUnit = { kind: 'percent' }
export const COUNTED = 'Share of banks that tightened, less the share that eased'
export const HARDER = 'Loans harder to get', EASIER = 'Loans easier to get', EVEN = 'As many banks tightened as eased'
const MORE: Readonly<Record<Balance, string>> = { tightened: 'More banks tightened', eased: 'More banks eased', as_many: EVEN }
/** Who borrows, by the answer's own word. */
export const FIRMS: Readonly<Record<string, string>> = { 'large-and-middle-market-firms': 'Large and mid-size firms', 'small-firms': 'Small firms' }

export const balanceWords = ({ balance, since }: Borrowers) => `${MORE[balance]}${since ? `, every quarter since ${formatInstrumentDate(since)}` : ''}`
/** The bands behind the lines, of the first of them: two sets of bands would hide each other. */
export const stretchesOf = ([{ label, stretches }]: readonly Borrowers[]): SeriesSpan[] => stretches.map((stretch) => ({ ...stretch, label: `${MORE.tightened}: ${label.toLowerCase()}` }))
/** One name for the usual ranges, which can go back as far as each other or not. Null without any. */
export function usualOf(sizes: readonly Borrowers[]): string | null {
  const years = [...new Set(sizes.flatMap((one) => (one.usual ? [one.years] : [])))].sort((a, b) => b - a)
  return years.length ? `Usual range, ${years.join(' and ')} years` : null
}
