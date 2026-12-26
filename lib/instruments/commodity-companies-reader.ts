import 'server-only'
import type { CompaniesMoved, CompanyMoved, LeftOut } from './commodity-companies'
import { inSentence, mayBeOther, whoWords } from './commodity-companies'
import { count, each, flag, headOf, maybe, month, number, object, oneOf, orNull, refuse, sourcesIn, words, type Raw } from './contract'
import { companyHref } from './href'
import type { MarketRelated } from './markets'
import { dividendsOf, ON_THE_WHEEL } from './market-reader'
import { peersIn, publishers } from './moving-reader'

/** The one file that knows how the backend speaks of the companies of a commodity's industry (`companies` of `/related` and of `/exposure`). */

const unsaid = (what: string, code: string) => console.error('[commodity]', `${what} without words here: ${code}`)

/** No companies for now, or ever: the place says what it will be. */
const NONE = ['no_industry', 'few_companies', 'no_price', 'not_ready', 'fx_rates_unavailable', 'few_months']
/** Null where there are none to draw, and from a backend from before them. */
function companiesIn(raw: Raw): Raw | null {
  const said = maybe(object)(raw.companies, 'companies'), missing = said && maybe(words)(said.missing, 'companies.missing')
  if (missing && !NONE.includes(missing)) unsaid('A reason for no companies', missing)
  if (!said || missing) return null
  // Any others would need other words.
  oneOf('followed_today')(said.which, 'companies.which')
  oneOf('USD')(said.currency, 'companies.currency')
  return said
}
const followedIn = (said: Raw) => ({ followed: count(said.followed, 'companies.followed'), largest: count(said.largest, 'companies.largest'), industry: words(said.industry, 'companies.industry') })

const COUNTED = 'with dividends, in US dollars'
/** The companies by how closely each moved with the price over a year. The commodity has no line of its own: its price is nobody's return. */
export function readCompaniesAround(payload: unknown, id: string): MarketRelated | null {
  const { raw, name } = headOf(payload, id, 'commodity'), said = companiesIn(raw)
  if (!said) return null
  const who = followedIn(said), { industry } = who, sent = each(object)(raw.peers, 'peers')
  if (sent.some(({ currency }) => currency !== 'USD')) refuse('peers.currency')
  // The day most of them end on is the list's; one of another day says its own.
  const last = sent.flatMap(({ change }) => (change ? [words(object(change, 'peers.change').to, 'peers.change.to')] : [])).sort().at(-1)
  const peers = peersIn(raw, { change: last ? { to: last } : null }, {
    kind: 'company', group: industry, naming: publishers(raw.sources), shortOf: (key) => key,
    basis: (change, where) => (dividendsOf(change, where) === 'with dividends' ? COUNTED : refuse(`${where}.basis`)),
  })
  const near = peers.flatMap(({ connection }) => (connection ? [connection] : [])).sort((a, b) => Math.abs(b.tie ?? 0) - Math.abs(a.tie ?? 0)), connections = near.slice(0, ON_THE_WHEEL)
  if (!near.some(({ tie }) => tie)) return null
  return {
    connections, held: near.length, line: null, counted: COUNTED, said: inSentence(name), note: `${whoWords(who, connections.length, near.length > connections.length)}. ${mayBeOther(name)}`,
    sources: sourcesIn(raw.sources, { change_1w: 'Related companies' }),
  }
}

const WITHOUT: Readonly<Record<string, string>> = {
  stopped: 'Prices stopped', few_months: 'Few months', no_price: 'No price', checking: 'Being checked', currency_unknown: 'Currency unknown', value_date_unknown: 'Date unknown', no_rate: 'No exchange rate', fx_rates_unavailable: 'Not available now',
}
const missingOf = (code: string) => { if (Object.hasOwn(WITHOUT, code)) return WITHOUT[code]; unsaid('A reason for no figures', code); return 'Not worked out' }

const rowIn = ({ first, ...all }: { /** The first month that counts. */ first: string; rose: number; fell: number }) => (value: unknown, where: string): CompanyMoved => {
  const raw = object(value, where), head = object(raw.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`), since = maybe(month)(raw.since, `${where}.since`)
  oneOf('company')(head.kind, `${where}.instrument.kind`)
  const rose = orNull(number)(raw.rose, `${where}.rose`), fell = orNull(number)(raw.fell, `${where}.fell`), missing = maybe(words)(raw.missing, `${where}.missing`)
  if ((rose === null) !== Boolean(missing) || (fell === null) !== Boolean(missing)) refuse(`${where}.missing`)
  // Its months are of those of the commodity, and no figure is of none.
  const roseMonths = count(raw.roseMonths, `${where}.roseMonths`), fellMonths = count(raw.fellMonths, `${where}.fellMonths`)
  if (roseMonths > all.rose || fellMonths > all.fell || roseMonths + fellMonths > count(raw.months, `${where}.months`) || (!missing && !(roseMonths && fellMonths))) refuse(`${where}.months`)
  return {
    key, name: words(head.name, `${where}.instrument.name`), href: maybe(flag)(head.hasPage, `${where}.instrument.hasPage`) === false ? null : companyHref(key), rose, fell, roseMonths, fellMonths,
    since: !missing && since && since > first ? since : null, missing: missing && missingOf(missing),
  }
}

const LEFT_OUT = ['contract', 'days', 'below_zero']
const whyIn = (value: unknown, where: string): LeftOut => { const why = words(value, where); if (LEFT_OUT.includes(why)) return why as LeftOut; unsaid('A reason to leave a month out', why); return 'other' }
const monthsOf = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7))
const monthAfter = (date: string) => { const next = monthsOf(date); return `${Math.floor(next / 12)}-${String(next % 12 + 1).padStart(2, '0')}` }

/** What the shares of each did beyond those of the world in the months when the price moved a lot. Never that one moved the other. */
export function readCompaniesMoved(payload: unknown, id: string): CompaniesMoved | null {
  const said = companiesIn(headOf(payload, id, 'commodity').raw)
  if (!said) return null
  const from = month(said.from, 'companies.from'), to = month(said.to, 'companies.to'), rose = count(said.rose, 'companies.rose'), fell = count(said.fell, 'companies.fell'), months = count(said.months, 'companies.months')
  const leftOut = each((item, where) => { const one = object(item, where); return { month: month(one.month, `${where}.month`), why: whyIn(one.why, `${where}.why`) } })(said.leftOut, 'companies.leftOut')
  // Every month is counted or named.
  if (months + leftOut.length !== monthsOf(to) - monthsOf(from) + 1) refuse('companies.months')
  let first = from
  while (leftOut.some((one) => one.month === first)) first = monthAfter(first)
  const rows = each(rowIn({ first, rose, fell }))(said.rows, 'companies.rows')
  return {
    ...followedIn(said), move: number(said.move, 'companies.move'), from, to, rose, fell, leftOut,
    world: words(object(said.less, 'companies.less').name, 'companies.less.name'), rows: [...rows.filter(({ missing }) => !missing), ...rows.filter(({ missing }) => missing)],
    sources: sourcesIn(said.sources, { companies: 'Share price reaction' }),
  }
}
