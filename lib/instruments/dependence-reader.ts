import 'server-only'
import { count, day, each, flag, headOf, number, object, oneOf, orNull, refuse, words, type Read } from './contract'
import { LISTS, type AnnualReport, type CompanyDependencies, type DependenceAmount, type DependenceMeasure, type NamedKind, type NamingCompanies, type NamingCompany, type MeasureKey, type MeasureState } from './dependence'
import { instrumentHref, type PageKind } from './href'
import { INSTRUMENT_KINDS } from './kinds'

/** `/companies` and `/dependencies`. A word that is not known here is left out and told to the log; an answer of another shape is refused whole. */

const MEASURES: readonly MeasureKey[] = ['sales', 'operating_profit', 'debt'], STATES: readonly MeasureState[] = ['stated', 'stated_otherwise', 'not_usable', 'no_other_currency', 'not_disclosed'], COUNTED = ['carried', 'face'] as const
const isIn = <T extends string>(known: readonly T[], word: string): word is T => known.includes(word as T)
const unknown = (what: string, word: string): null => { console.error('[dependence]', `No words for the ${what} «${word}»`); return null }

const REGION = new Intl.DisplayNames(['en'], { type: 'region', style: 'short', fallback: 'none' })
/** The name of a country from its code of two letters. Null for one that nobody knows. */
export function countryNamed(code: string | null): string | null {
  try { return code && (REGION.of(code) ?? null) } catch { return null }
}
/** An address a reader can open. */
const document: Read<string | null> = (value, where) => {
  const sent = orNull(words)(value, where)
  return sent === null || /^https?:\/\//.test(sent) ? sent : unknown('address', sent)
}
const reportOf: Read<AnnualReport> = (value, where) => {
  const raw = object(value, where)
  return { form: words(raw.form, `${where}.form`), period: day(raw.periodEnd, `${where}.periodEnd`).slice(0, 7), filed: day(raw.filedOn, `${where}.filedOn`), href: document(raw.documentUrl, `${where}.documentUrl`) }
}

/** One too small to round is still not none. */
const percent = (share: number) => Math.round(share * 1e6) / 1e4 || share * 100
/** The same fact in each unit it is stated in. Null for one in no money at all. A share is of a part, so it is never more than the whole. */
function saidIn(value: unknown, where: string): Pick<NamingCompany, 'share' | 'amounts' | 'note'> | null {
  const sent = each((item, at) => {
    const raw = object(item, at), unit = words(raw.unit, `${at}.unit`), is = orNull(words)(raw.amountIs, `${at}.amountIs`), share = orNull(number)(raw.share, `${at}.share`)
    if (share !== null && (share < 0 || share > 1)) refuse(`${at}.share`)
    const amount: DependenceAmount = { value: number(raw.value, `${at}.value`), unit, is: is === null ? null : isIn(COUNTED, is) ? is : unknown('kind of amount', is), of: count(raw.statedAmounts, `${at}.statedAmounts`) }
    return { amount: /^[A-Z]{3}$/.test(unit) ? amount : unknown('unit', unit), share, note: orNull(words)(raw.note, `${at}.note`) }
  })(value, where)
  if (!sent.length) refuse(where)
  const kept = sent.filter(({ amount }) => amount !== null), notes = [...new Set(kept.flatMap(({ note }) => note ?? []))]
  return kept.length ? { share: kept[0].share === null ? null : percent(kept[0].share), amounts: kept.map(({ amount }) => amount!), note: notes.join('. ') || null } : null
}
/** Each once, the largest share first and those without one after them. */
function inOrder<Row extends { key: string; share: number | null }>(rows: Row[], where: string): Row[] {
  if (new Set(rows.map(({ key }) => key)).size !== rows.length || rows.some(({ share }, index) => index > 0 && (rows[index - 1].share ?? -1) < (share ?? -1))) refuse(where)
  return rows
}
const kept = <T,>(rows: readonly (T | null)[]): T[] => rows.filter((row): row is T => row !== null)
const stocks = (id: string) => `/stocks/${encodeURIComponent(id)}`

/** Said of another kind of instrument than was asked about, before anything else is read. */
const isAnother = (payload: unknown) => object(payload, 'answer').missing === 'not_of_this_kind'

const NAMED = Object.keys(LISTS) as NamedKind[]
/** The kind of an instrument whose page lists companies, or null for any other. */
export function namedKind(id: string): NamedKind | null {
  const kind = id.slice(0, id.indexOf(':'))
  return isIn(NAMED, kind) ? kind : null
}
/** The companies that name a country (asked with `home=elsewhere`), a commodity or a currency. Null for what has none: nobody names it, or no report was read or is recent. */
export function readCompanies(payload: unknown, id: string): NamingCompanies | null {
  const by = namedKind(id)
  if (!by || isAnother(payload)) return null
  const { raw } = headOf(payload, id, by), { measure: ranks, split } = LISTS[by], missing = orNull(words)(raw.missing, 'missing'), on = orNull(day)(raw.knownOn, 'knownOn')
  if (missing && !isIn(['not_collected', 'reports_too_old', 'not_named'], missing)) unknown('reason', missing)
  if (missing && missing !== 'not_named') return null
  const reports = object(raw.reports, 'reports'), unusable = each((item, at) => { const one = object(item, at); return { of: `${words(one.measure, `${at}.measure`)}/${words(one.axis, `${at}.axis`)}`, companies: count(one.companies, `${at}.companies`) } })(reports.refusedFigures, 'reports.refusedFigures')
  const measures = each((item, where) => {
    const one = object(item, where), key = words(one.measure, `${where}.measure`)
    if (!isIn(MEASURES, key)) return unknown('measure', key)
    // Each kind is named by one measure. What else names it has no place on its page.
    if (key !== ranks) return null
    const homes = by === 'country' ? object(one.homes, `${where}.homes`) : null
    const rows = kept(each((sent, at): NamingCompany | null => {
      const row = object(sent, at), company = object(row.company, `${at}.company`), symbol = words(company.id, `${at}.company.id`), said = saidIn(row.amounts, `${at}.amounts`)
      if (homes) oneOf('elsewhere')(row.home, `${at}.home`)
      const report = reportOf(row.report, `${at}.report`), sector = orNull(words)(row.sector, `${at}.sector`), based = countryNamed(orNull(words)(row.homeCountry, `${at}.homeCountry`))
      const newer = orNull(object)(row.refusedReport, `${at}.refusedReport`) !== null
      return said && { key: symbol, name: words(company.name, `${at}.company.name`), href: stocks(symbol), sector, based, ...said, report, newer }
    })(one.companies, `${where}.companies`))
    return { rows: inOrder(rows, `${where}.companies`), all: homes ? count(homes.elsewhere, `${where}.homes.elsewhere`) : count(one.count, `${where}.count`), homeless: homes ? count(homes.notKnown, `${where}.homes.notKnown`) : 0, more: flag(one.more, `${where}.more`) }
  })(raw.measures, 'measures')
  return {
    by, ...(kept(measures)[0] ?? { rows: [], all: 0, homeless: 0, more: false }), on, inOwnCurrency: by === 'currency' ? count(reports.inOwnCurrency, 'reports.inOwnCurrency') : 0,
    reports: count(reports.read, 'reports.read'), old: count(reports.tooOld, 'reports.tooOld'), unusable: unusable.find(({ of }) => of === split)?.companies ?? 0,
  }
}

/** Null for what is no company, and for an answer with no word that is known here: the page is then the one without an answer. */
export function readDependencies(payload: unknown, id: string): CompanyDependencies | null {
  if (isAnother(payload)) return null
  const { raw } = headOf(payload, id, 'company'), missing = orNull(words)(raw.missing, 'missing')
  if (missing && !isIn(['report_not_read', 'report_too_old'], missing)) return unknown('reason', missing)
  const refused = orNull(object)(raw.refusedReport, 'refusedReport')
  const later = refused && { form: words(refused.form, 'refusedReport.form'), filed: day(refused.filedOn, 'refusedReport.filedOn'), href: document(refused.documentUrl, 'refusedReport.documentUrl') }
  if (missing) return { report: null, old: missing === 'report_too_old' ? reportOf(raw.lastReport, 'lastReport') : null, later, currency: null, measures: [] }
  const sent = new Set<string>()
  const measures = kept(each((item, where): DependenceMeasure | null => {
    const one = object(item, where), key = words(one.measure, `${where}.measure`), state = words(one.state, `${where}.state`)
    sent.add(key)
    if (!isIn(MEASURES, key)) return unknown('measure', key)
    if (!isIn(STATES, state)) return unknown('state', state)
    const all = each((entry, at) => {
      const row = object(entry, at), head = object(row.instrument, `${at}.instrument`), of = words(head.id, `${at}.instrument.id`), kind = words(head.kind, `${at}.instrument.kind`), said = saidIn(row.amounts, `${at}.amounts`)
      const known = Object.hasOwn(INSTRUMENT_KINDS, kind) || Boolean(unknown('kind', kind)), opens = flag(head.hasPage, `${at}.instrument.hasPage`) && known
      return said && { key: of, name: words(head.name, `${at}.instrument.name`), href: !opens ? null : kind === 'company' ? stocks(of) : instrumentHref(kind as PageKind, of.slice(of.indexOf(':') + 1)), ...said }
    })(one.instruments, `${where}.instruments`)
    if ((state === 'stated') !== all.length > 0) refuse(`${where}.instruments`)
    const rows = inOrder(kept(all), `${where}.instruments`)
    // Said, and in no unit that can be written.
    return { key, state: state === 'stated' && !rows.length ? 'not_usable' : state, rows, more: flag(one.more, `${where}.more`), unusable: each(object)(one.refused, `${where}.refused`).length > 0, others: flag(one.otherParts, `${where}.otherParts`) }
  })(raw.measures, 'measures'))
  if (MEASURES.some((key) => !sent.has(key))) refuse('measures')
  if (!measures.length) return null
  return { report: reportOf(raw.report, 'report'), old: null, later, currency: orNull(words)(object(raw.report, 'report').reportingCurrency, 'report.reportingCurrency'), measures }
}
