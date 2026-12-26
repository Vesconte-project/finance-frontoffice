import type { MissingCode } from '../companies/contract'
import { MISSING_WORD } from '../companies/figures'
import type { TreemapGroup } from './charts'
import type { IndicatorSources } from './indicator'
import type { MapIndustry } from './market-map'
import type { InstrumentDate } from './view'

/** The companies of a country, as its pages draw them. `country-companies-reader.ts` reads them; every word about them is here. */

/** From the country, or with a listing on one of its exchanges. */
export const LIST_SETS = ['based', 'listed'] as const
export type ListSet = (typeof LIST_SETS)[number]
export const LIST_SORTS = ['value', 'name', 'dividendYield', 'priceToEarnings', 'change'] as const
export type ListSort = (typeof LIST_SORTS)[number]
/** What is asked of the list. A `sector` of null is all of them, and an empty one is the companies without a sector. */
export type CompanyAsk = { set: ListSet; sector: string | null; sort: ListSort; page: number; /** The money of its amounts and changes; null is dollars. */ currency: string | null }
export const FIRST_PAGE: CompanyAsk = { set: 'based', sector: null, sort: 'value', page: 0, currency: null }
export const askWords = ({ set, sector, sort, page, currency }: CompanyAsk) => `set=${set}&sort=${sort}&page=${page}${sector === null ? '' : `&sector=${encodeURIComponent(sector)}`}${currency === null ? '' : `&currency=${currency}`}`

/** Those a figure is worked out from, and the others of the country. */
export type CompanyCount = { of: number; without: number }
export type CompanyFigure = CompanyCount & { value: number | null; missing: 'few_companies' | 'loss' | null }
/** Why a row has not a figure: as in the lists of companies, there is no exchange rate of that day, or this part was not read, which says nothing of the company. */
export type RowReason = MissingCode | 'no_rate' | 'not_read'
export const ROW_REASON: Record<RowReason, string> = { ...MISSING_WORD, no_rate: 'No exchange rate', not_read: 'Could not be read' }
export type CompanyRow = {
  /** The symbol of its principal listing. */
  key: string
  name: string
  /** Null for one without an address of its own. */
  href: string | null
  sector: string | null
  /** All of the company. */
  value: number | null
  /** In percent; zero is one that paid nothing. */
  dividendYield: number | null
  priceToEarnings: number | null
  /** Of a share over a year, with its dividends, in percent and in the money of the list. */
  change: number | null
  /** The day its next results are expected, which no company confirmed. Null without a reason is a calendar that has none. */
  nextResults: InstrumentDate | null
  /** Why each of those that are null is. */
  without: Readonly<Partial<Record<Exclude<ListSort, 'name'> | 'nextResults', RowReason>>>
  /** The country it is from, where that is known. */
  based: string | null
}
export type CompanyPage = {
  /** Of the copy that it comes from: pages of two copies are of two lists. Null where nobody says. */
  version: string | null
  /** Of every amount and every change: the one asked for, or dollars. */
  currency: string
  rows: readonly CompanyRow[]
  /** In all the pages of what was asked. */
  count: number
  /** In the whole set, and of those the ones without a market value. */
  all: number
  without: number
  /** Of every company there is, those that nobody can place in a country. */
  unknown: number
  /** Of the whole set, the largest first; null for the companies without one. */
  sectors: readonly (string | null)[]
}
/** Shares and yields are in percent. */
export type CountryCompanies = {
  on: InstrumentDate | null
  companies: number
  value: CompanyFigure
  largest: readonly { companies: number; share: number | null }[]
  /** `high` is where the scale of the multiple ends in the lists of companies, and `losses` how many lost money. */
  priceToProfit: CompanyFigure & { high: number | null; losses: number }
  dividendYield: CompanyFigure
  sectors: readonly { name: string | null; companies: number; of: number; share: number | null }[]
  /** The largest hundred. */
  list: CompanyPage
  sources: IndicatorSources
}

/** What is drawn of the list, and what was asked for it. */
export type DrawnList = { ask: CompanyAsk; list: CompanyPage }
/**
 * The list with the page `ask`, which came after what is drawn. Pages of two copies are never joined: the list starts
 * again from its first page or, where that one still comes from another copy, has this page alone.
 */
export async function withPage(drawn: DrawnList, ask: CompanyAsk, came: CompanyPage, read: (ask: CompanyAsk) => Promise<CompanyPage>): Promise<DrawnList & { again: boolean }> {
  if (ask.page === 0) return { ask, list: came, again: false }
  if (came.version === drawn.list.version) {
    const here = new Set(drawn.list.rows.map(({ key }) => key))
    return { ask, list: { ...came, rows: [...drawn.list.rows, ...came.rows.filter(({ key }) => !here.has(key))] }, again: false }
  }
  const start = { ...ask, page: 0 }, first = await read(start)
  return first.version === came.version ? { ask: start, list: first, again: true } : { ask, list: came, again: true }
}

export const NO_SECTOR = 'No sector'
export const FEW = 'Fewer than 5 companies'
/** Why the companies together have not a figure. */
export const whyNone = ({ missing }: CompanyFigure) => (missing === 'loss' ? MISSING_WORD.loss : FEW)

const many = (count: number) => count.toLocaleString('en-US')
const haveNoValue = (count: number) => `${count === 1 ? 'has' : 'have'} no market value`
/** Of how many companies the figures of a block are, in one sentence. */
export const countedWords = ({ of, without }: CompanyCount) => (without ? `${many(of)} companies are counted, and ${many(without)} ${haveNoValue(without)}.` : `All ${many(of)} companies are counted.`)
/** What was read of no row at all: said once, and not in each of them. */
export function unreadWords({ rows }: CompanyPage, only?: 'change'): string | null {
  const none = (['change', 'nextResults'] as const).filter((key) => (!only || key === only) && rows.length > 0 && rows.every((row) => row.without[key] === 'not_read'))
  if (!none.length) return null
  const said = none.map((key) => (key === 'change' ? 'returns' : 'next results')).join(' and ')
  return `${said[0].toUpperCase()}${said.slice(1)} could not be read this time.`
}
/** What the list cannot say, whatever the reader keeps of it. */
export const listWords = ({ all, without, unknown }: Pick<CompanyPage, 'all' | 'without' | 'unknown'>) => [
  ...(without ? [`Of all ${many(all)}, ${many(without)} ${haveNoValue(without)}.`] : []),
  ...(unknown ? [`The country of ${many(unknown)} ${unknown === 1 ? 'other' : 'others'} is not known.`] : []),
].join(' ')

/** How many of the smallest sectors a drawing may gather, where their names have no room. */
const GATHERED = [2, 3, 4, 5]
/** What rounded shares leave of others that are there. */
const LEAST = 1e-4

/**
 * The market as a map: each sector with the companies that came, and all of its others as one, so that every sector
 * has its whole part. The same for the land of the overview (`industries`) and the tiles of the companies (`groups`).
 * Null where there are too few companies for a figure.
 */
export function countryMap({ value: { value: whole }, sectors, list }: CountryCompanies): { value: number; industries: readonly MapIndustry[]; groups: readonly TreemapGroup[]; smaller: readonly TreemapGroup[] } | null {
  if (whole === null) return null
  const industries = sectors.flatMap(({ name, of, share }): MapIndustry[] => {
    if (share === null) return []
    const companies = list.rows.flatMap((row) => (row.sector === name && row.value !== null ? [{ key: row.key, name: row.name, ...(row.href ? { href: row.href } : {}), weight: (row.value / whole) * 100, ...(row.change === null ? { why: ROW_REASON[row.without.change ?? 'unavailable'] } : { change: { value: row.change, unit: 'percent', period: 'in 12 months', tone: 'price' } as const }) }] : []))
    const count = of - companies.length, weight = Math.max(LEAST, share - companies.reduce((sum, company) => sum + company.weight, 0))
    return [{ key: name ?? NO_SECTOR, name: name ?? NO_SECTOR, ...(name ? {} : { none: true as const }), weight: share, companies, ...(count > 0 ? { others: { count, weight } } : {}) }]
  })
  const groups = industries.map(({ key, name, weight, companies, others }): TreemapGroup => ({
    key, name, weight, members: [...companies.map((company) => ({ key: company.key, name: company.name, href: company.href, code: company.key, weight: company.weight, change: company.change?.value, why: company.why })), ...(others ? [{ key: `others-${key}`, name: 'Others', kind: 'rest' as const, count: others.count, weight: others.weight }] : [])],
  }))
  const smaller = GATHERED.filter((count) => count < groups.length).map((count): TreemapGroup => {
    const few = groups.slice(-count)
    return { key: 'smaller', name: 'Smaller sectors', weight: few.reduce((sum, group) => sum + group.weight, 0), members: few.flatMap(({ members }) => members).sort((a, b) => b.weight - a.weight) }
  })
  return { value: whole, industries, groups, smaller }
}
