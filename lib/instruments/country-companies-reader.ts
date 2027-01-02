import 'server-only'
import { MISSING_CODES, type MissingCode } from '../companies/contract'
import { count, day, each, headOf, lateIn, maybe, number, object, oneOf, orNull, refuse, words, type Raw, type Read } from './contract'
import { firstAbove, type AboveBonds, type CompaniesAbove, type YieldStep } from './above-bonds'
import { FIRST_PAGE, lackingOf, LEAST_OF, LIST_SETS, type CompaniesIn, type CompanyAsk, type CompanyCount, type CompanyFigure, type CompanyPage, type CompanyRow, type CountryCompanies, type RowReason } from './country-companies'
import { countryNamed } from './dependence-reader'
import type { IndicatorSources } from './indicator'
import type { ProfitYields } from './profit-yields'
import { companyHref } from './href'

/** The one file that knows how the backend speaks of the companies of a country, and of those beside the yield of its bonds: `/market-companies`. An answer of another shape is refused whole. */

const LARGEST = [1, 5, 10], VALUES = ['value', 'dividendYield', 'priceToEarnings'] as const
const ADDRESS = /^[A-Z0-9][A-Z0-9.^=-]*$/
const PUBLISHERS: Readonly<Record<string, string>> = { filings: 'company filings', yahoo: 'Yahoo Finance' }
/** Any other source comes with its name. */
export const publisherWords = (source: string) => `Source: ${Object.hasOwn(PUBLISHERS, source) ? PUBLISHERS[source] : source}.`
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
function countOf(raw: Raw, where: string, all: number): CompanyCount {
  const of = count(raw.of, `${where}.of`), without: Partial<Record<RowReason, number>> = {}
  for (const [reason, some] of Object.entries(object(raw.without, `${where}.without`))) { const known = reasonOf(reason, `${where}.without`); without[known] = (without[known] ?? 0) + count(some, `${where}.without.${reason}`) }
  return of + lackingOf({ of, without }) === all ? { of, without } : refuse(where)
}
function figureOf(value: unknown, where: string, all: number, read: Read<number>, lost = false): CompanyFigure {
  const raw = object(value, where), counted = countOf(raw, where, all)
  const missing = orNull(lost ? oneOf('few_companies', 'loss') : oneOf('few_companies'))(raw.missing, `${where}.missing`), figure = orNull(read)(raw.value, `${where}.value`)
  return (figure === null) === (missing !== null) ? { value: figure, ...counted, missing } : refuse(where)
}

const returned = (value: unknown, where: string): { change: number; late?: string } => { const raw = object(value, where); oneOf('percent')(raw.unit, `${where}.unit`); oneOf('payouts')(raw.basis, `${where}.basis`); return { change: number(raw.value, `${where}.value`), ...lateIn('1Y', day(raw.from, `${where}.from`), day(raw.to, `${where}.to`)) } }
const rowOf: Read<CompanyRow> = (value, where) => {
  const raw = object(value, where), key = words(raw.symbol, `${where}.symbol`), said = object(raw.without, `${where}.without`), home = orNull(object)(raw.home, `${where}.home`)
  const figures = { value: orNull(positive)(raw.value, `${where}.value`), dividendYield: orNull(yielded)(raw.dividendYield, `${where}.dividendYield`), priceToEarnings: orNull(positive)(raw.priceToEarnings, `${where}.priceToEarnings`) }
  const without = Object.fromEntries(VALUES.flatMap((one) => ((figures[one] === null) !== Object.hasOwn(said, one) ? refuse(`${where}.without.${one}`) : figures[one] === null ? [[one, reasonOf(said[one], `${where}.without.${one}`)]] : [])))
  // A backend can be without the returns and the days: a row then has none, and no reason of its own.
  const change = maybe(returned)(raw.change, `${where}.change`), none = change === null ? { change: said.change === undefined ? 'unavailable' as const : reasonOf(said.change, `${where}.without.change`) } : {}
  const nextResults = maybe(day)(raw.nextResults, `${where}.nextResults`), undated = nextResults === null && said.nextResults !== undefined ? { nextResults: reasonOf(said.nextResults, `${where}.without.nextResults`) } : {}
  return { key, name: words(raw.name, `${where}.name`), href: ADDRESS.test(key) ? companyHref(key) : null, sector: orNull(words)(raw.sector, `${where}.sector`), ...figures, change: null, ...change, nextResults, without: { ...without, ...none, ...undated }, based: home && countryNamed(words(home.country, `${where}.home.country`)) }
}

/** The head of an answer, and all that is said of the whole set. Null for what has no companies of its own. */
function wholeOf(payload: unknown, id: string, { set, currency }: Pick<CompanyAsk, 'set' | 'currency'>) {
  const { raw } = headOf(payload, id, oneOf('country', 'yields')(id.split(':')[0], 'instrument.id')), missing = orNull(oneOf('not_of_this_kind', 'not_here', 'no_companies'))(raw.missing, 'missing')
  const money = oneOf('USD', currency ?? 'USD')(raw.currency, 'currency')
  if (oneOf(...LIST_SETS)(raw.set, 'set') !== set) refuse('set')
  if (missing === 'not_of_this_kind' || missing === 'not_here') return null
  const companies = count(raw.companies, 'companies'), value = figureOf(raw.value, 'value', companies, positive)
  if ((companies === 0) !== (missing === 'no_companies')) refuse('companies')
  const sectors = each((item, where) => {
    const one = object(item, where), sector = { name: orNull(words)(one.name, `${where}.name`), companies: count(one.companies, `${where}.companies`), of: count(one.of, `${where}.of`), share: orNull(part)(one.share, `${where}.share`) }
    return sector.of <= sector.companies && (sector.share === null) === (value.value === null || sector.of === 0) ? sector : refuse(where)
  })(raw.sectors, 'sectors')
  if (new Set(sectors.map(({ name }) => name)).size !== sectors.length || sectors.reduce((sum, sector) => sum + sector.companies, 0) !== companies) refuse('sectors')
  return { raw, money, companies, value, sectors, unknown: count(raw.countryUnknown, 'countryUnknown'), version: maybe(words)(raw.version, 'version') }
}

/** The bars of all `of` that have a figure, and none where they are too few. `above` is how many of them are above `value`: those of the bars above it, and at most all of the bar it falls in. */
function barsOf(value: unknown, where: string, of: number, few: boolean, line: number | null, above: number | null): readonly YieldStep[] {
  const steps = each((item, at) => { const one = object(item, at); return { from: number(one.from, `${at}.from`), to: orNull(number)(one.to, `${at}.to`), companies: count(one.companies, `${at}.companies`) } })(value, where)
  const sum = (held: readonly YieldStep[]) => held.reduce((total, { companies }) => total + companies, 0)
  if (few ? steps.length : steps.length < 2) refuse(where)
  if (steps.some(({ from, to }, index) => (index === steps.length - 1 ? to !== null : to === null || to <= from || to !== steps[index + 1].from))) refuse(where)
  if (steps.length && sum(steps) !== of) refuse(where)
  if (line !== null && above !== null && (above < sum(steps.filter(({ from }) => from > line)) || above > sum(steps.filter(({ to }) => to === null || to > line)))) refuse(where)
  return steps
}

/** What the companies stand beside: one yield of the bonds. The bars hold all that have a dividend yield. */
function overOf(value: unknown, all: number, line: string): AboveBonds {
  const raw = object(value, 'over'), counted = countOf(raw, 'over', all), missing = orNull(oneOf('few_companies', 'no_yield'))(raw.missing, 'over.missing'), paidNothing = count(raw.paidNothing, 'over.paidNothing')
  const over = { line: oneOf(line)(raw.line, 'over.line'), value: orNull(number)(raw.value, 'over.value'), date: orNull(day)(raw.date, 'over.date'), companies: orNull(count)(raw.companies, 'over.companies') }
  if ((over.value === null) !== (missing === 'no_yield') || (over.date === null) !== (over.value === null) || (over.companies === null) !== (missing !== null) || (over.companies ?? 0) > counted.of || paidNothing > counted.of) refuse('over')
  // Without a yield to compare with nobody says whether they are also too few.
  const steps = barsOf(raw.bins, 'over.bins', counted.of, missing === 'few_companies' || (missing === 'no_yield' && counted.of < LEAST_OF), over.value, over.companies)
  if (steps.length && steps[0].companies < paidNothing) refuse('over.bins')
  return { ...over, ...counted, missing, paidNothing, steps }
}

/** Their profits over the price, beside the same yield. The losses are known, so they are among those counted and never among the reasons. */
function profitsOf(value: unknown, all: number, over: AboveBonds): ProfitYields {
  const raw = object(value, 'profitYields'), losses = count(raw.losses, 'profitYields.losses'), counted = countOf(raw, 'profitYields', all - losses), known = counted.of + losses, few = known < LEAST_OF
  const missing = orNull(oneOf('few_companies', 'no_yield'))(raw.missing, 'profitYields.missing'), companies = orNull(count)(raw.companies, 'profitYields.companies'), middle = orNull(positive)(raw.middle, 'profitYields.middle')
  if (counted.without.loss !== undefined || missing !== (over.value === null ? 'no_yield' : few ? 'few_companies' : null) || (companies === null) !== (missing !== null) || (companies ?? 0) > counted.of) refuse('profitYields')
  if ((middle === null) !== (few || losses * 2 >= known)) refuse('profitYields.middle')
  return { ...counted, losses, middle, companies, missing, steps: barsOf(raw.bins, 'profitYields.bins', counted.of, few, over.value, companies) }
}

function pageOf({ raw, money, companies, value, sectors, unknown, version }: NonNullable<ReturnType<typeof wholeOf>>, asked: CompanyAsk): CompanyPage {
  const list: Raw = object(raw.list, 'list'), sector = orNull((sent, where) => (sent === '' ? '' : words(sent, where)))(list.sector, 'list.sector')
  if (list.sort !== asked.sort || list.page !== asked.page || sector !== asked.sector) refuse('list')
  const rows = each(rowOf)(list.rows, 'list.rows'), all = count(list.count, 'list.count')
  if (new Set(rows.map(({ key }) => key)).size !== rows.length || rows.length > all) refuse('list.rows')
  const by = asked.sort
  if (by !== 'name' && rows.some((row, index) => index > 0 && (rows[index - 1][by] ?? -Infinity) < (row[by] ?? -Infinity))) refuse('list.rows')
  // Beside bonds, a page of the list has the companies above their yield alone.
  const over = asked.over === undefined ? null : overOf(raw.over, companies, asked.over)
  if (over && (all > (over.companies ?? companies) || (sector === null && over.companies !== null && all !== over.companies) || (over.value !== null && rows.some(({ dividendYield }) => dividendYield === null || dividendYield <= over.value!)))) refuse('list')
  return { version, currency: money, rows, count: all, all: companies, without: value.without, unknown, sectors: sectors.map(({ name }) => name) }
}

const sourcesOf = (raw: Raw): IndicatorSources => each(words)(raw.sources, 'sources').map((source) => ({ words: publisherWords(source), figures: ['Companies'], ours: ['Companies'] }))

/** One page of the list. A set without companies has a page without rows. */
export function readCompanyPage(payload: unknown, id: string, asked: CompanyAsk): CompanyPage {
  return pageOf(wholeOf(payload, id, asked) ?? refuse('missing'), asked)
}

/** The list of one sector, and how many companies the country has. A country without any has an empty one; null is only for what has no companies of its own. */
export function readCompaniesIn(payload: unknown, id: string, asked: CompanyAsk): CompaniesIn | null {
  const whole = wholeOf(payload, id, asked)
  return whole && { companies: whole.companies, sectors: whole.sectors, sources: sourcesOf(whole.raw), opens: asked, list: pageOf(whole, asked) }
}

/** The companies based in a country, with the first page of them. Null where there are none, and for what is no country with companies of its own. */
export function readCountryCompanies(payload: unknown, id: string, currency: string | null = null): CountryCompanies | null {
  const asked = { ...FIRST_PAGE, currency }, whole = wholeOf(payload, id, asked)
  if (!whole?.companies) return null
  const { raw, companies, value, sectors } = whole, earned = object(raw.priceToProfit, 'priceToProfit')
  const largest = each((item, where) => { const one = object(item, where); return { companies: count(one.companies, `${where}.companies`), share: orNull(part)(one.share, `${where}.share`) } })(raw.largest, 'largest')
  if (largest.map((one) => one.companies).join() !== LARGEST.join()) refuse('largest')
  for (const [index, { companies: size, share }] of largest.entries()) if ((share === null) !== (value.value === null || value.of < size) || (index > 0 && share !== null && share < largest[index - 1].share!)) refuse('largest')
  return {
    on: orNull(day)(raw.asOf, 'asOf'), companies, value, largest, sectors, sources: sourcesOf(raw),
    priceToProfit: { ...figureOf(raw.priceToProfit, 'priceToProfit', companies, positive, true), high: maybe(positive)(earned.high, 'priceToProfit.high'), losses: count(earned.losses, 'priceToProfit.losses') }, dividendYield: figureOf(raw.dividendYield, 'dividendYield', companies, yielded),
    list: pageOf(whole, asked),
  }
}

/** The companies beside the yield `line` of a government's bonds, with the first page of those above it. Null where there are none, or nobody knows which they are, and from a backend that has companies of countries alone. */
export function readCompaniesAbove(payload: unknown, id: string, line: string): CompaniesAbove | null {
  const asked = firstAbove(line), whole = wholeOf(payload, id, asked)
  if (!whole?.companies) return null
  const { raw, companies } = whole
  const over = overOf(raw.over, companies, line)
  return { on: orNull(day)(raw.asOf, 'asOf'), companies, over, profits: maybe((value) => profitsOf(value, companies, over))(raw.profitYields, 'profitYields'), list: pageOf(whole, asked), sources: sourcesOf(raw) }
}
