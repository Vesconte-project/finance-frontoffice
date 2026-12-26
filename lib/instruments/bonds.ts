import type { CurveLine, CurveSnapshot, CurveTerm } from './charts-time'
import type { DotRow, HistogramBin } from './charts-rows'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentSeries, InstrumentUnit, RankedRow, SeriesRange } from './view'

/**
 * What the pages of government and corporate bonds are drawn from: the proposal the backend
 * work starts from. A yield is in percent, a change of one in percentage points. Every
 * difference, average, count and place in a range arrives; no component works one out.
 */

/** Heat of one measure over dates and maturities: `CurveField`. */
export type CurveFieldMeasure = { key: string; label: string; unit: InstrumentUnit; /** Around zero. */ signed: boolean; /** One row per term, one value per date; null for a day without one. */ rows: readonly (readonly (number | null)[])[] }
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
/** What a length of time pays today and how that moved. */
export type TermPay = {
  key: string
  label: string
  name: string
  /** What $1,000 earns in a year at today's yield, US$. */
  earns: number
  /** Changes of the yield, in points. */
  week: number
  month: number
}
export type YieldsOverview = {
  /** The first chapter, by maturity: the yield, and what it is studied by. */
  studies: ByChoice<StudyView>
  /** Nearest first. */
  pay: readonly TermPay[]
  places: ByChoice<readonly YieldPlace[]>
  groups: readonly { key: string; label: string }[]
  homes: readonly string[]
  /** Yield above another government's, by that government and by maturity. */
  extra: ByChoice<ByChoice<BondLine>>
  months: readonly YieldMonth[]
  /** Other governments' bonds, by maturity. */
  connections: ByChoice<readonly Connection[]>
  /** The yield's own last 12 months, by maturity, behind theirs. */
  lastYear: ByChoice<Connection['mini']>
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
  /** The curve on each of those dates, and the last close. */
  curves: readonly CurveSnapshot[]
  /** The date it opens on. */
  opens: InstrumentDate
  measures: readonly CurveFieldMeasure[]
}
/** What a bond's owner can take, by maturity. `value` is null for one repaid within the time held. */
export type BondRisk = { term: string; name: string; value: number }
/** The rates that a curve implies on one day. `why` says why some of the years, or all, have none. */
export type ImpliedDay = CurveLine & { why?: string }
/** The one-year rate that a curve implies for each stretch of years, to year 10: today, and on the days the curve is compared with. */
export type ImpliedRates = { terms: readonly CurveTerm[]; now: ImpliedDay; past: readonly ImpliedDay[] }
export type TermRow = {
  key: string
  name: string
  yield: number | null
  /** Points. Null where one of the two days has no figure. */
  day: number | null
  month: number | null
  year: number | null
  /** The ends of ten years and the place between them, 0 to 1. */
  range?: { low: number; high: number; position: number }
}
export type YieldsCurve = {
  kinds: readonly CurveKind[]
  field: CurveFieldData
  /** Rise in yields, in points, that takes a whole income away, by years held. */
  cushion: ByChoice<readonly BondRisk[]>
  /** Change of price in percent if yields rise by so many points. */
  fall: ByChoice<readonly BondRisk[]>
  implied: ImpliedRates
  terms: readonly TermRow[]
}

/* ---------- Government bonds: Stocks ---------- */

export type EarningsView = { earnings: InstrumentSeries; ranges: readonly SeriesRange[]; /** Profit less the 10-year yield, points, in the last month both have. */ gap: number; gapDate: InstrumentDate; /** The 10-year yield of that month. */ against: number; gapPlace: string }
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
  jumps: ByChoice<ByChoice<{ days: number; /** The first year they were looked for in. */ since: number; size: number; rows: readonly DotRow[] }>>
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
  /** The first chapter, by grade: the spread over government bonds, and what it is studied by. */
  studies: ByChoice<StudyView>
  /** What a new bond pays, in two parts that add up, by date. */
  earned: readonly { key: string; label: string; date: InstrumentDate; parts: readonly { grade: string; government: number; spread: number; total: number }[] }[]
  /** Months at each spread, by grade and first year. */
  history: ByChoice<ByChoice<{ bins: readonly HistogramBin[]; months: number; /** Share of the months below today's, percent. */ lower: number }>>
  /** Other markets for corporate bonds, by grade. */
  connections: ByChoice<readonly Connection[]>
  /** The spread's own last 12 months, by grade, behind theirs. */
  lastYear: ByChoice<Connection['mini']>
}

export type DueYear = {
  key: string
  label: string
  /** US$ due, by grade. */
  amounts: ByChoice<number>
  total: number
  /** The same year's total as it stood a year ago; null for one not listed then. */
  before: number | null
  /** The largest of the companies we cover, in order. */
  companies: readonly RankedRow[]
  /** All the companies we cover: how many owe something that year, how much, and that in percent of the total. */
  covered: { companies: number; amount: number; share: number }
}
export type AddedInterest = { key: string; name: string; href?: string; sector: string; grade: string; due: number; coupon: number; /** What a new bond of the company pays today. */ asked: number; /** Extra interest a year, percent of operating profit. */ share: number }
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
  /** By period: share price in percent, spread in points, and how much of that is not its quality group's own move. */
  moves: ByChoice<{ price: number; spread: number; own: number; /** Both moved at least the period's `least`. */ counts: boolean; /** It counts, and shares and `own` say opposite things about the company. */ apart: boolean }>
  spread: number
  rating: string
  /** Years of operating profit owed, and times it covers the interest, by year, oldest first. */
  carry: readonly { date: InstrumentDate; owed: number; covers: number }[]
}
export type CreditCompanies = {
  sectors: readonly { key: string; label: string }[]
  issuers: readonly IssuerPoint[]
  /** What the spread of each quality group did, points, by grade and period. */
  groups: ByChoice<ByChoice<number>>
  /** The smallest move that says something, by period: of the share price in percent, and of `own` in points. */
  least: ByChoice<{ price: number; own: number }>
  /** The companies that pay most and least, by grade and sector, highest first; all of them when there are few. */
  paying: ByChoice<ByChoice<{ rows: readonly RankedRow[]; /** How many of `rows` are the lowest; none when all are there. */ lowest: number; of: number; middle: number }>>
  /** Middle of all of them. */
  middle: { owed: number; covers: number }
  qualities: readonly string[]
  funds: readonly BondFund[]
}
