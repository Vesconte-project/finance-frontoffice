import type { CountriesView, CountryShade, CountryBubble, CountryMeasure, CountryRow } from '../country'
import type { SeriesPoint } from '../view'
import { policyOn } from './banks'
import { pageHref } from './open'
import { INFLATION_12M } from './economy'
import { LAST_DAY, LAST_MONTH, monthlySeries, seeded } from './seed'
import { round } from './sums'

/**
 * The invented world behind the country pages: one line for each country, with real names,
 * made-up figures of the right size, and one path a year for each measure that ends on the
 * figure in the table. The country pages read their own line from here.
 */

type Line = readonly [
  key: string, name: string, code: string, region: string, longitude: number, latitude: number, currency: string,
  /** US$ trillions; millions of people. */
  value: number, output: number, people: number,
  growth: number, inflation: number, unemployment: number, policy: number, tenYear: number | null, debt: number,
  /** Price to expected profit, dividend yield, return over the last year and per year over five, in local money. */
  priced: number, paid: number, year: number, fiveYears: number, companies: number,
]

/** What a wheel writes beside a ball, where the whole name is long. */
export const SHORT_NAMES: Readonly<Record<string, string>> = { 'united-states': 'US', 'united-kingdom': 'UK' }

const EUROPE = 'Europe', AMERICAS = 'Americas', ASIA = 'Asia Pacific', SOUTH = 'Middle East, Africa'
const TYPED: readonly Line[] = [
  ['united-states', 'United States', 'USA', AMERICAS, -98, 39, 'USD', 63.4, 31.2, 342, 2.2, 2.8, 4.4, 3.6, 4.2, 122, 21.8, 1.3, 11.8, 12.9, 2841],
  ['canada', 'Canada', 'CAN', AMERICAS, -106, 57, 'CAD', 3.6, 2.4, 41, 1.4, 2.2, 6.7, 2.3, 3.3, 108, 16.1, 2.7, 14.2, 11.4, 412],
  ['mexico', 'Mexico', 'MEX', AMERICAS, -102, 23, 'MXN', 0.51, 1.9, 131, 1.1, 3.9, 2.9, 7.3, 8.9, 54, 12.4, 3.9, 17.6, 8.8, 64],
  ['brazil', 'Brazil', 'BRA', AMERICAS, -52, -10, 'BRL', 0.87, 2.3, 213, 2.1, 4.4, 6.1, 13.5, 13.2, 88, 8.9, 6.1, 21.3, 7.4, 158],
  ['chile', 'Chile', 'CHL', AMERICAS, -71, -33, 'CLP', 0.21, 0.36, 20, 2.3, 3.4, 8.4, 4.5, 5.4, 42, 11.2, 4.4, 24.8, 10.2, 31],
  ['colombia', 'Colombia', 'COL', AMERICAS, -73, 4, 'COP', 0.09, 0.44, 53, 2.6, 5.2, 8.9, 9.2, 12.1, 61, 7.8, 6.6, 19.1, 4.1, 14],
  ['argentina', 'Argentina', 'ARG', AMERICAS, -65, -38, 'ARS', 0.08, 0.66, 46, 3.9, 28.4, 7.4, 26, null, 76, 9.4, 1.9, 41.7, 58, 19],
  ['united-kingdom', 'United Kingdom', 'GBR', EUROPE, -2, 54, 'GBP', 3.5, 3.9, 69, 1.2, 3.2, 5, 3.8, 4.4, 101, 12.9, 3.4, 13.1, 9.6, 604],
  ['ireland', 'Ireland', 'IRL', EUROPE, -8, 53, 'EUR', 0.12, 0.62, 5.4, 3.4, 2.1, 4.7, 2, 2.9, 38, 12.2, 2.8, 9.4, 11.1, 27],
  ['france', 'France', 'FRA', EUROPE, 2, 47, 'EUR', 3.3, 3.3, 68, 0.9, 1.6, 7.6, 2, 3.5, 116, 15.1, 3, 7.9, 8.7, 388],
  ['germany', 'Germany', 'DEU', EUROPE, 10, 51, 'EUR', 2.9, 4.9, 84, 0.8, 2.2, 3.9, 2, 2.8, 64, 14.8, 2.6, 15.4, 10.9, 421],
  ['spain', 'Spain', 'ESP', EUROPE, -4, 40, 'EUR', 1.1, 1.9, 49, 2.4, 2.6, 10.3, 2, 3.3, 100, 11.9, 3.7, 27.2, 14.8, 118],
  ['portugal', 'Portugal', 'PRT', EUROPE, -8.5, 39, 'EUR', 0.106, 0.34, 10.7, 1.9, 2.3, 6.1, 2, 3.1, 92, 12.6, 4, 0, 0, 44],
  ['italy', 'Italy', 'ITA', EUROPE, 12.5, 42.5, 'EUR', 1, 2.5, 59, 0.6, 1.7, 6, 2, 3.6, 137, 11.6, 4.5, 22.7, 15.2, 201],
  ['netherlands', 'Netherlands', 'NLD', EUROPE, 5, 52, 'EUR', 1.3, 1.3, 18, 1.5, 2.9, 3.9, 2, 3, 44, 17.4, 2, 12.5, 9.9, 96],
  ['belgium', 'Belgium', 'BEL', EUROPE, 4.5, 50.6, 'EUR', 0.42, 0.7, 11.8, 1.1, 2.4, 6.1, 2, 3.4, 107, 14.3, 2.9, 14, 7.2, 71],
  ['switzerland', 'Switzerland', 'CHE', EUROPE, 8, 47, 'CHF', 2.4, 1, 9.1, 1.3, 0.3, 2.9, 0, 0.4, 37, 18.2, 2.9, 10.3, 5.8, 187],
  ['sweden', 'Sweden', 'SWE', EUROPE, 16, 62, 'SEK', 1.2, 0.68, 10.6, 1.8, 1.9, 8.6, 1.8, 2.7, 34, 17.6, 2.8, 12.2, 8.1, 342],
  ['norway', 'Norway', 'NOR', EUROPE, 9, 62, 'NOK', 0.42, 0.52, 5.6, 1.4, 2.8, 4.5, 4, 4.1, 43, 11, 5.6, 16.4, 11, 149],
  ['denmark', 'Denmark', 'DNK', EUROPE, 9.5, 56, 'DKK', 0.68, 0.46, 6, 2.2, 1.8, 2.9, 1.6, 2.6, 29, 16.9, 2.1, -14.6, 4.9, 94],
  ['finland', 'Finland', 'FIN', EUROPE, 26, 63, 'EUR', 0.33, 0.32, 5.6, 1, 1.1, 9.8, 2, 3.1, 88, 15, 4.1, 18.8, 5.1, 112],
  ['poland', 'Poland', 'POL', EUROPE, 19, 52, 'PLN', 0.34, 1, 36.5, 3.4, 2.7, 3.2, 4, 5.2, 60, 10.1, 4.7, 32.6, 15, 128],
  ['greece', 'Greece', 'GRC', EUROPE, 22, 39, 'EUR', 0.17, 0.28, 10.4, 2, 2.4, 8.2, 2, 3.4, 146, 10.2, 4.4, 34.9, 22.3, 41],
  ['turkey', 'Turkey', 'TUR', EUROPE, 35, 39, 'TRY', 0.39, 1.6, 85.8, 3.3, 29.8, 8.5, 37, 30.1, 25, 6.2, 2.6, 24.2, 46, 183],
  ['japan', 'Japan', 'JPN', ASIA, 138, 37, 'JPY', 7.4, 4.3, 123, 0.7, 2.4, 2.6, 1, 2, 232, 17.2, 2, 0, 0, 1214],
  ['china', 'China', 'CHN', ASIA, 105, 35, 'CNY', 12.8, 19.4, 1405, 4.6, 0.6, 5.1, 3, 1.8, 96, 13.2, 2.4, 19.7, 2.6, 1688],
  ['hong-kong', 'Hong Kong', 'HKG', ASIA, 114, 22, 'HKD', 5.9, 0.42, 7.5, 2.6, 1.4, 3.8, 3.9, 3.2, 14, 12.1, 3, 26.1, 1.7, 402],
  ['taiwan', 'Taiwan', 'TWN', ASIA, 121, 24, 'TWD', 3.2, 0.88, 23.3, 4.1, 1.5, 3.3, 2, 1.4, 24, 18.9, 2.3, 28.8, 19.4, 604],
  ['south-korea', 'South Korea', 'KOR', ASIA, 128, 36.5, 'KRW', 2.6, 1.9, 51.7, 1.9, 2.1, 2.7, 2.5, 3.1, 55, 10.4, 1.6, 48.3, 9.3, 588],
  ['india', 'India', 'IND', ASIA, 79, 22, 'INR', 5.3, 4.5, 1464, 6.6, 3.1, 4.9, 5.3, 6.5, 81, 21.1, 1.3, 6.4, 13.7, 921],
  ['indonesia', 'Indonesia', 'IDN', ASIA, 113, -2, 'IDR', 0.81, 1.5, 285, 4.9, 2.7, 4.8, 4.8, 6.2, 41, 12, 4.8, 15.1, 6.2, 104],
  ['thailand', 'Thailand', 'THA', ASIA, 101, 15, 'THB', 0.48, 0.56, 71.6, 1.8, 0.2, 0.9, 1.3, 1.7, 65, 13.1, 4.1, -6.3, -2.4, 117],
  ['malaysia', 'Malaysia', 'MYS', ASIA, 102, 4, 'MYR', 0.44, 0.47, 35.9, 4.4, 1.4, 3, 2.8, 3.5, 70, 14, 4.2, 4.8, 3.9, 133],
  ['philippines', 'Philippines', 'PHL', ASIA, 122, 13, 'PHP', 0.24, 0.5, 116, 5.1, 1.7, 4.2, 4.8, 5.9, 61, 9.7, 3.4, -4.4, 0.4, 38],
  ['singapore', 'Singapore', 'SGP', ASIA, 104, 1.3, 'SGD', 0.56, 0.57, 6.1, 2.9, 1.1, 2, 1.4, 1.9, 173, 13.9, 4.6, 21.6, 12.6, 88],
  ['australia', 'Australia', 'AUS', ASIA, 134, -25, 'AUD', 1.9, 1.9, 27.6, 2, 3, 4.3, 3.6, 4.5, 51, 18.1, 3.4, 7.1, 9.8, 311],
  ['new-zealand', 'New Zealand', 'NZL', ASIA, 173, -41, 'NZD', 0.08, 0.26, 5.3, 1.6, 2.7, 5.3, 2.3, 4.2, 55, 19.8, 3.2, 3.2, 2.1, 29],
  ['saudi-arabia', 'Saudi Arabia', 'SAU', SOUTH, 45, 24, 'SAR', 2.6, 1.1, 34.6, 4, 2, 3.2, 4.4, 5, 32, 15, 4.1, -8.1, 6.4, 142],
  ['israel', 'Israel', 'ISR', SOUTH, 35, 31.3, 'ILS', 0.42, 0.61, 10, 3.6, 2.4, 2.9, 4, 4, 69, 13.7, 2.2, 44.8, 16, 131],
  ['south-africa', 'South Africa', 'ZAF', SOUTH, 24, -29, 'ZAR', 0.41, 0.43, 64.7, 1.3, 3.5, 31.9, 6.8, 8.4, 78, 11.3, 3.6, 36.4, 14.2, 109],
]

/** A policy rate is the central bank's, and US inflation is the indicator's: neither is typed twice. */
const LINES: readonly Line[] = TYPED.map((line) => {
  const own = [...line] as unknown as { -readonly [Key in keyof Line]: Line[Key] }
  const policy = policyOn(line[6], LAST_DAY)
  if (policy !== null) own[13] = policy
  if (line[0] === 'united-states') own[11] = INFLATION_12M.at(-1)!.value
  return own
})

/** The comparison line "World", used beside a country and never listed as one. */
const WORLD: Line = ['world', 'World', 'WLD', '', 0, 0, 'USD', 0, 0, 0, 3.1, 3.9, 4.9, 4.1, 3.7, 94, 18.4, 1.8, 13.4, 11.2, 0]
const lineOf = (key: string): Line => (key === 'world' ? WORLD : LINES.find((line) => line[0] === key)!)

/** A country's line by name: what its page, a comparison and the Countries page all read. */
export function countryFigures(key: string) {
  const [, name, code, region, , , currency, value, output, people, growth, inflation, unemployment, policy, tenYear, debt, priced, paid, , , companies] = lineOf(key)
  return { key, name, code, region, currency, value, output, people, growth, inflation, unemployment, policy, tenYear, debt, priced, paid, companies }
}
const INFLATION_THEN: Record<string, readonly (readonly [string, number])[]> = {
  portugal: [['2000-01', 2.1], ['2001-05', 4.6], ['2004-06', 2.4], ['2008-06', 3.2], ['2009-09', -1.6], ['2011-11', 3.8], ['2014-07', -0.7], ['2017-04', 1.6], ['2020-08', -0.1], ['2022-10', 10.1], ['2024-12', 2.8], ['2026-11', 2.3]],
  japan: [['2000-01', -0.8], ['2002-02', -1.5], ['2008-07', 2.3], ['2009-10', -2.4], ['2013-01', -0.3], ['2014-05', 3.7], ['2016-09', -0.5], ['2018-10', 1.4], ['2021-04', -1.1], ['2023-01', 4.3], ['2024-12', 3.6], ['2026-11', 2.4]],
}
/** Prices over 12 months, month by month, for the countries whose own page draws them; it ends on their line above. */
export function inflationPath(key: string): SeriesPoint[] | null {
  if (key === 'united-states') return INFLATION_12M
  if (!INFLATION_THEN[key]) return null
  const now = countryFigures(key).inflation
  return monthlySeries('2000-01', { seed: key === 'portugal' ? 464 : 496, absolute: true, decimals: 1, noise: 0.14, through: INFLATION_THEN[key] })
    .map((point) => (point.date === LAST_MONTH ? { ...point, value: now } : point))
}

export const countryHref = (key: string) => pageHref('country', key)

const FIRST_YEAR = 2000
export const YEARS = Array.from({ length: 27 }, (_, index) => FIRST_YEAR + index)
export const YEAR_ENDS = YEARS.map((year) => (year === 2026 ? LAST_DAY : `${year}-12-31`))
/** The world's stocks in US$ by year, percent: what all markets share. */
const SHARED = [-13, -16, -19, 32, 15, 10, 20, 11, -41, 30, 12, -6, 16, 23, 5, -1, 8, 23, -9, 27, 16, 18, -18, 23, 17, 16, 13.4]

type Path = (number | null)[]
/** One value a year that wanders and ends on `now`. */
function yearly(seed: number, now: number, spread: number, calm: number, bumps: Record<number, number> = {}, digits = 1): Path {
  const random = seeded(seed)
  let away = 0
  return [...YEARS].reverse().map((year, index) => {
    if (index > 0) away = away * calm + (random() - 0.5) * spread
    return round(now + (index === 0 ? 0 : away + (bumps[year] ?? 0)), digits)
  }).reverse()
}

/** `market` replaces the made-up yearly return of a country that has a daily series of its own. */
export type OwnMarket = { yearReturns: (currency: string) => readonly number[]; fiveYears: (currency: string) => number }

export const COUNTRY_CURRENCIES = ['USD', 'EUR', 'JPY'] as const

/** Each year's last rate and its change over that year, for US$ 1 in the reader's currency. */
export type DollarYears = { change: readonly number[]; worth: readonly number[] }

function measuresOf(currency: string): CountryMeasure[] {
  const PERCENT = { kind: 'percent' } as const, RATE = { kind: 'percent', decimals: 2 } as const, MONEY = { kind: 'money-compact', currency } as const
  const month = '2026-11', year = '2026'
  return [
    { key: 'year', label: `Return in 1 year, ${currency}`, short: '1 year', set: 'Market', unit: PERCENT, signed: 'price', date: LAST_DAY },
    { key: 'fiveYears', label: `Return a year over 5, ${currency}`, short: '5 years, a year', set: 'Market', unit: PERCENT, signed: 'price', date: LAST_DAY },
    { key: 'value', label: 'Market value', short: 'Market value', set: 'Market', unit: MONEY, date: LAST_DAY },
    { key: 'priced', label: 'Price to expected profit', short: 'Price to profit', set: 'Market', unit: { kind: 'index' }, date: LAST_DAY },
    { key: 'paid', label: 'Dividend yield', short: 'Dividend yield', set: 'Market', unit: PERCENT, date: LAST_DAY },
    { key: 'growth', label: 'Growth in a year', short: 'Growth', set: 'Economy', unit: PERCENT, date: '2026-09' },
    { key: 'inflation', label: 'Inflation in a year', short: 'Inflation', set: 'Economy', unit: PERCENT, date: month },
    { key: 'unemployment', label: 'Unemployment', short: 'Unemployment', set: 'Economy', unit: PERCENT, date: month },
    { key: 'output', label: 'Output', short: 'Output', set: 'Economy', unit: MONEY, date: `${year}-09` },
    { key: 'policy', label: 'Policy rate', short: 'Policy rate', set: 'Rates', unit: RATE, date: LAST_DAY },
    { key: 'tenYear', label: '10-year yield', short: '10-year yield', set: 'Rates', unit: RATE, date: LAST_DAY },
    { key: 'real', label: '10-year yield after inflation', short: 'After inflation', set: 'Rates', unit: { kind: 'points', decimals: 1 }, signed: 'neutral', date: month },
    { key: 'debt', label: 'Public debt, share of output', short: 'Public debt', set: 'Debt', unit: PERCENT, date: '2026-09' },
    { key: 'gap', label: 'State balance, share of output', short: 'State balance', set: 'Debt', unit: PERCENT, signed: 'neutral', date: '2026-09' },
    { key: 'interest', label: 'Interest, share of state income', short: 'Interest cost', set: 'Debt', unit: PERCENT, date: '2026-09' },
  ]
}

const shadesOf = (currency: string): CountryShade[] => [
  { key: 'year', label: 'Return', name: 'Return', note: `Return in the year, ${currency}`, unit: { kind: 'percent' }, signed: true, steps: [[-15, '-2', 'Below −15%'], [0, '-1', '−15% to 0%'], [15, '1', '0% to 15%'], [30, '2', '15% to 30%'], [Infinity, '3', 'Above 30%']] },
  { key: 'inflation', label: 'Inflation', name: 'Inflation', note: 'Prices over 12 months', unit: { kind: 'percent' }, signed: false, steps: [[1, 'a1', 'Below 1%'], [3, 'a2', '1% to 3%'], [6, 'a3', '3% to 6%'], [Infinity, 'a4', 'Above 6%']] },
  { key: 'real', label: 'Real yield', name: 'Real yield', note: '10-year yield less inflation', unit: { kind: 'points', decimals: 1 }, signed: true, steps: [[0, 'a1', 'Below 0'], [1, 'a2', '0 to 1'], [3, 'a3', '1 to 3'], [Infinity, 'a4', 'Above 3 points']] },
]

const cache = new Map<string, CountriesView>()

/** The Countries page in one reader's currency. */
export function countriesView(currency: string, own: Record<string, OwnMarket>, { change: dollar, worth }: DollarYears): CountriesView {
  const known = cache.get(currency)
  if (known) return known
  const rows: CountryRow[] = [], bubbles: CountryBubble[] = []
  LINES.forEach((line, at) => {
    const [key, name, code, region, longitude, latitude, , value, output, people, growth, inflation, unemployment, policy, tenYear, debt, priced, paid, year, fiveYears] = line
    const seed = 100 + at * 17
    const random = seeded(seed)
    // In US$ first, then what the reader's currency adds.
    const inDollars = own[key]
      ? own[key].yearReturns('USD')
      : SHARED.map((shared, index) => (index === YEARS.length - 1 ? year : round(shared * (0.75 + random() * 0.5) + (random() - 0.48) * 26, 1)))
    const made = own[key] ? own[key].yearReturns(currency) : inDollars.map((change, index) => round(((1 + change / 100) * (1 + dollar[index] / 100) - 1) * 100, 1))
    const five = own[key] ? own[key].fiveYears(currency) : round(((1 + fiveYears / 100) * (1 + (dollar.slice(-5).reduce((sum, change) => sum + change, 0) / 500)) - 1) * 100, 1)
    // The size of a market a year back is what it is now less that year's return and some new listings.
    const values: number[] = [value]
    for (let index = YEARS.length - 1; index > 0; index -= 1) values.unshift(Math.max(0.004, values[0] / (1 + inDollars[index] / 100) / (1.005 + random() * 0.02)))
    const crisis = { 2008: 1.6, 2009: -4.6, 2020: -5.8, 2021: 3.4 }
    const inflationPath = yearly(seed + 1, inflation, 1.6, 0.62, { 2009: -1.4, 2021: 1.6, 2022: 5.6, 2023: 2.8 })
    const tenYearPath = tenYear === null ? YEARS.map(() => null) : yearly(seed + 4, tenYear, 0.7, 0.86, { 2019: -1.3, 2020: -1.7, 2021: -1.2, 2008: 0.9 }, 2)
    const history: Record<string, Path> = {
      year: [...made],
      fiveYears: made.map((_, index) => (index < 4 ? null : index === made.length - 1 ? five : round((Math.pow(made.slice(index - 4, index + 1).reduce((all, change) => all * (1 + change / 100), 1), 1 / 5) - 1) * 100, 1))),
      value: values.map((item, index) => round(item * 1e12 * worth[index], 0)),
      priced: yearly(seed + 5, priced, 4.4, 0.72, { 2008: -4, 2020: 4 }),
      paid: yearly(seed + 6, paid, 0.7, 0.8, { 2008: 1.6 }).map((item) => Math.max(0.4, item!)),
      growth: yearly(seed + 7, growth, 1.7, 0.4, crisis),
      inflation: inflationPath,
      unemployment: yearly(seed + 2, unemployment, 1.1, 0.9, { 2020: 1.4 }).map((item) => Math.max(0.5, item!)),
      output: YEARS.map((_, index) => round(output * 1e12 * Math.pow(1.043, index - YEARS.length + 1) * worth[index], 0)),
      policy: yearly(seed + 3, policy, 0.9, 0.85, { 2020: -1.8, 2021: -1.8 }, 2).map((item) => Math.max(-0.8, item!)),
      tenYear: tenYearPath,
      real: tenYearPath.map((item, index) => (item === null ? null : round(item - inflationPath[index]!, 1))),
      debt: YEARS.map((_, index) => round(debt * (0.62 + 0.38 * (index / (YEARS.length - 1))) + (random() - 0.5) * (index === YEARS.length - 1 ? 0 : 5), 1)),
      gap: yearly(seed + 8, round(-3.2 + (random() - 0.4) * 5, 1), 1.6, 0.6, { 2009: -3, 2020: -5.5 }),
      interest: yearly(seed + 9, round(debt * 0.055 + policy * 0.4, 1), 1, 0.85).map((item) => Math.max(0.6, item!)),
    }
    const now = Object.fromEntries(Object.entries(history).map(([measure, path]) => [measure, path.at(-1)!]))
    rows.push({ key, name, href: countryHref(key), region, values: now, history, ...(tenYear === null ? { missing: 'Not traded' } : {}) })
    bubbles.push({
      key, name, code, href: countryHref(key), region, longitude, latitude,
      sizes: { value: history.value as number[], output: history.output as number[], people: YEARS.map((_, index) => round(people * 1e6 * Math.pow(1.007, index - YEARS.length + 1), 0)) },
      shades: { year: history.year, inflation: history.inflation, real: history.real },
    })
  })
  const measures = measuresOf(currency)
  const middles = Object.fromEntries(measures.map(({ key }) => {
    const sorted = rows.flatMap((row) => (row.values[key] === null ? [] : [row.values[key]!])).sort((a, b) => a - b)
    return [key, sorted[Math.floor(sorted.length / 2)]]
  }))
  const sizes = ([['value', 'Market', { kind: 'money-compact', currency }], ['output', 'Output', { kind: 'money-compact', currency }], ['people', 'People', { kind: 'count' }]] as const).map(([key, label, unit]) => {
    const totals = YEARS.map((_, index) => bubbles.reduce((sum, bubble) => sum + bubble.sizes[key][index]!, 0))
    return { key, label, unit, totals, most: Math.max(...totals) }
  })
  const view = { sizes, regions: [EUROPE, AMERICAS, ASIA, SOUTH], years: YEAR_ENDS, measures, middles, rows, bubbles, shades: shadesOf(currency) }
  cache.set(currency, view)
  return view
}
