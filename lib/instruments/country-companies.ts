import type { MissingCode } from '../companies/contract'
import { MISSING_WORD } from '../companies/figures'
import type { TreemapGroup } from './charts'
import { formatInstrumentDate } from './format'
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
export type CompanyAsk = { set: ListSet; sector: string | null; sort: ListSort; page: number; /** The money of its amounts and changes; null is dollars. */ currency: string | null; /** Only of a page of government bonds: the maturity that those of the list are above. */ over?: string }
export const FIRST_PAGE: CompanyAsk = { set: 'based', sector: null, sort: 'value', page: 0, currency: null }
export const askWords = ({ set, sector, sort, page, currency, over }: CompanyAsk) => `set=${set}&sort=${sort}&page=${page}${sector === null ? '' : `&sector=${encodeURIComponent(sector)}`}${currency === null ? '' : `&currency=${currency}`}${over === undefined ? '' : `&over=${over}`}`

/** Why a row has not a figure: as in the lists of companies, there is no exchange rate of that day, or this part was not read, which says nothing of the company. */
export type RowReason = MissingCode | 'no_rate' | 'not_read'
export const ROW_REASON: Record<RowReason, string> = { ...MISSING_WORD, no_rate: 'No exchange rate', not_read: 'Could not be read' }
/** How many companies have not a figure, by the reason, as the backend counts them. */
export type Lacking = Readonly<Partial<Record<RowReason, number>>>
/** Those a figure is worked out from, and the others of the country. */
export type CompanyCount = { of: number; without: Lacking }
export type CompanyFigure = CompanyCount & { value: number | null; missing: 'few_companies' | 'loss' | null }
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
  /** "since Apr 12, 2001", where that year does not start when it should. */
  late?: string
  /** The day its next results are expected, which no company confirmed. Null without a reason is a calendar that has none. */
  nextResults: InstrumentDate | null
  /** Why each of those that are null is. */
  without: Readonly<Partial<Record<Exclude<ListSort, 'name'> | 'nextResults', RowReason>>>
  /** The country it is from, where that is known. */
  based: string | null
}
/** What the map draws of a company. */
export type MapRow = Pick<CompanyRow, 'key' | 'name' | 'href' | 'sector' | 'value' | 'change' | 'late'> & { without: Pick<CompanyRow['without'], 'change'> }
export type CompanyPage<Row = CompanyRow> = {
  /** Of the copy that it comes from: pages of two copies are of two lists. Null where nobody says. */
  version: string | null
  /** Of every amount and every change: the one asked for, or dollars. */
  currency: string
  rows: readonly Row[]
  /** In all the pages of what was asked. */
  count: number
  /** In the whole set, and of those the ones without a market value. */
  all: number
  without: Lacking
  /** Of every company there is, those nobody knows the country of: where it is from or, of the listed, where its exchange is. */
  unknown: number
  /** Of the whole set, the largest first; null for the companies without one. */
  sectors: readonly (string | null)[]
}
/** Shares and yields are in percent. */
export type CountryCompanies<Row = CompanyRow> = {
  /** Nine in ten of the market values are of this day or a later one. */
  on: InstrumentDate | null
  companies: number
  value: CompanyFigure
  largest: readonly { companies: number; share: number | null }[]
  /** `high` is where the scale of the multiple ends in the lists of companies, and `losses` how many lost money. */
  priceToProfit: CompanyFigure & { high: number | null; losses: number }
  dividendYield: CompanyFigure
  sectors: readonly { name: string | null; companies: number; of: number; share: number | null }[]
  /** The largest hundred. */
  list: CompanyPage<Row>
  sources: IndicatorSources
}

/** One answer: the list of one sector, which is empty where the country has none of it, and how many companies the country has. `opens` is what the list was asked for. */
export type CompaniesIn = Pick<CountryCompanies, 'companies' | 'sectors' | 'list' | 'sources'> & { opens: CompanyAsk }
/** What the list of all companies is drawn from: with `opens` it is what the address names, without it all of them. `missed`: the one of the address did not come, or is empty. */
export type ListIn = Pick<CountryCompanies, 'list'> & Partial<Pick<CompaniesIn, 'opens'>> & { missed?: true }
export const LIST_MISSED = 'The list in the address could not be shown. These are all the companies based here.'
/** A sector as a choice and as the address have it: all of them, or those without one, have a word of their own. */
const EVERY = 'every', WITHOUT = 'none'
export const sectorKey = (sector: string | null) => (sector === null ? EVERY : sector || WITHOUT)
export const sectorOf = (key: string | undefined) => (!key || key === EVERY ? null : key === WITHOUT ? '' : key)

/** A list of companies that comes a page at a time. */
export type PagedList = { version: string | null; count: number; rows: readonly { key: string }[] }
/** What is drawn of the list, and what was asked for it. */
export type DrawnList<Ask = CompanyAsk, List = CompanyPage> = { ask: Ask; list: List }
/**
 * The list with the page `ask`, which came after what is drawn. Pages of two copies are never joined: the list starts
 * again from its first page or, where that one still comes from another copy, has this page alone.
 */
export async function withPage<Ask extends { page: number }, List extends PagedList>(drawn: DrawnList<Ask, List>, ask: Ask, came: List, read: (ask: Ask) => Promise<List>): Promise<DrawnList<Ask, List> & { again: boolean }> {
  if (ask.page === 0) return { ask, list: came, again: false }
  if (came.version === drawn.list.version) {
    const here = new Set(drawn.list.rows.map(({ key }) => key))
    return { ask, list: { ...came, rows: [...drawn.list.rows, ...came.rows.filter(({ key }) => !here.has(key))] }, again: false }
  }
  const start = { ...ask, page: 0 }, first = await read(start)
  return first.version === came.version ? { ask: start, list: first, again: true } : { ask, list: came, again: true }
}

export const NO_SECTOR = 'No sector'
/** The least companies that a figure of a country is worked out from. */
export const LEAST_OF = 5
const all = (without: Lacking) => Object.values(without).reduce((sum, some) => sum + some, 0)
/** How many are without a figure, whatever the reason. */
export const lackingOf = ({ without }: CompanyCount) => all(without)
/** Why `least` companies are not there to work it out from: the country has fewer, their money has no rate, or too few have the figure. */
export function whyFew({ of, without }: CompanyCount, companies: number, least = LEAST_OF, few = 'Too few with the figure'): string {
  if (companies < least) return `Fewer than ${least} companies`
  return without.no_rate && of + without.no_rate >= least ? ROW_REASON.no_rate : few
}
/** Why the companies together have not a figure. */
export const whyNone = (figure: CompanyFigure, companies: number) => (figure.missing === 'loss' ? MISSING_WORD.loss : whyFew(figure, companies))

const many = (count: number) => count.toLocaleString('en-US')
/** The companies without a market value, and those that have one and no exchange rate for it: "20 have no market value and 3 no exchange rate". */
export function lackingWords(without: Lacking, more = ''): string | null {
  const rate = without.no_rate ?? 0, none = all(without) - rate, have = (count: number) => `${many(count)}${more} ${count === 1 ? 'has' : 'have'} no`
  if (none && rate) return `${have(none)} market value and ${many(rate)} no exchange rate`
  return none ? `${have(none)} market value` : rate ? `${have(rate)} exchange rate` : null
}
/** Of how many companies the figures of a block are, in one sentence. */
export function countedWords({ of, without }: CompanyCount): string {
  const lacking = lackingWords(without)
  return lacking ? `${many(of)} companies are counted, and ${lacking}.` : `All ${many(of)} companies are counted.`
}
/** The day of the market values, which is not the day of every one of them. */
export const daysWords = (on: InstrumentDate) => `9 in 10 values from ${formatInstrumentDate(on)} or later`

type LeftKey = 'change' | 'nextResults'
const LEFT: Record<LeftKey, { name: string; none: string; mixed: string }> = {
  change: { name: 'returns', none: 'No returns are known.', mixed: 'None of these companies has a return to show.' },
  nextResults: { name: 'next results', none: 'The calendar has no next results.', mixed: 'None of these companies has next results to show.' },
}
/** Why the columns `keys` are not drawn, said once and not in each row: a reason only where it is that of every row. An answer without a version is of a backend that never had them. */
export function leftWords({ rows, version }: { version: string | null; rows: readonly (Partial<Record<LeftKey, unknown>> & { without: Partial<Record<LeftKey, RowReason>> })[] }, keys: readonly LeftKey[]): string | null {
  const gone = version === null || !rows.length ? [] : keys.filter((key) => rows.every((row) => row[key] === null))
  const because = (reason: RowReason) => gone.filter((key) => rows.every((row) => row.without[key] === reason))
  const unread = because('not_read'), unrated = because('no_rate'), said = unread.map((key) => LEFT[key].name).join(' and ')
  return [
    ...(said ? [`${said[0].toUpperCase()}${said.slice(1)} could not be read this time.`] : []),
    ...(unrated.length ? ['Returns need an exchange rate that is missing.'] : []),
    ...gone.filter((key) => !unread.includes(key) && !unrated.includes(key)).map((key) => LEFT[key][rows.some(({ without }) => without[key] === 'not_read' || without[key] === 'no_rate') ? 'mixed' : 'none']),
  ].join(' ') || null
}
/** What the list cannot say, whatever the reader keeps of it. */
export function listWords({ all: whole, without, unknown }: Pick<CompanyPage, 'all' | 'without' | 'unknown'>, set: ListSet): string {
  const lacking = lackingWords(without), others = `${many(unknown)} other ${unknown === 1 ? 'company' : 'companies'} on this site ${unknown === 1 ? 'is' : 'are'}`
  return [...(lacking ? [`Of all ${many(whole)}, ${lacking}.`] : []), ...(unknown ? [set === 'based' ? `We do not know where ${others} from.` : `We do not know in which country ${others} listed.`] : [])].join(' ')
}

/** The companies with what the overview draws of them: the rest of a row is the list's. */
export const overviewOf = (came: CountryCompanies): CountryCompanies<MapRow> => ({ ...came, list: { ...came.list, rows: came.list.rows.map(({ key, name, href, sector, value, change, late, without }) => ({ key, name, href, sector, value, change, ...(late ? { late } : {}), without: without.change ? { change: without.change } : {} })) } })

/** How many of the smallest sectors a drawing may gather, where their names have no room. */
const GATHERED = [2, 3, 4, 5]
/** What rounded shares leave of others that are there. */
const LEAST = 1e-4

/**
 * The market as a map: each sector with the companies that came, and all of its others as one, so that every sector
 * has its whole part. The same for the land of the overview (`industries`) and the tiles of the companies (`groups`).
 * Null where there are too few companies for a figure.
 */
export function countryMap({ value: { value: whole }, sectors, list }: CountryCompanies<MapRow>): { value: number; industries: readonly MapIndustry[]; groups: readonly TreemapGroup[]; smaller: readonly TreemapGroup[] } | null {
  if (whole === null) return null
  const industries = sectors.flatMap(({ name, of, share }): MapIndustry[] => {
    if (share === null) return []
    const companies = list.rows.flatMap((row) => (row.sector === name && row.value !== null ? [{ key: row.key, name: row.name, ...(row.href ? { href: row.href } : {}), weight: (row.value / whole) * 100, ...(row.change === null ? { why: ROW_REASON[row.without.change ?? 'unavailable'] } : { change: { value: row.change, unit: 'percent', period: 'in 12 months', ...(row.late ? { late: row.late } : {}), tone: 'price' } as const }) }] : []))
    const count = of - companies.length, weight = Math.max(LEAST, share - companies.reduce((sum, company) => sum + company.weight, 0))
    return [{ key: name ?? NO_SECTOR, name: name ?? NO_SECTOR, ...(name ? {} : { none: true as const }), weight: share, companies, ...(count > 0 ? { others: { count, weight } } : {}) }]
  })
  const groups = industries.map(({ key, name, weight, companies, others }): TreemapGroup => ({
    key, name, weight, members: [...companies.map((company) => ({ key: company.key, name: company.name, href: company.href, code: company.key, weight: company.weight, change: company.change?.value, ...(company.change?.late ? { late: company.change.late } : {}), why: company.why })), ...(others ? [{ key: `others-${key}`, name: 'Others', kind: 'rest' as const, count: others.count, weight: others.weight }] : [])],
  }))
  const smaller = GATHERED.filter((count) => count < groups.length).map((count): TreemapGroup => {
    const few = groups.slice(-count)
    return { key: 'smaller', name: 'Smaller sectors', weight: few.reduce((sum, group) => sum + group.weight, 0), members: few.flatMap(({ members }) => members).sort((a, b) => b.weight - a.weight) }
  })
  return { value: whole, industries, groups, smaller }
}
