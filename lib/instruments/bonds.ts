import type { CurveLine, CurveSnapshot, CurveTerm } from './charts-time'
import type { DotRow, HistogramBin } from './charts-rows'
import type { Connection, InstrumentDate, InstrumentFact, InstrumentSeries, InstrumentUnit, RankedRow, SeriesRange } from './view'

/**
 * What the pages of government and corporate bonds are drawn from: the proposal the backend
 * work starts from. A yield is in percent, a change of one in percentage points. Every
 * difference, average, count and place in a range arrives; no component works one out.
 */

/** Heat of one measure over dates and maturities: `CurveField`. */
export type CurveFieldMeasure = { key: string; label: string; unit: InstrumentUnit; /** Around zero. */ signed: boolean; /** One row per term, one value per date. */ rows: readonly (readonly number[])[] }
/** A line with its ranges, for one choice the reader can make. */
export type BondLine = { key: string; label: string; series: InstrumentSeries; ranges: readonly SeriesRange[] }
/** One of a set of choices, by its key. */
export type ByChoice<T> = Readonly<Record<string, T>>

/* ---------- Government bonds: Overview ---------- */

/** Something dated that can move a yield: figures published, a decision on rates, new bonds sold. */
export type YieldEventKind = 'release' | 'decision' | 'auction'
export type YieldEvent = { key: string; date: InstrumentDate; kind: YieldEventKind; name: string; href?: string }
export type YieldMonth = {
  key: string
  /** "Dec 2026". */
  label: string
  days: readonly InstrumentDate[]
  /** The day's change in points by maturity, one for each of `days`. */
  changes: ByChoice<readonly number[]>
  /** The month's own change in points by maturity. */
  total: ByChoice<number>
  events: readonly YieldEvent[]
}
export type YieldPlace = {
  key: string
  name: string
  href?: string
  group: string
  yield: number
  /** The yield left once the currency is fixed for an investor at home in another one, by currency. */
  kept: ByChoice<number>
}
export type YieldsOverview = {
  facts: readonly InstrumentFact[]
  /** The maturities offered, by key: "10y". */
  maturities: readonly BondLine[]
  /** Drawn behind them: the central bank's rate, in steps. */
  policy: InstrumentSeries
  inflation: InstrumentSeries
  /** Long minus short. */
  slopes: readonly BondLine[]
  places: ByChoice<readonly YieldPlace[]>
  groups: readonly { key: string; label: string }[]
  homes: readonly string[]
  /** Yield above another government's, by that government and by maturity. */
  extra: ByChoice<ByChoice<BondLine>>
  months: readonly YieldMonth[]
  connections: readonly Connection[]
}

/* ---------- Government bonds: Curve ---------- */

export type CurveKind = {
  key: string
  label: string
  terms: readonly CurveTerm[]
  /** Month ends, oldest first; the last one is the last close. */
  history: readonly CurveSnapshot[]
  /** Past dates offered beside it. */
  past: readonly CurveLine[]
}
export type CurveFieldData = {
  /** Longest first, as the rows are drawn. */
  terms: readonly CurveTerm[]
  dates: readonly InstrumentDate[]
  measures: readonly CurveFieldMeasure[]
}
/** What a bond's owner can take, by maturity. `value` is null for one repaid within the time held. */
export type BondRisk = { term: string; name: string; value: number }
export type TermRow = {
  key: string
  name: string
  yield: number
  /** Points. */
  day: number
  month: number
  year: number
  low: number
  high: number
  /** Place between them, 0 to 1. */
  position: number
}
export type YieldsCurve = {
  kinds: readonly CurveKind[]
  field: CurveFieldData
  /** Rise in yields, in points, that takes a whole income away, by years held. */
  cushion: ByChoice<readonly BondRisk[]>
  /** Change of price in percent if yields rise by so many points. */
  fall: ByChoice<readonly BondRisk[]>
  forwards: { terms: readonly CurveTerm[]; now: CurveLine; past: readonly CurveLine[]; today: number }
  terms: readonly TermRow[]
}

/* ---------- Government bonds: Stocks ---------- */

export type EarningsView = { earnings: InstrumentSeries; ranges: readonly SeriesRange[]; gap: number; gapPlace: string }
export type PayingCompany = { key: string; name: string; href?: string; /** Market value, US$. */ size: number; sector: string; values: ByChoice<number> }
/** A fund that holds bonds of a market. */
export type BondFund = {
  key: string
  name: string
  href?: string
  /** Shortest and longest bond it buys, in years. */
  from: number
  to: number
  /** Which part of the market it holds, for the filter. */
  band: string
  yield: number
  cost: number
  /** Share of the fund in this market, percent. */
  share?: number
  /** Average years to repayment. */
  average?: number
  /** Shares by quality, percent, in the order of the page's `qualities`. */
  mix?: readonly number[]
}
export type YieldsStocks = {
  sectors: readonly { key: string; label: string }[]
  /** By sector, then "past" or "expected" earnings. */
  earnings: ByChoice<ByChoice<EarningsView>>
  nominal: InstrumentSeries
  real: InstrumentSeries
  /** The link between a day's share and bond returns, −1 to 1, by window and maturity. */
  link: ByChoice<ByChoice<BondLine>>
  highInflation: readonly { from: InstrumentDate; to: InstrumentDate; label: string }[]
  /** By direction of the yield, then by yield. */
  jumps: ByChoice<ByChoice<{ days: number; size: number; rows: readonly DotRow[] }>>
  paying: {
    /** By measure: "dividend", "cash". */
    /** By measure and maturity: the bar at the yield says how many of it pay more. */
    bins: ByChoice<ByChoice<readonly HistogramBin[]>>
    /** Companies that pay none of it, by measure; they are in no bar. */
    none: ByChoice<number>
    /** Today's yields by maturity, for the line. */
    yields: ByChoice<number>
    /** How many pay more than the government, by measure and maturity. */
    above: ByChoice<ByChoice<number>>
    counted: number
    companies: readonly PayingCompany[]
  }
  funds: readonly BondFund[]
}

/* ---------- Corporate bonds ---------- */

export type Grade = { key: string; label: string; short: string }
export type CreditOverview = {
  facts: readonly InstrumentFact[]
  /** Spread over government bonds by grade, with the middle of its whole history. */
  spreads: ByChoice<BondLine & { middle: number; /** The same ranges, from the first date the shares have. */ besideShares: readonly SeriesRange[] }>
  shares: InstrumentSeries
  sharesRanges: readonly SeriesRange[]
  recessions: readonly { from: InstrumentDate; to: InstrumentDate; label: string }[]
  /** What a new bond pays, in two parts that add up, by date. */
  earned: readonly { key: string; label: string; date: InstrumentDate; parts: readonly { grade: string; government: number; spread: number; total: number }[] }[]
  /** Months at each spread, by grade and first year. */
  history: ByChoice<ByChoice<{ bins: readonly HistogramBin[]; months: number; /** Share of the months below today's, percent. */ lower: number }>>
  mood: { total: InstrumentSeries; explained: InstrumentSeries; ranges: readonly SeriesRange[] }
  strain: { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }
  connections: readonly Connection[]
}

export type DueYear = {
  key: string
  label: string
  /** US$ due, by grade. */
  amounts: ByChoice<number>
  total: number
  /** The same year's total as it stood a year ago; null for one not listed then. */
  before: number | null
  /** The companies behind it, largest first, and what the others owe together. */
  companies: readonly RankedRow[]
  count: number
}
export type AddedInterest = { key: string; name: string; href?: string; sector: string; grade: string; due: number; coupon: number; /** Extra interest a year, percent of operating profit. */ share: number }
export type CreditRefinancing = {
  sectors: readonly { key: string; label: string }[]
  /** By sector, then "bonds" or "loans" (bonds and loans). */
  due: ByChoice<ByChoice<readonly DueYear[]>>
  /** Average coupon falling due and what a new bond pays, by grade and sector. */
  renewing: ByChoice<ByChoice<readonly { year: string; coupon: number; now: number; difference: number }[]>>
  /** By years ahead. */
  added: ByChoice<readonly AddedInterest[]>
  yields: ByChoice<number>
  issuance: readonly { month: InstrumentDate; grades: readonly [investment: number, high: number]; uses: readonly [renewing: number, other: number]; usual: number; partial?: boolean }[]
  banks: ByChoice<readonly { quarter: string; label: string; net: number }[]>
}

export type IssuerPoint = {
  key: string
  name: string
  code: string
  href?: string
  sector: string
  grade: string
  /** US$ of bonds, and the size of its dot, 0 to 1. */
  debt: number
  size: number
  /** By period: share price in percent, spread in points. */
  moves: ByChoice<{ price: number; spread: number; /** The two say opposite things about the company. */ apart: boolean }>
  spread: number
  rating: string
  /** Years of operating profit owed, and times it covers the interest, by year, oldest first. */
  carry: readonly { date: InstrumentDate; owed: number; covers: number }[]
}
export type CreditCompanies = {
  sectors: readonly { key: string; label: string }[]
  issuers: readonly IssuerPoint[]
  /** Middle of all of them. */
  middle: { owed: number; covers: number }
  owners: readonly { key: string; name: string; href?: string; rows: readonly RankedRow[] }[]
  qualities: readonly string[]
  funds: readonly BondFund[]
}
