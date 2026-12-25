import type { ViewChoice } from '../view-params'
import type { Answer } from './answer'
import type { DensityRow } from './charts-market'
import type { HistogramBin } from './charts-rows'
import type { EntryExitData } from './charts-time'
import type { IndicatorSources } from './indicator'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentIdentity, InstrumentUnit } from './view'

/** What the pages of indexes, coins and company credit are drawn from, once `market-reader.ts` has read the backend's answers. */

export type MarketKind = 'index' | 'crypto' | 'credit'
/** Whether an index of shares counts the dividends of its companies. Its level is points either way. */
export type Dividends = 'with dividends' | 'without dividends'
export type MarketLine = { key: string; basis: Dividends | null }

export type MarketStudy = {
  name: string
  /** What the figures are, under its name. */
  line: string
  /** The reader's money has no rate we may show, or no source has the instrument. */
  missing: 'no_rate' | 'no_source' | null
  /** The money its price is in. Null for one in points. */
  money: string | null
  /** An index of shares. One in points of anything else has no return, no dividends and no market around it. */
  shares: boolean
  basis: Dividends | null
  /** Its lines, the one people quote first. */
  lines: readonly MarketLine[]
  value: InstrumentIdentity['value']
  change: InstrumentIdentity['change']
  chapter: { view: StudyView; context?: string; /** Where the value leads: what it is of. */ over?: string; /** The money its readings are counted in, where the reader chooses it: "In euros". */ counted?: string } | null
  /** How many days, or months, stood at each level, by how far back. */
  levels: { value: number; date: InstrumentDate; unit: InstrumentUnit; rows: readonly DensityRow[]; bins: readonly { key: string; label: string; below: number | null; bins: readonly HistogramBin[] }[] } | null
  sources: IndicatorSources
}

/** "Dividends": which line of an index the page is about, for one that has both. */
export function dividendsChoice(lines: readonly MarketLine[]): ViewChoice | null {
  const options = lines.flatMap(({ key, basis }) => (basis ? [{ value: key, label: basis === 'with dividends' ? 'With dividends' : 'Without dividends' }] : []))
  return options.length > 1 ? { param: 'figure', label: 'Dividends', options } : null
}

export type WorldRow = { key: string; id: string; name: string; href: string; /** By period. Null where it is not that old. */ changes: Readonly<Record<string, number | null>>; /** Its last day, where that is not the table's. */ date?: InstrumentDate; /** What its line is, where the name alone does not say it: "DAX, with dividends". */ says?: string; /** Why it has no change at all. */ why?: string }
/** Every index of shares, those that count dividends apart from those that do not: a row is only beside its own sort. */
export type WorldMarkets = { date: InstrumentDate; periods: readonly string[]; groups: readonly { basis: Dividends; rows: readonly WorldRow[] }[]; sources: IndicatorSources }

export type MarketRelated = { /** Those that move most with it, for or against. */ connections: readonly Connection[]; /** How many were compared. */ held: number; /** Its own last 12 months. */ line: Connection['mini'] | null; /** What its own change counts: "without dividends", "in euros". */ counted: string; sources: IndicatorSources }

/** A coin's return by the year bought and the year sold. No grid for one without a whole year before this one. */
export type CoinYears = { grid: EntryExitData | null; money: string; missing: 'no_rate' | null; sources: IndicatorSources }

/** The usual daily move of an asset over 3 months, now and five years before. */
export type DailyMove = { key: string; name: string; now: number; before: number | null; date: InstrumentDate; sources: IndicatorSources }
export type DailyMoves = { rows: readonly DailyMove[]; sources: IndicatorSources }

/** What every block of these pages is given beside its own answer. */
export type BlockAt = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first: Promise<Answer<unknown>>
}
export type StudyAnswer = Promise<Answer<MarketStudy>>
