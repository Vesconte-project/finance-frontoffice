import type { ColumnItem } from './charts-rows'
import { asWritten, formatInstrumentDate, formatInstrumentValue } from './format'
import type { IndicatorSources } from './indicator'
import { RECOUNTED, recountedOf, sinceWords } from './recounted'
import type { StudyView } from './study'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesGap, SeriesPoint, SeriesRange } from './view'

/**
 * Property in a country: the shapes that the blocks of its Property tab draw, and every word about them.
 * `property-reader.ts` reads them. Each comes null where none of the sources has it for the country.
 */

type Read = { sources: IndicatorSources }

/** The deepest fall from an earlier high, over the whole line. */
export type PriceFall = {
  percent: number
  from: InstrumentDate
  low: InstrumentDate
  /** The first quarter as high again; null while there is none. */
  back: InstrumentDate | null
  /** The high is only the first figure of the line. */
  atStart: boolean
}
export type HomePrices = Read & {
  view: StudyView
  /** What the line counts, where no range has a change and the index itself is drawn. */
  counts: string | null
  /** The lines that some range is without, because it goes over a new way of counting of theirs. Empty where the index itself is drawn: its chart says it. */
  anew: readonly { of: string; from: readonly InstrumentDate[]; /** The ranges are without the line; else they are not offered. */ alone: boolean }[]
  /** Null where it cannot be said: a line that goes over a new way of counting. */
  falls: { since: InstrumentDate; to: InstrumentDate; largest: PriceFall | null } | null
}
/** Which homes an average price is of, how each got its price, and what the price is of. All of it differs from one country to the next. */
export type HomesPriced = 'open_market' | 'existing' | 'flats'
export type HowPriced = 'sold' | 'appraised'
export type AveragePrice = Read & { homes: HomesPriced; price: HowPriced; per: 'square metre' | 'home'; every: 'month' | 'quarter' | 'year'; unit: InstrumentUnit; series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] }
export type LoanRates = Read & { /** The country: whose money its loans are in. */ id: string; /** The rate has the recurring commissions in it, not the set-up fees, and is only of loans agreed for the first time. Else renegotiated loans count and charges do not. */ withCommissions?: true; series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] }
/** How much of the new home loans has a rate that is variable or fixed for up to a year at first, in the country and in the euro area. `rest`: what is left of the country's newest month. No line at all where that month is the only one. */
export type LoanTypes = LoanRates & { name: string; month: InstrumentDate; /** Of the country in that month. */ share: number; rest: number }
/** Prices over incomes. `compared`: how far they stand from their own average of all the years, in percent. Else the index itself, as years counted in two ways have no average. */
export type HomesAndIncomes = Read & { compared: boolean; points: readonly SeriesPoint[]; breaks?: readonly InstrumentDate[]; gaps: readonly SeriesGap[] }
/** What was lent in each whole quarter. One without a sum says why. None at all where no recent quarter has one. */
export type LoansAgreed = Read & { quarters: readonly { date: InstrumentDate; value: number | null; missing?: string }[]; breaks: readonly InstrumentDate[]; unit: InstrumentUnit }
/** What the prices of commercial property are of, which differs from one country to the next. */
export type CommercialKind = 'all' | 'offices_and_shops' | 'offices' | 'shops'
/** Commercial property, and homes beside it where the two can be compared. In each range both lines begin at 0%. */
export type CommercialPrices = Read & {
  kind: CommercialKind
  /** The country: what its figures leave out. */
  id: string
  every: 'month' | 'quarter' | 'half_year' | 'year'
  series: readonly InstrumentSeries[]
  unit: InstrumentUnit
  /** None where the index itself is drawn. */
  ranges: readonly SeriesRange[]
  gaps: readonly SeriesGap[]
  /** The last period that is drawn, and the newest one of commercial property. */
  to: InstrumentDate
  last: InstrumentDate
  /** What the line counts, where the index itself is drawn. */
  counts: string | null
  anew: HomePrices['anew']
}

const WHOLE: InstrumentUnit = { kind: 'percent', decimals: 0 }
export const PERCENT: InstrumentUnit = { kind: 'percent' }, RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
export const AFTER_INFLATION = 'After inflation', BEFORE_INFLATION = 'Before inflation'
export const LOANS = { own: 'New loans', all: 'All loans', area: 'New loans, euro area' } as const
/** The countries of the EU whose loans are in their own money. */
const OWN_MONEY: ReadonlySet<string> = new Set(['country:czechia', 'country:denmark', 'country:poland', 'country:sweden'])
export const ratesNote = ({ id, series, withCommissions }: Pick<LoanRates, 'id' | 'series' | 'withCommissions'>) => {
  const area = series.some(({ label }) => label === LOANS.area)
  return `${withCommissions ? 'Recurring commissions included, set-up fees not. Only loans whose rate was agreed for the first time.' : 'New loans include renegotiated ones.'}${OWN_MONEY.has(id) ? ` They are in the country’s own money${area ? ', and those of the euro area in euros' : ''}.` : ''}${area ? ' The euro area is of the countries that were in it each month.' : ''}`
}
/** The two parts. The second is not all fixed: most of it can be loans that turn variable later. */
export const LOAN_TYPES = { short: 'Variable or fixed up to 1 year', long: 'Fixed for more than 1 year at first' } as const
export const loanTypesNote = ({ id, series }: Pick<LoanTypes, 'id' | 'series'>) => {
  const own = OWN_MONEY.has(id)
  return `Share of the amount of new home loans in euros${own ? ' and in the country’s own money' : ''}, renegotiated ones included. A rate fixed at first can turn variable later.${own && series.length > 1 ? ' The euro area counts loans in euros only.' : ''}`
}
/** What is left of a share as it is written, so that the two parts make 100%. */
export const restOf = (share: number) => asWritten(100 - asWritten(share, 1), 1)
export const LOANS_NOTE = 'New and renegotiated loans to buy homes.'
export const NO_QUARTER = 'No recent quarter', NO_QUARTER_WHY = 'The newest quarters are not whole, or are counted in two ways.'
export const INCOMES_NOTE = 'House prices over income per person'

/** "After inflation: counted in another way since Q1 2015, so longer ranges are left out." Null where nothing is lost. */
export const anewWords = ({ anew }: Pick<HomePrices, 'anew'>) => anew.map(({ of, from, alone }) => `${recountedOf(of)} ${sinceWords(from)}, so longer ranges ${alone ? 'leave it out' : 'are left out'}.`).join(' ') || null

/** A fall that a whole number would make 1% or nothing keeps its decimal. */
const fallSize = (percent: number) => (percent >= 1 ? formatInstrumentValue(percent, WHOLE) : percent < 0.05 ? 'less than 0.1%' : formatInstrumentValue(percent, { kind: 'percent', decimals: 1 }))

/** "Largest fall after inflation since 1988: ", "34%", ", Q4 2000 to Q2 2013. Back at its earlier level in Q4 2019." */
export function fallWords({ since, to, largest }: NonNullable<HomePrices['falls']>): { before: string; size?: string; after?: string } {
  const year = since.slice(0, 4)
  if (!largest) return { before: `No fall after inflation since ${year}.` }
  const { percent, from, low, back, atStart } = largest
  return {
    before: `Largest fall after inflation since ${year}: `, size: fallSize(percent),
    after: `, ${formatInstrumentDate(from)} to ${formatInstrumentDate(low)}. ${back ? `Back at its earlier level in ${formatInstrumentDate(back)}.` : `Not back at its earlier level by ${formatInstrumentDate(to)}.`}${atStart ? ' The figures begin at that high.' : ''}`,
  }
}

/** "37%", " above its average since 2000, in 2025". */
export function averageWords({ points }: Pick<HomesAndIncomes, 'points'>): { size?: string; rest: string } {
  const last = points[points.length - 1], size = formatInstrumentValue(Math.abs(last.value), WHOLE), rest = `its average since ${points[0].date}, in ${last.date}`
  return /[1-9]/.test(size) ? { size, rest: ` ${last.value < 0 ? 'below' : 'above'} ${rest}` } : { rest: `At ${rest}` }
}
export const averageName = ({ points }: Pick<HomesAndIncomes, 'points'>) => `Average since ${points[0].date}`

/** The line stands before the first quarter that is all of the new way: the one it begins in can be of both. */
export function loanColumns({ quarters, breaks }: LoansAgreed): ColumnItem[] {
  const apart = new Set(breaks.map((from) => quarters.find(({ date, value }) => date >= from && value !== null)?.date))
  return quarters.map(({ date, value, missing }, at) => ({ key: date, label: formatInstrumentDate(date), values: [value], ...(missing ? { missing } : {}), ...(at > 0 && apart.has(date) ? { apart: RECOUNTED } : {}) }))
}

/** What the average is of, as its line is named and as it is said under the chart. */
export const HOMES_PRICED: Readonly<Record<HomesPriced, { label: string; note: string }>> = {
  open_market: { label: 'Homes', note: 'New and existing homes at open-market prices, in the whole country' },
  existing: { label: 'Existing homes', note: 'Existing homes, no new ones, in the whole country' },
  flats: { label: 'Flats', note: 'Flats, new and existing, no houses, in the whole country' },
}
const HOW_PRICED: Readonly<Record<HowPriced, { meta: string; note: string; moves: string }>> = {
  sold: { meta: 'Prices paid', note: 'at the prices paid', moves: 'sold' },
  appraised: { meta: 'Appraised values', note: 'at the values given by appraisers, not the prices paid', moves: 'appraised' },
}
/** "Appraised values per m², average of each quarter". */
export const averagePriceMeta = ({ price, per, every }: Pick<AveragePrice, 'price' | 'per' | 'every'>) => `${HOW_PRICED[price].meta} per ${per === 'home' ? 'home' : 'm²'}, average of each ${every}`
export const averagePriceNote = ({ homes, price }: Pick<AveragePrice, 'homes' | 'price'>) => `${HOMES_PRICED[homes].note}, ${HOW_PRICED[price].note}. Before inflation. The average also moves with which homes are ${HOW_PRICED[price].moves}.`

export const HOMES = 'Homes'
export const COMMERCIAL_KINDS: Readonly<Record<CommercialKind, { label: string; note: string }>> = {
  all: { label: 'Commercial property', note: 'All commercial property in the country, in one figure.' },
  offices_and_shops: { label: 'Offices and shops', note: 'Offices and shops together, without industry.' },
  offices: { label: 'Offices', note: 'Offices alone, without shops or industry.' },
  shops: { label: 'Shops', note: 'Shops alone, without offices or industry.' },
}
/** What the source itself says that a country's figures are only of. */
const ONLY: Readonly<Record<string, string>> = { 'country:poland': 'Only those worth more than €5 million.' }
const PERIOD: Readonly<Record<CommercialPrices['every'], string>> = { month: 'month', quarter: 'quarter', half_year: 'half-year', year: 'year' }
/** "Prices before inflation, to 2025". */
export const commercialMeta = ({ counts, to }: Pick<CommercialPrices, 'counts' | 'to'>) => `Prices before inflation${counts ? `. ${counts}` : ''}, to ${formatInstrumentDate(to)}`
export const commercialNote = ({ kind, id, every, to, last, anew }: Pick<CommercialPrices, 'kind' | 'id' | 'every' | 'to' | 'last' | 'anew'>) =>
  [COMMERCIAL_KINDS[kind].note, ONLY[id] ?? null, to < last ? `${formatInstrumentDate(to)} is the last ${PERIOD[every]} that homes have too.` : null, anewWords({ anew })].filter(Boolean).join(' ')
