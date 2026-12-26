import { formatInstrumentDate, formatInstrumentValue } from './format'
import type { InstrumentDate } from './view'

/**
 * What companies say in their annual reports that they depend on, from both sides: the foreign companies of a country, and what one
 * company names. Every word about them is here. An amount is in its own unit, which is not the money of the instrument, and is never
 * added to another or turned into one. Only shares are compared.
 */

export type DependenceAmount = {
  value: number
  unit: string
  /** How a debt is counted. Null for what is no debt. */
  is: 'carried' | 'face' | null
  /** How many amounts the report states. The one here is the largest. */
  of: number
}
type Said = {
  key: string
  name: string
  href: string | null
  /** Of the company's whole, in percent. Null without a total in the same unit. */
  share: number | null
  /** The first ranks. Another is the same fact in another unit. */
  amounts: readonly DependenceAmount[]
  /** What the share counts, in words to be read with it. */
  note: string | null
}
export type AnnualReport = { form: string; /** The month its year ends in. */ period: InstrumentDate; filed: InstrumentDate; /** The document itself. */ href: string | null }

export type ForeignCompany = Said & { sector: string | null; based: string | null; report: AnnualReport }
export type ForeignCompanies = {
  /** The largest share first, then those without one, by name. */
  rows: readonly ForeignCompany[]
  /** All of them, listed or not. */
  elsewhere: number
  more: boolean
  /** Those that sell there and whose own country nobody knows. */
  homeless: number
  /** The reports that were read, and those of them whose sales by country could not be used. */
  reports: number
  unusable: number
  /** The past day it is read on. */
  on: InstrumentDate | null
}

export type MeasureKey = 'sales' | 'operating_profit' | 'debt'
export type MeasureState = 'stated' | 'stated_otherwise' | 'not_usable' | 'not_disclosed'
export type DependenceMeasure = { key: MeasureKey; state: MeasureState; rows: readonly Said[]; more: boolean; /** Some of its figures could not be read. */ unusable: boolean }
export type CompanyDependencies = {
  /** Null for one whose report was not read. */
  report: AnnualReport | null
  /** A newer one that could not be read. */
  later: { form: string; filed: InstrumentDate; href: string | null } | null
  /** What the report counts in. A debt in it is no dependence, and is not listed. */
  currency: string | null
  measures: readonly DependenceMeasure[]
}

/** Fewer foreign companies than this say nothing of a country. */
const ENOUGH = 5
export const isShown = (came: ForeignCompanies | null): came is ForeignCompanies => came !== null && came.rows.length >= ENOUGH

export const MEASURES: Readonly<Record<MeasureKey, string>> = { sales: 'Sales', operating_profit: 'Operating profit', debt: 'Debt' }
/** What a measure without figures says in their place. The last one is disclosed, by parts that have no page: the parts of a debt are its loans. */
export const withoutWords = (key: MeasureKey, state: Exclude<MeasureState, 'stated'>) => (
  state === 'stated_otherwise' ? (key === 'debt' ? 'By its own loans and notes' : 'By its own segments or regions') : state === 'not_usable' ? 'Could not be read' : 'Not disclosed')
export const NO_SHARE = { reason: 'No share', detail: 'The report gives no total in the same currency.' } as const

const moneyOf = ({ value, unit }: DependenceAmount) => formatInstrumentValue(value, { kind: 'money-compact', currency: unit })
const countedOf = (amount: DependenceAmount) => `${amount.is === 'carried' ? 'carried at ' : ''}${moneyOf(amount)}${amount.is === 'face' ? ' at face value' : ''}`
const largestOf = ({ of }: DependenceAmount) => (of > 1 ? [`largest of ${of} amounts`] : [])
const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`
/** The amount that ranks, and what has to be read with it: "$1.84B", "Largest of 3 amounts, also given as €1.61B". */
export function amountParts([first, ...others]: readonly DependenceAmount[]): [amount: string, more: string | null] {
  const more = [...largestOf(first), ...others.flatMap((one) => [`also given as ${countedOf(one)}`, ...largestOf(one)])].join(', ')
  return [capital(countedOf(first)), more ? capital(more) : null]
}
/** The same in one line. */
export function amountWords(amounts: readonly DependenceAmount[]): string {
  const [amount, more] = amountParts(amounts)
  return more ? `${amount}, ${more[0].toLowerCase()}${more.slice(1)}` : amount
}

export const reportWords = ({ period }: AnnualReport) => `Year to ${formatInstrumentDate(period)}`
/** The year most of the reports are of, which is said once for all of them. */
export function commonYear(rows: readonly ForeignCompany[]): string {
  const years = new Map<string, number>()
  for (const { report } of rows) { const year = report.period.slice(0, 4); years.set(year, (years.get(year) ?? 0) + 1) }
  return [...years].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] ?? ''
}
export const yearIfOther = (report: AnnualReport, common: string) => (report.period.startsWith(common) ? null : reportWords(report))

/** "in China", "in the United States". */
export const inCountry = (name: string) => `in ${/^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Seychelles|Comoros)|(Republic|Islands|Emirates)$/.test(name) ? 'the ' : ''}${name}`
export const sectorsOf = (rows: readonly ForeignCompany[]) => [...new Set(rows.flatMap(({ sector }) => sector ?? []))].sort()

const many = (count: number, one: string, more: string) => `${count.toLocaleString('en-US')} ${count === 1 ? one : more}`
/** What has to be known to read them, once for all. */
export function foreignNotes({ rows, elsewhere, more, homeless, reports, unusable }: ForeignCompanies): string[] {
  return [
    `From ${many(reports, 'annual report', 'annual reports')} of companies on this site that file accounts in the US.`,
    ...(unusable ? [`In ${unusable} of them, sales by country could not be read.`] : []),
    'Each company decides which country a sale counts in.',
    ...(more ? [`${rows.length} of ${elsewhere.toLocaleString('en-US')} companies are listed.`] : []),
    ...(homeless ? [`${many(homeless, 'more company with sales there has', 'more companies with sales there have')} no known home country.`] : []),
    `Years ending in ${commonYear(rows)}, unless another is given.`,
  ]
}

/** The same for one measure of one company. */
export function measureNotes({ key, rows, more, unusable }: DependenceMeasure, currency: string | null): string[] {
  return [
    ...(key === 'sales' && rows.some((row) => row.key.startsWith('country:')) ? ['The company decides which country a sale counts in.'] : []),
    ...(key === 'debt' && currency ? [`Debt owed in ${currency}, the currency of its report, is not listed.`] : []),
    ...(more ? ['Only the largest are listed.'] : []),
    ...(unusable ? ['Some of its figures could not be read.'] : []),
  ]
}
