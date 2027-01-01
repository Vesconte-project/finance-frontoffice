import type { ViewChoice } from '../view-params'
import type { Answer } from './answer'
import type { BondRisk, ByChoice, CurveFieldMeasure, ImpliedRates, TermPay, TermRow, YieldMonth } from './bonds'
import type { CurveLine, CurveSnapshot, CurveTerm, HeatColumn, HeatRow, OverlayLine } from './charts-time'
import type { IndicatorSources } from './indicator'
import type { Dividends } from './markets'
import type { StudyView } from './study'
import type { InstrumentChange, InstrumentDate, InstrumentIdentity, InstrumentSeries, SeriesGap, SeriesRange } from './view'

/** What the pages of government bonds and of central banks are drawn from, once `rates-reader.ts` has read the backend's answers. */

/** The maturities an overview can be read by. Every other one is on the curve. */
export const MATURITY: ViewChoice = {
  param: 'maturity', label: 'Maturity', defaultValue: '10y',
  options: ['2y', '5y', '10y', '30y'].map((value) => ({ value, label: `${Number.parseInt(value)}-year` })),
}
/** "10-year" of `10y`. */
export const maturityName = (line: string) => MATURITY.options.find(({ value }) => value === line)?.label ?? line

/** The same for a curve that has not all of them. */
export const maturityOf = (lines?: readonly string[]): ViewChoice => (lines ? { ...MATURITY, options: MATURITY.options.filter(({ value }) => lines.includes(value)) } : MATURITY)

type Study = {
  name: string
  /** What its figures are, under its name. */
  line: string
  value: NonNullable<InstrumentIdentity['value']>
  change: InstrumentChange | null
  view: StudyView
  sources: IndicatorSources
}

export type YieldStudy = Study & {
  /** Its yields count interest twice a year. */
  twice: boolean
  /** The maturities its curve has. */
  lines: readonly string[]
  /** The dates its curve is compared on: the last day, the one before it, and the start of each range. */
  days: { last: InstrumentDate; before: InstrumentDate | null; ranges: Readonly<Record<string, InstrumentDate>> }
  /** This yield less another area's, over the years. */
  gap: { series: InstrumentSeries; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[]; /** Whose bonds the other yield is of. */ against: string; /** The same in a sentence, and how the two are counted. */ note: string } | null
  /** Newest last. Only months with a figure for every working day. */
  months: readonly YieldMonth[]
}

export type TermInterest = { key: string; label: string; name: string; value: number | null }
/** The curve today and on the days it is compared with. */
export type InterestByTerm = { currency: string; items: readonly TermInterest[] }
export type LateTerms = Readonly<Record<'day' | 'week' | 'month' | 'year', string | null>>
export type CurveNow = {
  kinds: readonly { key: 'nominal' | 'real'; label: string; terms: readonly CurveTerm[]; now: CurveLine; past: readonly CurveLine[] }[]
  pay: readonly (Omit<TermPay, 'earns' | 'week' | 'month'> & { week: number | null; month: number | null })[]
  /** What 1,000 of a money is paid in a year. Null where the backend has none of it. */
  interest: Answer<InterestByTerm | null>
  /** Null where the backend has none of them. */
  implied: Answer<ImpliedRates | null>
  rows: readonly TermRow[]
  /** "since Apr 12, 2001", for each of those changes that does not start when its period does. */
  late: LateTerms
  /** The rise in yields that takes the interest of so many years, and the price after a rise. Null where the source's yields do not allow the arithmetic. */
  cushion: ByChoice<readonly BondRisk[]> | null
  fall: ByChoice<readonly BondRisk[]> | null
  sources: IndicatorSources
}

/** Every month since the first: the curve of its last day. */
export type CurveHistory = {
  terms: readonly CurveTerm[]
  months: readonly InstrumentDate[]
  /** By term, a value for each month. */
  values: ByChoice<readonly (number | null)[]>
  /** The field's own dates, a quarter apart, and what it can shade. */
  field: { terms: readonly CurveTerm[]; dates: readonly InstrumentDate[]; measures: readonly CurveFieldMeasure[] }
}

export type Turn = 'cuts' | 'rises'
export type WorldShares = { name: string; currency: string; basis: Dividends | null; lines: Readonly<Record<Turn, readonly OverlayLine[]>> }
export type BankStudy = Study & {
  /** The rate's own name: "Policy rate". */
  label: string
  /** The same beside another bank's: "Qa Reserve policy rate". */
  full: string
  /** Since when it is the bank's main one, where that was not always so, as a sentence. */
  main: string | null
  /** Whose bonds its 10-year yield is of, and how that yield counts a year. Null for a bank without one. */
  bonds: { of: string; counted: string | null } | null
  /** What the rate is, where its name alone would mislead. */
  note: string | null
  /** The same for each round of `cycles`, by its key, where it holds for that round. */
  roundNotes: ByChoice<string>
  /** Rounds of a point or more, by where they went; each counted from the day before its first move. */
  cycles: Readonly<Record<Turn, readonly OverlayLine[]>>
  /** How many there were on each side. `cycles` has the newest. */
  rounds: Readonly<Record<Turn, number>>
  /** What an index of world shares did over the months of each round, counted from the last close before its first move. A round older than the index has no line. */
  shares: Answer<WorldShares | null>
  newest: Turn | null
  /** The first day of its figures. */
  from: InstrumentDate | null
}

/** Every bank's moves, month by month. */
export type BankMoves = { months: readonly HeatColumn[]; banks: readonly HeatRow[]; sources: IndicatorSources }
export type BankRate = { key: string; name: string; href: string; rate: number; /** Points, over a year. Null where the source is late. */ year: number | null; /** "since Apr 12, 2001", where that is not a year. */ late: string | null; /** The day of the rate, where it is not of the last days. */ of: InstrumentDate | null }
export type BankRates = { rows: readonly BankRate[]; sources: IndicatorSources }

const LAST_OF = (dates: readonly string[]) => dates[dates.length - 1]
/** The months as the curves a slider moves through; the running month is the last close itself. */
export function snapshotsOf({ months, values }: Pick<CurveHistory, 'months' | 'values'>, now: CurveLine): CurveSnapshot[] {
  const keys = Object.keys(now.values), last = { date: now.date, values: now.values }
  const past = months.map((date, at): CurveSnapshot => ({ date, values: Object.fromEntries(keys.map((key) => [key, values[key]?.[at] ?? null])) }))
    .filter(({ date, values: held }) => date < now.date.slice(0, 7) && Object.values(held).some((value) => value !== null))
  return [...past, last]
}
/** The date the field opens on: the summer before the crisis of 2008, or the last. */
export const fieldOpens = (dates: readonly InstrumentDate[]) => (dates.includes('2007-06') ? '2007-06' : LAST_OF(dates))

/** What each tab of government bonds is drawn from. */
export type YieldTab = { id: string; name: string; page: string; /** The maturity of the address. */ line: string; /** The same, or null for the one the page opens on. */ own: string | null; /** The past day it is read on. */ known: string | null }
