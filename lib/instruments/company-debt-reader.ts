import 'server-only'
import { count, day, each, headOf, number, object, oneOf, orNull, refuse, words, type Raw, type Read } from './contract'
import { DEBT_FIGURES, DEBT_WORD, FIRST_DEBTS, YAHOO, type CompanyDebt, type CoverStep, type DebtAsk, type DebtCount, type DebtDue, type DebtPage, type DebtReason, type DebtRow, type DueYear, type InterestCover } from './company-debt'
import { publisherWords } from './country-companies-reader'
import { countryNamed } from './dependence-reader'
import { companyHref } from './href'

/** The one file that knows how the backend speaks of the debt of companies (`/debt`). An answer of another shape is refused whole. */

const FIGURES = ['Company debt'], ADDRESS = /^[A-Z0-9][A-Z0-9.^=-]*$/
const few = orNull(oneOf('few_companies'))
const owed: Read<number> = (value, where) => { const amount = number(value, where); return amount >= 0 ? amount : refuse(where) }
/** In percent, with the digits that were sent. */
const part: Read<number> = (value, where) => { const share = number(value, where); return share >= 0 && share <= 1.0001 ? Number((share * 100).toPrecision(6)) : refuse(where) }

/** A reason that is sent before it has words here is one of ours to add: the reader is told that the number was not found. */
const reasonOf: Read<DebtReason> = (value, where) => {
  const code = words(value, where)
  if (Object.hasOwn(DEBT_WORD, code)) return code as DebtReason
  console.error('[credit]', `No words for the reason «${code}»`)
  return 'unavailable'
}
/** Those with the number and those without, by the reason, are all the companies asked. */
function countOf(raw: Raw, where: string, all: number): DebtCount {
  const of = count(raw.of, `${where}.of`), without: Partial<Record<DebtReason, number>> = {}
  for (const [reason, some] of Object.entries(object(raw.without, `${where}.without`))) { const known = reasonOf(reason, `${where}.without`); without[known] = (without[known] ?? 0) + count(some, `${where}.without.${reason}`) }
  return Object.values(without).reduce((sum, some) => sum + some, of) === all ? { of, without } : refuse(where)
}
const dueOf: Read<DueYear> = (value, where) => {
  const raw = object(value, where), due = { year: count(raw.year, `${where}.year`), value: orNull(owed)(raw.value, `${where}.value`), companies: count(raw.companies, `${where}.companies`), notSaid: count(raw.notSaid, `${where}.notSaid`) }
  return (due.value === null) === (due.companies === 0) ? due : refuse(where)
}
function maturitiesOf(value: unknown, all: number, known: number | null, now: number): DebtDue {
  const where = 'maturities', raw = object(value, where), counted = countOf(raw, where, all), missing = few(raw.missing, `${where}.missing`) !== null
  const years = each(dueOf)(raw.years, `${where}.years`), one = (name: string) => orNull(dueOf)(raw[name], `${where}.${name}`), date = (name: string) => orNull(day)(raw[name], `${where}.${name}`)
  const due = { ...counted, few: missing, known, now, share: orNull(part)(raw.share, `${where}.share`), years, after: one('after'), undated: one('undated'), passed: one('passed'), from: date('from'), to: date('to'), moved: orNull(count)(raw.moved, `${where}.moved`) ?? 0 }
  if (years.some(({ year }, index) => index > 0 && year <= years[index - 1].year) || (due.after && years.length > 0 && due.after.year < years[years.length - 1].year)) refuse(`${where}.years`)
  if (missing ? years.length > 0 || due.after !== null : !due.from || !due.to || due.from > due.to || !(years.length || due.after)) refuse(where)
  return due
}
function coverOf(value: unknown, all: number): InterestCover {
  const where = 'cover', raw = object(value, where), counted = countOf(raw, where, all), missing = few(raw.missing, `${where}.missing`) !== null
  const steps = each((item, at): CoverStep => { const step = object(item, at); return { from: orNull(number)(step.from, `${at}.from`), to: orNull(number)(step.to, `${at}.to`), companies: count(step.companies, `${at}.companies`), debt: owed(step.debt, `${at}.debt`), share: orNull(part)(step.share, `${at}.share`) } })(raw.steps, `${where}.steps`)
  if (missing) return steps.length ? refuse(`${where}.steps`) : { ...counted, few: true, steps }
  // First those with no profit, then each from where the last one ends, and the last without an end.
  const [none, ...others] = steps
  if (!none || none.from !== null || none.to !== null || !others.length || others.some(({ from, to }, index) => from === null || (index === others.length - 1 ? to !== null : to === null || to <= from || to !== others[index + 1].from))) refuse(`${where}.steps`)
  return steps.reduce((sum, { companies }) => sum + companies, 0) === counted.of ? { ...counted, few: false, steps } : refuse(`${where}.steps`)
}
const rowOf: Read<DebtRow> = (value, where) => {
  const raw = object(value, where), key = words(raw.symbol, `${where}.symbol`), said = object(raw.without, `${where}.without`), sources = object(raw.sources, `${where}.sources`)
  const figures = { debt: orNull(owed)(raw.debt, `${where}.debt`), profit: orNull(number)(raw.profit, `${where}.profit`), interest: orNull(number)(raw.interest, `${where}.interest`), debtToProfit: orNull(owed)(raw.debtToProfit, `${where}.debtToProfit`), interestCover: orNull(number)(raw.interestCover, `${where}.interestCover`) }
  const without = Object.fromEntries(DEBT_FIGURES.flatMap((one) => ((figures[one] === null) !== Object.hasOwn(said, one) ? refuse(`${where}.without.${one}`) : figures[one] === null ? [[one, reasonOf(said[one], `${where}.without.${one}`)]] : [])))
  // Only the filings are known to leave the leases out. A debt of zero has none in it, whoever says it.
  const leases = figures.debt !== null && orNull(words)(sources.debt, `${where}.sources.debt`) !== 'filings' && figures.debt > 0
  return { key, name: words(raw.name, `${where}.name`), href: ADDRESS.test(key) ? companyHref(key) : null, sector: words(raw.sector, `${where}.sector`), end: orNull(day)(raw.periodEnd, `${where}.periodEnd`), ...figures, leases, without }
}

/** The head of an answer. Null for a market whose companies nobody names, and where none is known. */
function wholeOf(payload: unknown, id: string) {
  const { raw } = headOf(payload, id, 'credit'), missing = orNull(oneOf('not_of_this_kind', 'no_country', 'no_companies'))(raw.missing, 'missing')
  if (missing) return null
  const of = (name: string) => count(raw[name], name), code = words(raw.country, 'country')
  const sources = each(words)(raw.sources, 'sources').filter((source) => source !== 'filings')
  const scope = { others: sources.map((source) => (source === 'yahoo' ? YAHOO : source)), country: countryNamed(code) ?? refuse('country'), currency: words(raw.currency, 'currency'), companies: of('companies'), financial: of('financial'), sectorUnknown: of('sectorUnknown'), countryUnknown: of('countryUnknown') }
  return scope.companies + scope.financial + scope.sectorUnknown === of('based') ? { raw, scope, sources } : refuse('based')
}
function pageOf(raw: Raw, companies: number, asked: DebtAsk): DebtPage {
  const list = object(raw.list, 'list'), rows = each(rowOf)(list.rows, 'list.rows')
  if (list.sort !== asked.sort || list.page !== asked.page || count(list.count, 'list.count') !== companies || rows.length > companies || new Set(rows.map(({ key }) => key)).size !== rows.length) refuse('list')
  return { version: words(raw.version, 'version'), count: companies, rows }
}

/** One page of the list. */
export function readDebtPage(payload: unknown, id: string, asked: DebtAsk): DebtPage {
  const { raw, scope } = wholeOf(payload, id) ?? refuse('missing')
  return pageOf(raw, scope.companies, asked)
}

/** What the companies owe, with the first page of them. `now` is the year of today. Null where there are none to say it of. */
export function readCompanyDebt(payload: unknown, id: string, now = new Date().getUTCFullYear()): CompanyDebt | null {
  const whole = wholeOf(payload, id)
  if (!whole?.scope.companies) return null
  const { raw, scope, sources } = whole, total = object(raw.debt, 'debt'), list = pageOf(raw, scope.companies, FIRST_DEBTS)
  countOf(total, 'debt', scope.companies)
  return {
    scope, due: maturitiesOf(raw.maturities, scope.companies, orNull(owed)(total.value, 'debt.value'), now), cover: coverOf(raw.cover, scope.companies), list,
    sources: ['filings', ...sources].map((source) => ({ words: publisherWords(source), figures: FIGURES, ours: FIGURES })),
  }
}
