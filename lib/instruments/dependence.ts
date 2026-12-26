import { formatInstrumentDate, formatInstrumentValue } from './format'
import type { InstrumentDate } from './view'

/**
 * What companies say in their annual reports that they depend on, from both sides: the companies that name a country, a commodity or a
 * currency, and what one company names. Every word about them is here. An amount is in its own unit, which is not the money of the instrument, and is never
 * added to another or turned into one. Only shares are compared.
 */

export type DependenceAmount = {
  value: number
  unit: string
  /** How a debt is counted. Null for what is no debt. */
  is: 'carried' | 'face' | null
  /** How many amounts the report states, of which this is one: not always the largest. */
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

/** The kinds of page that list companies. */
export type NamedKind = 'country' | 'commodity' | 'currency'
export type NamingCompany = Said & { sector: string | null; based: string | null; report: AnnualReport; /** A newer one of it could not be read. */ newer: boolean }
export type NamingCompanies = {
  by: NamedKind
  /** The largest share first, then those without one, by name. */
  rows: readonly NamingCompany[]
  /** All of them, listed or not. */
  all: number
  more: boolean
  /** Those that sell in a country and whose own nobody knows. */
  homeless: number
  /** The reports that count in the currency itself: a debt in it is then no dependence, and is not listed. */
  inOwnCurrency: number
  /** The reports that were read, and those of them whose split could not be used. */
  reports: number
  unusable: number
  /** Companies left out, whose last report is of a year too long ago. */
  old: number
  /** The past day it is read on. */
  on: InstrumentDate | null
}

export type MeasureKey = 'sales' | 'operating_profit' | 'debt'
export type MeasureState = 'stated' | 'stated_otherwise' | 'not_usable' | 'no_other_currency' | 'not_disclosed'
export type DependenceMeasure = { key: MeasureKey; state: MeasureState; rows: readonly Said[]; more: boolean; /** Some of its figures could not be read. */ unusable: boolean; /** The report has others of the same kind beside those here, with no page to name. */ others: boolean }
export type CompanyDependencies = {
  /** Null for one whose report was not read, or is too old. */
  report: AnnualReport | null
  /** The last one that was read, where it is too old for its figures to be shown. */
  old: AnnualReport | null
  /** A newer one that could not be read. */
  later: { form: string; filed: InstrumentDate; href: string | null } | null
  /** What the report counts in. A debt in it is no dependence, and is not listed. */
  currency: string | null
  measures: readonly DependenceMeasure[]
}

/** Fewer companies than this say nothing of a country, a commodity or a currency. */
const ENOUGH = 5
export const isShown = (came: NamingCompanies | null): came is NamingCompanies => came !== null && came.rows.length >= ENOUGH

export const MEASURES: Readonly<Record<MeasureKey, string>> = { sales: 'Sales', operating_profit: 'Profit', debt: 'Debt' }
/** Under the title: what a bar is a share of. A sale is where the company counts it, a profit is what the company calls one, and a debt split by currency can be a part of all of it. */
export const WHOLE: Readonly<Record<MeasureKey, string>> = { sales: 'Share of all sales', operating_profit: 'Share of profit, as the company measures it', debt: 'Share of the debt split by currency' }
/** What a measure without figures says in their place. The backend looks under the usual names of a measure, so none found is not none disclosed, and no other currency found is not all of a debt in one; and the parts of a split without a page can be anything: segments, regions, products, loans. */
export const WITHOUT: Readonly<Record<Exclude<MeasureState, 'stated'>, string>> = { stated_otherwise: 'By its own categories', not_usable: 'Could not be read', no_other_currency: 'No other currency found', not_disclosed: 'None found' }
export const TOO_OLD = 'Too old to use'
export const NO_SHARE = { reason: 'No share', detail: 'No total of the whole company in the same currency was found.' } as const

const moneyOf = ({ value, unit }: DependenceAmount) => formatInstrumentValue(value, { kind: 'money-compact', currency: unit })
const countedOf = (amount: DependenceAmount) => `${amount.is === 'carried' ? 'carried at ' : ''}${moneyOf(amount)}${amount.is === 'face' ? ' at face value' : ''}`
const oneOf = ({ of }: DependenceAmount) => (of > 1 ? [`one of ${of} amounts`] : [])
const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`
/** The amount that ranks, and what has to be read with it: "$1.84B", "One of 3 amounts, also given as €1.61B". */
export function amountParts([first, ...others]: readonly DependenceAmount[]): [amount: string, more: string | null] {
  const more = [...oneOf(first), ...others.flatMap((one) => [`also given as ${countedOf(one)}`, ...oneOf(one)])].join(', ')
  return [capital(countedOf(first)), more ? capital(more) : null]
}
/** The same in one line. */
export function amountWords(amounts: readonly DependenceAmount[]): string {
  const [amount, more] = amountParts(amounts)
  return more ? `${amount}, ${more[0].toLowerCase()}${more.slice(1)}` : amount
}

export const reportWords = ({ period }: AnnualReport) => `Year to ${formatInstrumentDate(period)}`
export const sectorsOf = (rows: readonly NamingCompany[]) => [...new Set(rows.flatMap(({ sector }) => sector ?? []))].sort()

const COUNTED_WHERE = 'where a sale counts, for example where the customer is or where it produces.'
const many = (count: number, one: string, more: string) => `${count.toLocaleString('en-US')} ${count === 1 ? one : more}`
/** What a company's figures count, and that a newer report has others. */
export const rowNote = ({ note, newer }: NamingCompany) => [note, newer && 'A newer report could not be read'].filter(Boolean).join('. ') || null

/**
 * What a list ranks by on each kind of page, and the words that differ. `split` is the table of a report that the shares come from. A company
 * sells a commodity: whether it earns from the price or makes the thing itself is not said. An amount of debt is in its own unit, so no
 * heading names a currency for it.
 */
export const LISTS: Readonly<Record<NamedKind, { measure: MeasureKey; split: string; table: string; says: string; share: string; amount: string; /** On a past day before any said so. */ none?: string }>> = {
  country: { measure: 'sales', split: 'sales/country', table: 'sales by country', says: 'Share of sales each company counts in the country', share: 'Share of sales', amount: 'Sales counted there', none: 'No foreign company had named the country in its sales by then.' },
  commodity: { measure: 'sales', split: 'sales/product', table: 'sales by product', says: 'Share of each company’s sales', share: 'Share of sales', amount: 'Amount sold' },
  currency: { measure: 'debt', split: 'debt/debt', table: 'debt by currency', says: 'Share of the debt each company splits by currency', share: 'Share of debt', amount: 'Amount owed' },
}

/** What has to be known to read them, once for all. `money` is what a currency is called: "euros". */
export function listNotes({ by, rows, all, more, homeless, inOwnCurrency, reports, unusable, old }: NamingCompanies, money = 'this currency'): string[] {
  return [
    `From ${many(reports, 'annual report', 'annual reports')} of companies on this site that file accounts in the US.`,
    ...(unusable ? [`In ${unusable} of them, ${LISTS[by].table} could not be read.`] : []),
    ...(old ? [`The last readable report of ${many(old, 'more company', 'more companies')} is too old to use.`] : []),
    ...(by === 'country' ? [`Each company decides ${COUNTED_WHERE}`] : by === 'commodity' ? ['A company can sell what it bought from others.'] : []),
    ...(inOwnCurrency ? [`${many(inOwnCurrency, 'company reports', 'companies report')} in ${money}, and debt in ${money} is not listed for ${inOwnCurrency === 1 ? 'it' : 'them'}.`] : []),
    ...(more ? [`${rows.length} of ${all.toLocaleString('en-US')} companies are listed.`] : []),
    ...(homeless ? [`${many(homeless, 'more company that counts sales there has', 'more companies that count sales there have')} no known home country.`] : []),
  ]
}

/** The same for one measure of one company. */
export function measureNotes({ key, rows, more, unusable, others }: DependenceMeasure, currency: string | null): string[] {
  return [
    ...(key === 'sales' && rows.some((row) => row.key.startsWith('country:')) ? [`The company decides ${COUNTED_WHERE}`] : []),
    ...(key === 'debt' && currency ? [`Debt owed in ${currency}, the currency of its report, is not listed.`] : []),
    ...(more ? ['Only the largest are listed.'] : []),
    ...(others ? [`Other ${key === 'debt' ? 'currencies' : rows.some((row) => row.key.startsWith('country:')) ? 'places' : 'parts'} in the report are not listed.`] : []),
    ...(unusable ? ['Some of its figures could not be read.'] : []),
  ]
}
