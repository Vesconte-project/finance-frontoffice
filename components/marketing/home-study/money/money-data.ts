import { formatDayMonth, formatFullDay } from '@/lib/format-date'
import { EURO_AREA_PRICES, US_SHARES } from '../us-shares'

/* The arithmetic of the page, and nothing else: one share index in dollars, one exchange rate a week,
   euro-area prices by month. Every figure on the page comes out of these functions. */

export type CurrencyCode = 'EUR' | 'GBP' | 'JPY' | 'BRL'
export type Currency = { code: CurrencyCode; column: 2 | 3 | 4 | 5; plural: string; the: string }

export const CURRENCIES: readonly Currency[] = [
  { code: 'EUR', column: 2, plural: 'euros', the: 'the euro' },
  { code: 'GBP', column: 3, plural: 'pounds', the: 'the pound' },
  { code: 'JPY', column: 4, plural: 'yen', the: 'the yen' },
  { code: 'BRL', column: 5, plural: 'reais', the: 'the real' },
]
export const currencyOf = (code: CurrencyCode): Currency => CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0]

type Row = (typeof US_SHARES)[number]
const START = US_SHARES[0]
const LAST = US_SHARES[US_SHARES.length - 1]
export const YEARS: readonly number[] = [...new Set(US_SHARES.slice(1).map((row) => Number(row[0].slice(0, 4))))]
/** The last year, while it has not closed in these figures, and the day they reach. */
export const OPEN_YEAR = LAST[0].slice(5) >= '12-29' ? null : Number(LAST[0].slice(0, 4))
export const OPEN_TO = `to ${formatDayMonth(LAST[0]) ?? LAST[0]}`
export const CLOSED_YEARS: readonly number[] = YEARS.filter((year) => year !== OPEN_YEAR)
/** `2025`, `2026 to Oct 30`. */
export const yearName = (year: number) => (year === OPEN_YEAR ? `${year} ${OPEN_TO}` : String(year))

export type Choice = { currency: CurrencyCode; year: number }

/** The year the page opens on: the latest closed one in which the two returns stand at least three points apart. */
function openingYear(currency: CurrencyCode): number {
  const apart = (year: number) => { const { usd, own } = yearReading({ currency, year }); return Math.abs(usd - own) >= 0.03 }
  return CLOSED_YEARS.findLast(apart) ?? CLOSED_YEARS[CLOSED_YEARS.length - 1]
}

const HOME_CURRENCY: Readonly<Record<string, CurrencyCode>> = { GB: 'GBP', JP: 'JPY', BR: 'BRL' }
/** The choice an address carries; with none, the currency of the visitor's own region where it is one of ours. */
export function readChoice(currency: unknown, year: unknown, languages?: string | null): Choice {
  const region = languages?.split(',')[0]?.trim().split(/[-;]/)[1]?.toUpperCase() ?? ''
  const chosen = CURRENCIES.find(({ code }) => code === currency)?.code ?? HOME_CURRENCY[region] ?? 'EUR'
  return { currency: chosen, year: YEARS.find((known) => String(known) === year) ?? openingYear(chosen) }
}

/* ---- One year ---- */

export type Week = { date: string; at: number; usd: number; own: number }
export type YearReading = { year: number; from: string; to: string; weeks: Week[]; usd: number; own: number; dollar: number }

const YEAR_ROWS = new Map<number, Row[]>(YEARS.map((year) => {
  const first = US_SHARES.findIndex((row) => row[0].startsWith(`${year}-`))
  return [year, US_SHARES.slice(first - 1).filter((row, index) => index === 0 || row[0].startsWith(`${year}-`))]
}))

/** Both returns since the last close of the year before, week by week. `at` is the place in the year, 0 to 1. */
export function yearReading({ currency, year }: Choice): YearReading {
  const { column } = currencyOf(currency), rows = YEAR_ROWS.get(year)!, [base] = rows
  const start = Date.UTC(year - 1, 11, 31), length = Date.UTC(year, 11, 31) - start
  const weeks = rows.map((row): Week => ({
    date: row[0],
    at: Math.max(0, (Date.parse(`${row[0]}T00:00:00Z`) - start) / length),
    usd: row[1] / base[1] - 1,
    own: (row[1] * row[column]) / (base[1] * base[column]) - 1,
  }))
  const last = weeks[weeks.length - 1], end = rows[rows.length - 1]
  if (year !== OPEN_YEAR) last.at = 1
  return { year, from: base[0], to: end[0], weeks, usd: last.usd, own: last.own, dollar: end[column] / base[column] - 1 }
}

/* ---- The whole stretch ---- */

export type LongPoint = { date: string; at: number; own: number; kept: number | null }
export type LongReading = { from: string; to: string; points: LongPoint[]; own: number; kept: number | null; prices: number | null }

const SPAN = [Date.UTC(YEARS[0] - 1, 11, 31), Date.UTC(YEARS[YEARS.length - 1], 11, 31)] as const
/** Where Jan 1 of a year falls on the long line, 0 to 1. */
export const yearAt = (year: number) => (Date.UTC(year - 1, 11, 31) - SPAN[0]) / (SPAN[1] - SPAN[0])

/** 100 in the chosen currency at the first date; for euros, also in the prices of that date. */
export function longReading(currency: CurrencyCode): LongReading {
  const { column } = currencyOf(currency), base = START[1] * START[column]
  const before = EURO_AREA_PRICES[START[0].slice(0, 7)]
  const points = US_SHARES.map((row): LongPoint => {
    const own = (row[1] * row[column]) / base * 100
    return {
      date: row[0],
      at: (Date.parse(`${row[0]}T00:00:00Z`) - SPAN[0]) / (SPAN[1] - SPAN[0]),
      own,
      kept: currency === 'EUR' ? own / (EURO_AREA_PRICES[row[0].slice(0, 7)] / before) : null,
    }
  })
  const last = points[points.length - 1]
  return {
    from: START[0], to: LAST[0], points, own: last.own, kept: last.kept,
    prices: currency === 'EUR' ? EURO_AREA_PRICES[LAST[0].slice(0, 7)] / before - 1 : null,
  }
}

/* ---- One company ---- */

/* The Coca-Cola Company, total shareowner return, dividends reinvested: the performance graphs of its annual reports
   for 2020 and 2025 (Form 10-K, Item 5), each 100 at its first year end. The reports print whole dollars, so a year's
   return is good to about a point and is only ever said in whole percent, after "about". */
const COMPANY_REPORTS = [
  { first: 2015, values: [100, 100, 114, 122, 147, 150] },
  { first: 2020, values: [100, 111, 123, 118, 128, 148] },
] as const
export const COMPANY = { name: 'Coca-Cola', symbol: 'KO' } as const

/** The same two answers for one company, in the chosen year or, while that one is open, the last its reports cover. */
export function companyWords(choice: Choice) {
  const year = Math.min(choice.year, 2025), { first, values } = COMPANY_REPORTS[year > 2020 ? 1 : 0]
  const usd = values[year - first] / values[year - first - 1] - 1, own = (1 + usd) * (1 + yearReading({ ...choice, year }).dollar) - 1
  const [inUsd, inOwn] = [usd, own].map((value) => Math.round(value * 100))
  const about = (points: number) => `about ${Math.abs(points)}%`, turns = Math.sign(inUsd) !== Math.sign(inOwn)
  return {
    year,
    did: inUsd === 0 ? `ended ${year} about level` : `${inUsd < 0 ? 'lost' : 'gained'} ${about(inUsd)} in ${year}`,
    turn: inOwn === 0 || !turns ? '' : inOwn < 0 ? 'down ' : 'up ',
    own: inOwn === 0 ? 'about level' : about(inOwn),
  }
}

/* ---- Words ---- */

/** `18.6%`, without a sign: the words around it say which way. */
export const size = (value: number) => `${(Math.abs(value) * 100).toFixed(1)}%`
/** `−20.0%`: a minus where it lost, nothing where it gained. */
export const signed = (value: number) => (Math.round(value * 1000) < 0 ? `\u2212${size(value)}` : size(value))
const lost = (value: number) => Math.round(value * 1000) < 0

/** "US shares gained 18.6% in 2025. In euros, 4.8%." in the pieces the headline is set in. */
export function yearWords({ usd, own }: Pick<YearReading, 'usd' | 'own'>) {
  const turns = lost(usd) !== lost(own)
  return { verb: lost(usd) ? 'lost' : 'gained', usd: size(usd), turn: turns ? (lost(own) ? 'down ' : 'up ') : '', own: size(own) }
}

/** "The dollar fell 11.6% against the euro." */
export function dollarWords(dollar: number, currency: CurrencyCode): string {
  const { the } = currencyOf(currency)
  return Math.round(dollar * 1000) === 0 ? `The dollar ended level with ${the}.` : `The dollar ${lost(dollar) ? 'fell' : 'rose'} ${size(dollar)} against ${the}.`
}

export const fullDay = (date: string) => formatFullDay(date) ?? date
export const shortDay = (date: string) => formatDayMonth(date) ?? date

/** Steps of a scale: 5, 10 or 20 points for a year, 100 for the long line. */
export function steps(low: number, high: number, step: number): number[] {
  const first = Math.ceil(low / step - 1e-9), last = Math.floor(high / step + 1e-9)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => (first + index) * step)
}

/** `+20%`, `0%`, `−10%` on a scale. */
export const tickName = (value: number) => {
  const points = Math.round(value * 100)
  return points === 0 ? '0%' : `${points < 0 ? '\u2212' : '+'}${Math.abs(points)}%`
}
