import type { ViewChoice } from '../view-params'
import type { Answer } from './answer'
import type { DensityRow } from './charts-market'
import type { HistogramBin } from './charts-rows'
import type { CurveLine, CurveTerm, EntryExitData, FallsData } from './charts-time'
import { listed } from './format'
import { earlyWords, type IndicatorSources } from './indicator'
import type { Link, MarketLinks } from './links'
import { ACROSS_RATES_ALONE } from './rate-sources'
import type { ReturnParts } from './return-parts'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentIdentity, InstrumentUnit } from './view'

/** What the pages of indexes, coins, commodities and company credit are drawn from, once `market-reader.ts` has read the backend's answers. */

export type MarketKind = 'index' | 'crypto' | 'commodity' | 'credit'
/** Whether an index of shares counts the dividends of its companies. Its level is points either way. */
export type Dividends = 'with dividends' | 'without dividends'
/** The same by the backend's words. */
export const DIVIDENDS: Readonly<Record<string, Dividends>> = { with_dividends: 'with dividends', without_dividends: 'without dividends' }
/** What the price of a commodity is of. Nobody who holds a contract earns its change, so neither is ever a return. */
export type PriceOf = 'front contract' | 'average of the month'
/**
 * What the average of a month is made of. `front`: of the contract that delivers next, which is another one each month; if not, of the price that its publisher
 * gives for the goods, which is what the title says and no more. `ours`: worked out from the price of each day, and not published as an average.
 */
export type MonthOf = { front: boolean; ours: boolean }
export type MarketLine = { key: string; basis: Dividends | PriceOf | null; /** What its publisher calls it, where that is sent. */ title: string | null; /** Only of a line by month, where the backend says it. */ month?: MonthOf }
/** Whether it is the price of the next contract of a commodity. */
export const isFront = ({ basis }: MarketLine): boolean => basis === 'front contract'
/** A month worked out from the price of each day is sent under the title of that price. */
export const monthTitle = (title: string, month?: MonthOf) => (month?.ours ? `${title.replace(/, daily close$/, '')}, average of the month’s daily closes` : title)
/** What a price by month is, beside its unit; and, of one that is of no contract, the goods it is of: another grade or place than the contract's, which its title names. A title that is the name of the page says nothing more. */
export function monthSays(name: string, title: string, month?: MonthOf): { says: string; about?: string } {
  const goods = title.replace(/, average of the month(’s daily closes)?$/, '')
  return {
    says: `${month?.front ? 'front contract, ' : ''}average of the month${month?.ours ? '’s daily closes' : ''}`,
    ...(month && !month.front && goods.toLowerCase() !== name.toLowerCase() ? { about: goods } : {}),
  }
}
/** The periods a change is shown over, by the backend's name of each. */
export const SPAN: Readonly<Record<string, string>> = { '1W': '1 week', '1M': '1 month', '6M': '6 months', '1Y': '1 year', '5Y': '5 years', '10Y': '10 years' }
/** Why the price of a commodity has no change since the day before, or over a week or a month: which contract it was of is not known, or that contract had no price then. */
export type NoChange = 'contract_unknown' | 'no_price_before'
/** Each reason in full, and in the place of the figure. */
const NO_CHANGE: Readonly<Record<NoChange, { why: string; short: string }>> = {
  contract_unknown: { why: 'the front contract is unknown', short: 'Contract not known' },
  no_price_before: { why: 'this contract had no price then', short: 'No price that day' },
}
export const noChangeShort = (why: NoChange) => NO_CHANGE[why].short
/** "No change since the day before or over 1 week: the front contract is unknown". */
export const noChangeWords = (over: readonly string[], why: NoChange) => `No change ${listed(over, 'or')}: ${NO_CHANGE[why].why}`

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
  basis: Dividends | PriceOf | null
  /** What a commodity's price is of, as its publisher names it: the grade, the exchange. */
  title: string | null
  /** Its lines, the one people quote first. */
  lines: readonly MarketLine[]
  /** What the month on the page is the average of. Absent for a price by day, and where the backend does not say it. */
  month?: MonthOf
  value: InstrumentIdentity['value']
  /** Its source marks that value as an early estimate. Without it nothing says that it is final. */
  early?: true
  change: InstrumentIdentity['change']
  noChange: NoChange | null
  /** The periods, by key, that start on the price of another contract than the one now in front. One of which it is not known is not here. */
  across: readonly string[]
  /** Why a period, by key, has no change. One without a change and without a reason starts or ends on a price of zero or less. */
  noChanges: Readonly<Record<string, NoChange>>
  /** Up to a month a change is of the contract now in front, on its own prices. From an older backend every one is of the line. */
  ofOne: boolean
  chapter: { view: StudyView; context?: string; /** The goods it is of, where they are not the contract's. */ about?: string; /** Where the value leads: what it is of. */ over?: string; /** The money its readings are counted in, where the reader chooses it: "In euros". */ counted?: string } | null
  /** How many days, or months, stood at each level, by how far back. */
  levels: { value: number; date: InstrumentDate; early?: true; unit: InstrumentUnit; rows: readonly DensityRow[]; bins: readonly { key: string; label: string; below: number | null; bins: readonly HistogramBin[] }[] } | null
  /** Only of a commodity by month: null where the backend does not have it, and failed where it is not what the contract says. */
  byMonth: Answer<ByMonth | null>
  /** Only of an index: where its return came from. Null where the backend does not say it. */
  parts: Answer<ReturnParts | null>
  sources: IndicatorSources
}

/** The deepest falls of a line of months, and the month it begins: a fall from that month is from no record high. */
export type Falls = FallsData & { since: InstrumentDate }
/** What a commodity's price by month did, before and after inflation. `falls` is null for a price that was zero or less: no percent is made from it. */
export type ByMonth = {
  title: string
  month?: MonthOf
  /** The money of the price: "in US dollars". */
  counted: string
  to: InstrumentDate
  /** The price of `to` is an early estimate. */
  early?: true
  falls: Falls | null
  /** Null where no price index of its money is known. `to`: the last month both have. `without`: how many months in between have no index. */
  real: {
    index: string; to: InstrumentDate | null; without: number; changes: readonly PeriodChange[]; falls: Falls | null
    /** The first months of another way of counting the index. */
    breaks?: readonly InstrumentDate[]
    /** The price of each month in the money of the last one, and the price as traded in the same months. Null from a backend that does not send it. */
    line: { view: Omit<StudyView, 'measures'>; context: string; about?: string } | null
  } | null
  sources: IndicatorSources
}
/** Said under what shows the price of the month `at`, where that is an early estimate. */
export const earlyNote = ({ early, to }: Pick<ByMonth, 'early' | 'to'>, at: InstrumentDate | null): string | null => (early && at === to ? earlyWords('The price', to) : null)

export type PeriodChange = { key: string; /** Null from or to a price of zero or less, or for the reason in `missing`. */ value: number | null; missing?: string; /** "since Apr 12, 2001", where it does not start when the period does. */ late?: string; /** Its two ends have exchange rates of different sources. */ acrossRates?: true }
/** The change of a commodity's price over each period, of the line on the page. */
export type Periods = Pick<MarketStudy, 'title' | 'noChange' | 'across' | 'noChanges' | 'ofOne'> & {
  front: boolean
  /** It has a price by month too, and what that is the average of, where it is known. */
  monthly: boolean
  month?: MonthOf
  /** Null when the reader's money has no rate. */
  traded: { to: InstrumentDate; /** The price of `to` is an early estimate. */ early?: true; changes: readonly PeriodChange[] } | null
}
export function periodsOf({ title, noChange, across, noChanges, ofOne, basis, chapter, value, early, lines }: MarketStudy, grade?: string): Periods {
  const monthly = monthlyOf(lines, grade), month = lines.find(({ key }) => key === monthly)?.month
  return {
    title, noChange, across, noChanges, ofOne, front: basis === 'front contract', monthly: monthly !== null, ...(month ? { month } : {}),
    // A line of one month has a value, and no period yet.
    traded: value ? { to: value.date, ...(early ? { early } : {}), changes: (chapter?.view.ranges ?? []).map(({ key, late, acrossRates, changes: [change] }) => ({ key, value: change?.value ?? null, ...(late ? { late } : {}), ...(acrossRates ? { acrossRates } : {}) })) } : null,
  }
}
/** Said once under the bars of the periods. It names none of them: a longer note takes a row more than the place of a price that comes late. */
export const acrossPeriods = (changes: readonly PeriodChange[]): string | null => (changes.some(({ key, value, acrossRates }) => value !== null && acrossRates && Object.hasOwn(SPAN, key)) ? ACROSS_RATES_ALONE : null)
/** The line by month of the grade that is read, or nothing: "monthly_brent" for "front_brent". */
export const monthlyOf = (lines: readonly MarketLine[], line = lines[0]?.key ?? ''): string | null => lines.find(({ key, basis }) => basis === 'average of the month' && gradeOf(key) === gradeOf(line))?.key ?? null

/** "Dividends": which line of an index the page is about, for one that has both. */
export function dividendsChoice(lines: readonly MarketLine[]): ViewChoice | null {
  const options = lines.flatMap(({ key, basis }) => (basis === 'with dividends' || basis === 'without dividends' ? [{ value: key, label: basis === 'with dividends' ? 'With dividends' : 'Without dividends' }] : []))
  return options.length > 1 ? { param: 'figure', label: 'Dividends', options } : null
}

/** What a change says whose two prices are of two contracts. */
export const BETWEEN = 'between two contracts'
/** Beside a change that is of one contract, where the line may have a step that it leaves out. */
export const JOINED = 'The line joins one contract to the next.'

/** The grade of a line: `brent` of `monthly_brent`, nothing of the first. */
export const gradeOf = (line: string): string => line.split('_').slice(1).join('_')
/** "Brent crude oil" of "Brent crude oil (NYMEX), front futures contract, daily close": a title without its exchange and its way of counting. */
const named = (title: string) => title.replace(/, (front futures contract, (daily close|average of the month(’s daily closes)?)|average of the month)$/, '').replace(/ \([^()]*\)$/, '')
/** The words of a line's own key, for one sent without a title. */
const spelled = (grade: string) => (grade ? `${grade.charAt(0).toUpperCase()}${grade.slice(1).replace(/_/g, ' ')}` : 'Main grade')

/** "Price": which grade of a commodity the page is about, and whether by its front contract or by month. */
export function pricesChoice(lines: readonly MarketLine[]): ViewChoice | null {
  const several = lines.some(({ key }) => gradeOf(key))
  const options = lines.map(({ key, basis, title }) => {
    const monthly = basis === 'average of the month'
    return { value: key, label: several ? `${title === null ? spelled(gradeOf(key)) : named(title)}${monthly ? ', monthly average' : ''}` : monthly ? 'Monthly average' : 'Front contract' }
  })
  return options.length > 1 ? { param: 'grade', label: 'Price', options } : null
}

/** What is paid on one day for a commodity handed over in each month ahead, beside the same a year before. */
export type Deliveries = {
  /** `not_yet`: its contracts are followed, and the first day they were read is ahead. `no_source`: it has none. */
  missing: 'not_yet' | 'no_source' | 'no_rate' | null
  terms: readonly CurveTerm[]
  /** The latest day, then a year before it where that is known. */
  lines: readonly CurveLine[]
  /** How many of the months had no price that day. */
  without: number
  unit: InstrumentUnit
  /** "in US cents a bushel". */
  counted: string
  sources: IndicatorSources
}

/** The change of a commodity's price in each quarter, beside what shares and bonds returned in the same one. */
export type QuartersBeside = {
  /** Which price it is, as its publisher calls it. */
  title: string
  /** What marks a quarter: "US inflation above 4%". Null where no inflation is known. */
  high: string | null
  beside: readonly {
    key: 'shares' | 'bonds'
    /** The fund that stands for them. */
    name: string
    /** `high` is null where inflation was not published: neither above nor below. */
    quarters: readonly { quarter: InstrumentDate; own: number; other: number; high: boolean | null; /** Its price comes from a month that its source marks as an early estimate. */ early?: true }[]
    /** How many quarters have no inflation. */
    unknown: number
  }[]
  sources: IndicatorSources
}
/** The currencies that moved with a commodity by month, each in US dollars: every one that was compared, the closest first. A link, never a cause. */
export type LinkedCurrencies = {
  title: string
  windows: readonly { key: '5Y' | '10Y'; to: InstrumentDate; /** The price of that month is an early estimate. */ early?: true; /** How many were measured to find them. */ compared: number; currencies: readonly { id: string; name: string; href: string; /** Null for one that did not move. */ link: Link | null }[] }[]
  sources: IndicatorSources
}
/** The month is of the front contract, which also moves because the contract is another: it is set beside nothing. */
export type NotBeside = { title: string; missing: 'front contract'; sources: IndicatorSources }
export type CommodityBeside = { quarters: QuartersBeside | NotBeside | null; currencies: LinkedCurrencies | NotBeside | null }

/** A fund with `share` percent of a coin in it, over the same years as the others beside it. */
export type CoinMix = {
  share: number
  /** Percent a year. */
  yearly: number
  /** The deepest fall, in percent: 0 for one that never fell. */
  worst: number
  /** The longest it stood under a high it had reached. `over` is false for one that still does. */
  below: { weeks: number; over: boolean } | null
  /** Part of its ups and downs that came from the coin, in percent. */
  swings: number | null
}
/** `year`: the first whole year. The first mix is the fund alone. */
export type CoinMixes = { fund: string; money: string; to: InstrumentDate; starts: readonly { year: number; from: InstrumentDate; mixes: readonly CoinMix[] }[] }
/** Why there is none. Only `few_years` is about the coin: the others are figures that we lack. */
export type NoMixes = 'few_years' | 'price_gap' | 'fund' | 'no_rate' | 'other'
export type CoinPortfolio = { money: string; sources: IndicatorSources } & ({ mixes: CoinMixes; why: null } | { mixes: null; why: NoMixes })
/** What a coin moved with. */
export type CoinBeside = { links: MarketLinks; portfolio: CoinPortfolio }

export type WorldRow = { key: string; id: string; name: string; href: string; /** By period. Null where it is not that old. */ changes: Readonly<Record<string, number | null>>; /** By period, "since Apr 12, 2001", where a change does not start when the period does. */ late?: Readonly<Record<string, string>>; /** The periods whose change has exchange rates of two sources (`rate-sources.ts`). */ acrossRates?: readonly string[]; /** Its last day, where that is not the table's. */ date?: InstrumentDate; /** What its line is, where the name alone does not say it: "DAX, with dividends". */ says?: string; /** Why it has no change at all. */ why?: string }
/** Every index of shares, those that count dividends apart from those that do not: a row is only beside its own sort. */
export type WorldMarkets = { date: InstrumentDate; periods: readonly string[]; groups: readonly { basis: Dividends; rows: readonly WorldRow[] }[]; sources: IndicatorSources }

export type MarketRelated = { /** Those that move most with it, for or against. */ connections: readonly Connection[]; /** How many were compared. */ held: number; /** Its own last 12 months. */ line: Connection['mini'] | null; /** What its own change counts: "without dividends", "in euros". */ counted: string; /** Its name within a sentence: "crude oil". */ said?: string; /** Which they are, and what the wheel leaves out. */ note?: string; sources: IndicatorSources }

/** A coin's return by the year bought and the year sold. No grid for one without a whole year before this one. */
export type CoinYears = { grid: EntryExitData | null; money: string; missing: 'no_rate' | null; sources: IndicatorSources }

/** The usual daily move of an asset over 3 months, now and five years before. */
export type DailyMove = { key: string; name: string; now: number; before: number | null }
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

/** Whether an index is in points, by its level: null from an answer that did not come. */
export const levelSays = (came: Answer<{ shares: boolean }>): boolean | null => (came.state === 'ready' ? !came.data.shares : null)

/** Which prices a commodity has, as its first answer said. */
export type CommodityLines = {
  /** It has the average of each month, or may have it. */
  byMonth: boolean
  /** The line by month of a grade, or null without one. Undefined while the lines are not known. */
  monthOf: (grade?: string) => MarketLine | null | undefined
}
