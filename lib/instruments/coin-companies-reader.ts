import 'server-only'
import { isNoCoins, type CoinCompanies, type CoinCompany, type Filing, type NoCoins } from './coin-companies'
import { count, day, each, flag, headOf, maybe, number, object, oneOf, orNull, refuse, words, type Raw, type Read } from './contract'
import { noWords } from './held-funds-reader'
import { companyHref } from './href'

/** The one place that knows how the backend sends the companies that hold a coin: `holders` of `/related`, the same in every money. */

/** Its name in `pending`, when they could not be read now. */
export const HOLDERS = 'holders'
/** No company for now: the place waits. It is never said that none holds the coin. */
const NONE = ['none_reviewed', 'not_collected', 'unavailable']

const amount: Read<number> = (value, where) => { const read = number(value, where); return read < 0 ? refuse(where) : read }
const filing = (raw: Raw, where: string): Filing => { const href = words(raw.documentUrl, `${where}.documentUrl`); return { form: words(raw.form, `${where}.form`), filedOn: day(raw.filedOn, `${where}.filedOn`), href: href.startsWith('https://') ? href : null } }
function whyOf(code: string): NoCoins { if (isNoCoins(code)) return code; noWords('crypto', code); return 'unknown' }

function companyIn(item: unknown, where: string): CoinCompany {
  const raw = object(item, where), head = object(raw.company, `${where}.company`), key = words(head.id, `${where}.company.id`), report = object(raw.report, `${where}.report`), later = orNull(object)(raw.refusedReport, `${where}.refusedReport`)
  oneOf('company')(head.kind, `${where}.company.kind`)
  const missing = orNull(words)(raw.missing, `${where}.missing`), figures = [raw.units, raw.value, raw.date]
  // All of a number or nothing of it: one without its day or its money is not shown, and neither is one beside a reason for none.
  if (missing !== null && figures.some((figure) => figure !== null)) refuse(`${where}.missing`)
  const worth = missing === null ? object(raw.value, `${where}.value`) : null
  return {
    key, name: orNull(words)(head.name, `${where}.company.name`) ?? key, href: maybe(flag)(head.hasPage, `${where}.company.hasPage`) === false ? null : companyHref(key),
    held: worth && {
      coins: amount(raw.units, `${where}.units`), worth: { value: amount(worth.value, `${where}.value.value`), currency: words(worth.currency, `${where}.value.currency`) },
      date: day(raw.date, `${where}.date`), note: orNull(words)(raw.note, `${where}.note`),
    },
    without: missing === null ? null : whyOf(missing),
    report: { ...filing(report, `${where}.report`), periodEnd: day(report.periodEnd, `${where}.report.periodEnd`) },
    unread: later && filing(later, `${where}.refusedReport`),
  }
}

/** Null where the place waits: a coin without a reviewed company, and a backend from before them. */
export function readCoinCompanies(payload: unknown, id: string): CoinCompanies | null {
  const { raw } = headOf(payload, id, 'crypto'), said = maybe(object)(raw.holders, 'holders')
  if (!said) return null
  const missing = orNull(words)(said.missing, 'holders.missing'), companies = each(companyIn)(said.companies, 'holders.companies')
  if ((missing === null) !== companies.length > 0) refuse('holders.missing')
  if (missing !== null) { if (!NONE.includes(missing)) noWords('crypto', missing); return null }
  const all = count(said.count, 'holders.count')
  if (all < companies.length || flag(said.more, 'holders.more') !== all > companies.length) refuse('holders.count')
  return { companies, count: all, notChecked: count(said.notChecked, 'holders.notChecked'), notNamed: count(said.coinNotNamed, 'holders.coinNotNamed') }
}
