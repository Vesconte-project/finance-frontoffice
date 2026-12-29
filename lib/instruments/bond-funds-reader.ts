import 'server-only'
import { isNoYears, type BondFundGroups, type BondFunds, type BondFund, type NoYears, type YearsLeft } from './bond-funds'
import { day, each, flag, headOf, isPending, maybe, number, object, oneOf, refuse, words, type Raw } from './contract'
import { figuresOf, noWords, SIZES } from './held-funds-reader'
import { instrumentHref } from './href'

/** The one place that knows how the backend sends the funds that hold the bonds of a page: `/related` of `yields:` and of `credit:`. */

export type BondKind = 'yields' | 'credit'
/** Which companies the funds of credit lend to, in the words of that page. */
const ROLES: Readonly<Record<string, string>> = { fund_high_grade: 'Safer companies', fund_high_yield: 'Riskier companies' }

function yearsOf(raw: Raw, where: string): YearsLeft | null {
  if (raw.years === undefined) return null
  const read = (key: 'years' | 'yearsFrom' | 'yearsTo') => { const value = number(raw[key], `${where}.${key}`); return value < 0 ? refuse(`${where}.${key}`) : value }
  const years = { average: read('years'), from: read('yearsFrom'), to: read('yearsTo') }
  return years.from <= years.to ? years : refuse(`${where}.yearsFrom`)
}
function whyNone(raw: Raw, where: string, kind: BondKind, pending: boolean): NoYears | null {
  const code = maybe(words)(raw.noYears, `${where}.noYears`)
  if (code === null) return raw.years !== undefined ? null : pending ? 'pending' : refuse(`${where}.years`)
  if (raw.years !== undefined) refuse(`${where}.noYears`)
  if (isNoYears(code)) return code
  noWords(kind, code)
  return 'unknown'
}
const fundIn = (kind: BondKind, pending: boolean, unread: boolean) => (item: unknown, where: string): { linked: boolean; fund: BondFund } => {
  const raw = object(item, where), head = object(raw.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`)
  oneOf('fund')(head.kind, `${where}.instrument.kind`)
  const years = yearsOf(raw, where), date = maybe(day)(raw.date, `${where}.date`), role = kind === 'credit' ? words(raw.role, `${where}.role`) : null
  // The years are counted from a day: without it they say nothing.
  if (years && !date) refuse(`${where}.date`)
  if (role && !Object.hasOwn(ROLES, role)) noWords(kind, role)
  return { linked: kind === 'yields' && flag(raw.linked, `${where}.linked`), fund: {
    // A fund of a government's bonds always has a page, and its row does not say so.
    key, name: words(head.name, `${where}.instrument.name`), href: kind === 'yields' || head.hasPage === true ? instrumentHref('fund', key) : null, says: role && Object.hasOwn(ROLES, role) ? ROLES[role] : null,
    date, years, why: whyNone(raw, where, kind, pending), ...figuresOf(raw, where, kind, unread),
  } }
}

/** Null where the place waits: fewer than three funds, and a backend from before them, whose funds of credit have none of these figures. */
export function readBondFunds(payload: unknown, id: string, kind: BondKind): BondFunds | null {
  const { raw } = headOf(payload, id, kind), pending = isPending(raw, 'bonds'), rows = each(object)(raw.peers, 'peers')
  if (!rows.length) {
    if (pending) return { none: 'pending' }
    const none = maybe(words)(raw.noFunds, 'noFunds')
    if (none === 'not_here') return { none }
    // `not_told`: the auctions that say which bonds follow inflation are not read yet, and the place waits as it does for more funds.
    if (none !== null && none !== 'few_funds' && none !== 'not_told') noWords(kind, none)
    return null
  }
  if (kind === 'credit' && !pending && rows.every((row) => row.years === undefined && row.noYears === undefined)) return null
  const funds = each(fundIn(kind, pending, isPending(raw, SIZES)))(raw.peers, 'peers'), group = (key: string, title: string | null, linked: boolean): BondFundGroups => {
    const its = funds.flatMap((one) => (one.linked === linked ? [one.fund] : []))
    return its.length ? [{ key, title, funds: its }] : []
  }
  return { groups: [...group('plain', funds.some(({ linked }) => linked) ? 'Not linked to inflation' : null, false), ...group('linked', 'Linked to inflation', true)] }
}
