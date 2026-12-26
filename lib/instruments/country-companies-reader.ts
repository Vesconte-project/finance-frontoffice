import 'server-only'
import { MISSING_CODES, type MissingCode } from '../companies/contract'
import { count, day, each, headOf, maybe, number, object, oneOf, orNull, refuse, words, type Raw, type Read } from './contract'
import { FIRST_PAGE, lackingOf, LIST_SETS, type CompanyAsk, type CompanyFigure, type CompanyPage, type CompanyRow, type CountryCompanies, type RowReason } from './country-companies'
import { countryNamed } from './dependence-reader'
import type { IndicatorSources } from './indicator'

/** The one file that knows how the backend speaks of the companies of a country: `/market-companies`. An answer of another shape is refused whole. */

const KIND = 'country', LARGEST = [1, 5, 10], VALUES = ['value', 'dividendYield', 'priceToEarnings'] as const
const ADDRESS = /^[A-Z0-9][A-Z0-9.^=-]*$/
const PUBLISHERS = { filings: 'Source: company filings.', yahoo: 'Source: Yahoo Finance.' }
/** Of a fraction, with the digits that were sent. */
const percent = (share: number) => Number((share * 100).toPrecision(6))
const part: Read<number> = (value, where) => { const share = number(value, where); return share >= 0 && share <= 1 ? percent(share) : refuse(where) }
const positive: Read<number> = (value, where) => { const amount = number(value, where); return amount > 0 ? amount : refuse(where) }
const yielded: Read<number> = (value, where) => { const share = number(value, where); return share >= 0 ? percent(share) : refuse(where) }

/** A reason that is sent before it has words here is one of ours to add: the reader is told that the figure is not available. */
const reasonOf: Read<RowReason> = (value, where) => {
  const code = words(value, where)
  if (code === 'no_rate' || code === 'not_read') return code
  if (MISSING_CODES.includes(code as MissingCode)) return code as MissingCode
  console.error('[country]', `No words for the reason «${code}»`)
  return 'unavailable'
}

/** Those with the figure and those without, by the reason, are all the companies there are. */
function figureOf(value: unknown, where: string, all: number, read: Read<number>, lost = false): CompanyFigure {
  const raw = object(value, where), of = count(raw.of, `${where}.of`), without: Partial<Record<RowReason, number>> = {}
  for (const [reason, some] of Object.entries(object(raw.without, `${where}.without`))) { const known = reasonOf(reason, `${where}.without`); without[known] = (without[known] ?? 0) + count(some, `${where}.without.${reason}`) }
  const missing = orNull(lost ? oneOf('few_companies', 'loss') : oneOf('few_companies'))(raw.missing, `${where}.missing`), figure = orNull(read)(raw.value, `${where}.value`)
  return of + lackingOf({ of, without }) === all && (figure === null) === (missing !== null) ? { value: figure, of, without, missing } : refuse(where)
}

const returned: Read<number> = (value, where) => { const raw = object(value, where); oneOf('percent')(raw.unit, `${where}.unit`); oneOf('payouts')(raw.basis, `${where}.basis`); return number(raw.value, `${where}.value`) }
const rowOf: Read<CompanyRow> = (value, where) => {
  const raw = object(value, where), key = words(raw.symbol, `${where}.symbol`), said = object(raw.without, `${where}.without`), home = orNull(object)(raw.home, `${where}.home`)
  const figures = { value: orNull(positive)(raw.value, `${where}.value`), dividendYield: orNull(yielded)(raw.dividendYield, `${where}.dividendYield`), priceToEarnings: orNull(positive)(raw.priceToEarnings, `${where}.priceToEarnings`) }
  const without = Object.fromEntries(VALUES.flatMap((one) => ((figures[one] === null) !== Object.hasOwn(said, one) ? refuse(`${where}.without.${one}`) : figures[one] === null ? [[one, reasonOf(said[one], `${where}.without.${one}`)]] : [])))
  // A backend can be without the returns and the days: a row then has none, and no reason of its own.
  const change = maybe(returned)(raw.change, `${where}.change`), none = change === null ? { change: said.change === undefined ? 'unavailable' as const : reasonOf(said.change, `${where}.without.change`) } : {}
  const nextResults = maybe(day)(raw.nextResults, `${where}.nextResults`), undated = nextResults === null && said.nextResults !== undefined ? { nextResults: reasonOf(said.nextResults, `${where}.without.nextResults`) } : {}
  return { key, name: words(raw.name, `${where}.name`), href: ADDRESS.test(key) ? `/stocks/${encodeURIComponent(key)}` : null, sector: orNull(words)(raw.sector, `${where}.sector`), ...figures, change, nextResults, without: { ...without, ...none, ...undated }, based: home && countryNamed(words(home.country, `${where}.home.country`)) }
}

/** The head of an answer, and all that is said of the whole set. Null for what has no companies of its own. */
function wholeOf(payload: unknown, id: string, { set, currency }: Pick<CompanyAsk, 'set' | 'currency'>) {
  const { raw } = headOf(payload, id, KIND), missing = orNull(oneOf('not_of_this_kind', 'no_companies'))(raw.missing, 'missing')
  const money = oneOf('USD', currency ?? 'USD')(raw.currency, 'currency')
  if (oneOf(...LIST_SETS)(raw.set, 'set') !== set) refuse('set')
  if (missing === 'not_of_this_kind') return null
  const companies = count(raw.companies, 'companies'), value = figureOf(raw.value, 'value', companies, positive)
  if ((companies === 0) !== (missing === 'no_companies')) refuse('companies')
  const sectors = each((item, where) => {
    const one = object(item, where), sector = { name: orNull(words)(one.name, `${where}.name`), companies: count(one.companies, `${where}.companies`), of: count(one.of, `${where}.of`), share: orNull(part)(one.share, `${where}.share`) }
    return sector.of <= sector.companies && (sector.share === null) === (value.value === null || sector.of === 0) ? sector : refuse(where)
  })(raw.sectors, 'sectors')
  if (new Set(sectors.map(({ name }) => name)).size !== sectors.length || sectors.reduce((sum, sector) => sum + sector.companies, 0) !== companies) refuse('sectors')
  return { raw, money, companies, value, sectors, unknown: count(raw.countryUnknown, 'countryUnknown'), version: maybe(words)(raw.version, 'version') }
}

function pageOf({ raw, money, companies, value, sectors, unknown, version }: NonNullable<ReturnType<typeof wholeOf>>, asked: CompanyAsk): CompanyPage {
  const list: Raw = object(raw.list, 'list'), sector = orNull((sent, where) => (sent === '' ? '' : words(sent, where)))(list.sector, 'list.sector')
  if (list.sort !== asked.sort || list.page !== asked.page || sector !== asked.sector) refuse('list')
  const rows = each(rowOf)(list.rows, 'list.rows'), all = count(list.count, 'list.count')
  if (new Set(rows.map(({ key }) => key)).size !== rows.length || rows.length > all) refuse('list.rows')
  const by = asked.sort
  if (by !== 'name' && rows.some((row, index) => index > 0 && (rows[index - 1][by] ?? -Infinity) < (row[by] ?? -Infinity))) refuse('list.rows')
  return { version, currency: money, rows, count: all, all: companies, without: value.without, unknown, sectors: sectors.map(({ name }) => name) }
}

/** One page of the list. A set without companies has a page without rows. */
export function readCompanyPage(payload: unknown, id: string, asked: CompanyAsk): CompanyPage {
  return pageOf(wholeOf(payload, id, asked) ?? refuse('missing'), asked)
}

/** The companies based in a country, with the first page of them. Null where there are none, and for what is no country with companies of its own. */
export function readCountryCompanies(payload: unknown, id: string, currency: string | null = null): CountryCompanies | null {
  const asked = { ...FIRST_PAGE, currency }, whole = wholeOf(payload, id, asked)
  if (!whole?.companies) return null
  const { raw, companies, value, sectors } = whole, earned = object(raw.priceToProfit, 'priceToProfit')
  const largest = each((item, where) => { const one = object(item, where); return { companies: count(one.companies, `${where}.companies`), share: orNull(part)(one.share, `${where}.share`) } })(raw.largest, 'largest')
  if (largest.map((one) => one.companies).join() !== LARGEST.join()) refuse('largest')
  for (const [index, { companies: size, share }] of largest.entries()) if ((share === null) !== (value.value === null || value.of < size) || (index > 0 && share !== null && share < largest[index - 1].share!)) refuse('largest')
  const sources: IndicatorSources = each(oneOf('filings', 'yahoo'))(raw.sources, 'sources').map((source) => ({ words: PUBLISHERS[source], figures: ['Companies'], ours: ['Companies'] }))
  return {
    on: orNull(day)(raw.asOf, 'asOf'), companies, value, largest, sectors, sources,
    priceToProfit: { ...figureOf(raw.priceToProfit, 'priceToProfit', companies, positive, true), high: maybe(positive)(earned.high, 'priceToProfit.high'), losses: count(earned.losses, 'priceToProfit.losses') }, dividendYield: figureOf(raw.dividendYield, 'dividendYield', companies, yielded),
    list: pageOf(whole, asked),
  }
}
