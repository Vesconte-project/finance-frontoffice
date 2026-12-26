import 'server-only'
import { isNoYears, type BondFundGroups, type BondFunds, type HeldFund, type NoYears, type YearsLeft } from './bond-funds'
import { day, each, flag, headOf, isPending, maybe, number, object, oneOf, orNull, refuse, words, type Raw } from './contract'
import { costAndSizeOf } from './fund-reader'
import { instrumentHref } from './href'
import { changeOf, lineOf } from './moving-reader'

/** The one place that knows how the backend sends the funds that hold the bonds of a page: `/related` of `yields:` and of `credit:`. */

export type BondKind = 'yields' | 'credit'
/** Which companies the funds of credit lend to, in the words of that page. */
const ROLES: Readonly<Record<string, string>> = { fund_high_grade: 'Safer companies', fund_high_yield: 'Riskier companies' }
const without = (kind: BondKind, code: string) => { console.error(`[${kind}]`, `A code without words here: ${code}`) }
/** The answer has no source beside a change: nobody is named for the price of a fund. */
const COUNTING = { naming: () => refuse('change.sources'), basis: (change: Raw, where: string) => { oneOf('payouts')(change.basis, `${where}.basis`); return 'with payouts' as const } }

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
  without(kind, code)
  return 'unknown'
}
const fundIn = (kind: BondKind, pending: boolean) => (item: unknown, where: string): { linked: boolean; fund: HeldFund } => {
  const raw = object(item, where), head = object(raw.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`)
  oneOf('fund')(head.kind, `${where}.instrument.kind`)
  const years = yearsOf(raw, where), { cost, size } = costAndSizeOf(raw, where), date = maybe(day)(raw.date, `${where}.date`), role = kind === 'credit' ? words(raw.role, `${where}.role`) : null
  // The years are counted from a day: without it they say nothing.
  if (years && !date) refuse(`${where}.date`)
  if (role && !Object.hasOwn(ROLES, role)) without(kind, role)
  return { linked: kind === 'yields' && flag(raw.linked, `${where}.linked`), fund: {
    // A fund of a government's bonds always has a page, and its row does not say so.
    key, name: words(head.name, `${where}.instrument.name`), href: kind === 'yields' || head.hasPage === true ? instrumentHref('fund', key) : null, says: role && Object.hasOwn(ROLES, role) ? ROLES[role] : null,
    date, years, why: whyNone(raw, where, kind, pending), cost, size: size?.value != null && size.currency ? { value: size.value, currency: size.currency, date: size.date } : null,
    change: orNull((sent, at) => changeOf(sent, at, () => 'in 12 months', COUNTING).change)(raw.change, `${where}.change`), line: lineOf(raw.line, `${where}.line`),
  } }
}

/** Null where the place waits: fewer than three funds, and a backend from before them, whose funds of credit have none of these figures. */
export function readBondFunds(payload: unknown, id: string, kind: BondKind): BondFunds | null {
  const { raw } = headOf(payload, id, kind), pending = isPending(raw), rows = each(object)(raw.peers, 'peers')
  if (!rows.length) {
    if (pending) return { none: 'pending' }
    const none = maybe(words)(raw.noFunds, 'noFunds')
    if (none === 'not_here') return { none }
    if (none !== null && none !== 'few_funds') without(kind, none)
    return null
  }
  if (kind === 'credit' && !pending && rows.every((row) => row.years === undefined && row.noYears === undefined)) return null
  const funds = each(fundIn(kind, pending))(raw.peers, 'peers'), group = (key: string, title: string | null, linked: boolean): BondFundGroups => {
    const its = funds.flatMap((one) => (one.linked === linked ? [one.fund] : []))
    return its.length ? [{ key, title, funds: its }] : []
  }
  return { groups: [...group('plain', funds.some(({ linked }) => linked) ? 'Not linked to inflation' : null, false), ...group('linked', 'Linked to inflation', true)] }
}
