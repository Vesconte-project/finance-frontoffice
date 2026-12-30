import type { ColumnItem } from './charts-rows'
import { formatInstrumentDate, formatInstrumentValue, listed } from './format'
import { instrumentHref } from './href'
import type { IndicatorSources } from './indicator'
import { RECOUNTED } from './recounted'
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
  /** Null where it cannot be said: a line that goes over a new way of counting. */
  falls: { since: InstrumentDate; to: InstrumentDate; largest: PriceFall | null } | null
}
export type LoanRates = Read & { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] }
/** How far prices over incomes stand from their own average of all the years, in percent. */
export type HomesAndIncomes = Read & { points: readonly SeriesPoint[]; breaks?: readonly InstrumentDate[]; gaps: readonly SeriesGap[] }
/** What was lent in each whole quarter. One without its three months has none. */
export type LoansAgreed = Read & { quarters: readonly { date: InstrumentDate; value: number | null }[]; breaks: readonly InstrumentDate[]; unit: InstrumentUnit }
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
export const RATES_NOTE = 'New loans include renegotiated ones. The euro area is of the countries that were in it each month.'
export const LOANS_NOTE = 'New and renegotiated loans to buy homes.'
export const NOT_PUBLISHED_HERE = 'None of the sources publishes this for the country.'

/** "Largest fall after inflation since 1988: ", "34%", ", Q4 2000 to Q2 2013. Back at its earlier level in Q4 2019." */
export function fallWords({ since, to, largest }: NonNullable<HomePrices['falls']>): { before: string; size?: string; after?: string } {
  const year = since.slice(0, 4)
  if (!largest) return { before: `No fall after inflation since ${year}.` }
  const { percent, from, low, back, atStart } = largest
  return {
    before: `Largest fall after inflation since ${year}: `, size: formatInstrumentValue(percent, WHOLE),
    after: `, ${formatInstrumentDate(from)} to ${formatInstrumentDate(low)}. ${back ? `Back at its earlier level in ${formatInstrumentDate(back)}.` : `Not back at its earlier level by ${formatInstrumentDate(to)}.`}${atStart ? ' The figures begin at that high.' : ''}`,
  }
}

/** "37%", " above its average since 2000, in 2025". */
export function averageWords({ points }: Pick<HomesAndIncomes, 'points'>): { size?: string; rest: string } {
  const last = points[points.length - 1], size = formatInstrumentValue(Math.abs(last.value), WHOLE), rest = `its average since ${points[0].date}, in ${last.date}`
  return /[1-9]/.test(size) ? { size, rest: ` ${last.value < 0 ? 'below' : 'above'} ${rest}` } : { rest: `At ${rest}` }
}
export const averageName = ({ points }: Pick<HomesAndIncomes, 'points'>) => `Average since ${points[0].date}`

export const loanColumns = ({ quarters, breaks }: LoansAgreed): ColumnItem[] => quarters.map(({ date, value }, at) => ({
  key: date, label: formatInstrumentDate(date), values: [value], ...(value === null ? { missing: 'Not published' } : {}), ...(at > 0 && breaks.includes(date) ? { apart: RECOUNTED } : {}),
}))

/** Every country but the one of the page, which is the line across their bars. */
export function besideCountry({ rows, quarter, without }: PricesByCountry, id: string): { own: { name: string; value: number } | null; rows: RankedRow[]; note: string } {
  const own = rows.find((row) => row.id === id) ?? null
  return {
    own, rows: rows.filter((row) => row !== own).map((row) => ({ key: row.id, name: row.name, value: row.value, href: instrumentHref('country', row.id.split(':')[1], 'property') })),
    note: `Ten years to ${formatInstrumentDate(quarter)}, of the ${rows.length} countries with that quarter.${without.length ? ` Without it: ${listed(without)}.` : ''}`,
  }
}
