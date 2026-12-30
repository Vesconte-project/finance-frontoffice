import type { ColumnItem } from './charts-rows'
import { formatInstrumentDate, formatInstrumentValue, listed } from './format'
import { instrumentHref } from './href'
import type { IndicatorSources } from './indicator'
import { RECOUNTED, recountedOf, sinceWords } from './recounted'
import type { StudyView } from './study'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, RankedRow, SeriesGap, SeriesPoint, SeriesRange } from './view'

/**
 * Homes in a country: the shapes that the blocks of its Property tab draw, and every word about them.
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
export type LoanRates = Read & { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] }
/** Prices over incomes. `compared`: how far they stand from their own average of all the years, in percent. Else the index itself, as years counted in two ways have no average. */
export type HomesAndIncomes = Read & { compared: boolean; points: readonly SeriesPoint[]; breaks?: readonly InstrumentDate[]; gaps: readonly SeriesGap[] }
/** What was lent in each whole quarter. One without a sum says why. None at all where no recent quarter has one. */
export type LoansAgreed = Read & { quarters: readonly { date: InstrumentDate; value: number | null; missing?: string }[]; breaks: readonly InstrumentDate[]; unit: InstrumentUnit }
export type PricesByCountry = Read & {
  /** The newest quarter that nearly all of the countries have. */
  quarter: InstrumentDate
  /** By their change over the ten years to it, the largest first. */
  rows: readonly { id: string; name: string; value: number }[]
  /** Those without a figure of that quarter, by name. */
  without: readonly string[]
}

const WHOLE: InstrumentUnit = { kind: 'percent', decimals: 0 }
export const PERCENT: InstrumentUnit = { kind: 'percent' }, RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
export const AFTER_INFLATION = 'After inflation', BEFORE_INFLATION = 'Before inflation'
export const LOANS = { own: 'New loans', all: 'All loans', area: 'New loans, euro area' } as const
export const ratesNote = ({ series }: Pick<LoanRates, 'series'>) => `New loans include renegotiated ones.${series.some(({ label }) => label === LOANS.area) ? ' The euro area is of the countries that were in it each month.' : ''}`
export const LOANS_NOTE = 'New and renegotiated loans to buy homes.'
/** Others can publish it: what is known is that the sources used here have none. */
export const NO_FIGURES = 'No figures', NO_FIGURES_HERE = 'None of the sources used here has this for the country.'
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

/** Every country but the one of the page, which is the line across their bars. */
export function besideCountry({ rows, quarter, without }: PricesByCountry, id: string, name: string): { own: { name: string; value: number } | null; rows: RankedRow[]; note: string } {
  const own = rows.find((row) => row.id === id) ?? null, others = without.filter((one) => one !== name)
  return {
    own, rows: rows.filter((row) => row !== own).map((row) => ({ key: row.id, name: row.name, value: row.value, href: instrumentHref('country', row.id.split(':')[1], 'property') })),
    note: `Ten years to ${formatInstrumentDate(quarter)}, of the ${rows.length} countries with that quarter.${own ? '' : ` ${name} is not among them.`}${others.length ? ` Without it: ${listed(others)}.` : ''}`,
  }
}
