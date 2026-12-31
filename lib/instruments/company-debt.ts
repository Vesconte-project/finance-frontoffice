import { MISSING_WORD } from '../companies/figures'
import { formatInstrumentDate, formatInstrumentValue } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentUnit } from './view'

/** The debt of the companies based where a credit market is, by their yearly accounts. `company-debt-reader.ts` reads them; every word about them is here. */

export const DEBT_SORTS = ['debt', 'debtToProfit', 'interestCover', 'name'] as const
export type DebtSort = (typeof DEBT_SORTS)[number]
export type DebtAsk = { sort: DebtSort; page: number }
export const FIRST_DEBTS: DebtAsk = { sort: 'debt', page: 0 }
export const debtAskWords = ({ sort, page }: DebtAsk) => `sort=${sort}&page=${page}`

/** Why nobody says a number of a company: it was not found, or cannot be right. */
export type NotKnown = 'unavailable' | 'incomplete' | 'checking' | 'out-of-date' | 'currency' | 'not-collected' | 'short-year' | 'not_read'
/** Why a company is not counted, though the number is known. */
type NotCounted = 'with-leases' | 'no-interest'
/** Why a number does not exist: nothing is missing. */
type NoSuch = 'no-profit' | 'no-interest' | 'no-debt'
export type DebtReason = NotKnown | NotCounted | NoSuch
export type DebtLacking = Readonly<Partial<Record<DebtReason, number>>>
export type DebtCount = { of: number; without: DebtLacking }

export type DueYear = { year: number; value: number | null; companies: number; /** How many do not say a part of it, which can only be small. */ notSaid: number }
/** What is due in each year. Without enough companies there is only their count. */
export type DebtDue = DebtCount & {
  few: boolean
  /** All the known debt, of the filings, and in percent how much of it is that of these companies. */
  known: number | null
  share: number | null
  years: readonly DueYear[]
  /** The year of today, part of which can be repaid. */
  now: number
  /** All that is due after its year. */
  after: DueYear | null
  /** What older accounts say is due after its year, without saying when. It is in no other part. */
  undated: DueYear | null
  /** What was due by the end of its year, by accounts that are older. */
  passed: DueYear | null
  /** The oldest and the newest balance. */
  from: InstrumentDate | null
  to: InstrumentDate | null
  /** How many have a fiscal year that does not end with the calendar one. */
  moved: number
}
/** From so many times up to the next; both are null of the companies that had no profit. */
export type CoverStep = { from: number | null; to: number | null; companies: number; debt: number; share: number | null }
export type InterestCover = DebtCount & { few: boolean; steps: readonly CoverStep[] }

export const DEBT_FIGURES = ['debt', 'profit', 'interest', 'debtToProfit', 'interestCover'] as const
export type DebtFigure = (typeof DEBT_FIGURES)[number]
export type DebtRow = Readonly<Record<DebtFigure, number | null>> & {
  key: string
  name: string
  href: string | null
  sector: string
  /** The end of the fiscal year of every number here. */
  end: InstrumentDate | null
  /** Its debt is not that of its filings: that of Yahoo has the leases in it, and that of any other source can. */
  leases: boolean
  without: Readonly<Partial<Record<DebtFigure, DebtReason>>>
}
export type DebtPage = { version: string; count: number; rows: readonly DebtRow[] }
/** What the sentences here call Yahoo. */
export const YAHOO = 'Yahoo'
/** Who the companies are, and who is not among them. */
export type DebtScope = { country: string; currency: string; companies: number; financial: number; sectorUnknown: number; countryUnknown: number; /** Who gives a figure of theirs beside the filings, by the name for a reader. */ others: readonly string[] }
export type CompanyDebt = { scope: DebtScope; due: DebtDue; cover: InterestCover; list: DebtPage; sources: IndicatorSources }

/** In the place of a number. */
export const DEBT_WORD: Readonly<Record<DebtReason, string>> = {
  unavailable: 'Not found', incomplete: 'Partly missing', checking: MISSING_WORD.checking, 'out-of-date': MISSING_WORD['out-of-date'], currency: 'Other or unclear currency',
  'not-collected': 'Not collected', 'short-year': 'Year not 12 months', not_read: 'Could not be read', 'with-leases': 'Only with leases', 'no-interest': 'Paid no interest', 'no-profit': 'No profit', 'no-debt': 'No debt',
}
const many = (count: number) => count.toLocaleString('en-US')
const LEFT: Readonly<Record<Exclude<DebtReason, 'with-leases'>, string>> = {
  unavailable: '', incomplete: 'with a part missing', checking: 'being checked', 'out-of-date': 'with accounts out of date', currency: 'in another or unclear currency',
  'not-collected': 'with interest not collected', 'short-year': 'with a year that is not 12 months', not_read: 'that could not be read this time', 'no-interest': 'that paid no interest', 'no-profit': 'with no profit', 'no-debt': 'with no debt',
}
/** The answer names who gives any figure, not who gives a debt: of more than one, no sentence says which. Without a name it is another source. */
const debtFrom = ({ others }: DebtScope) => others.join(' or ') || 'another source'
/** Only Yahoo is known to count the leases in. */
const withLeases = ({ others }: DebtScope) => (others.length === 1 && others[0] === YAHOO ? 'includes' : 'can include')
/** "Left out: 640 with no repayment table, 88 being checked." The most common reason first; `none` says what was not found. */
export function leftOutWords({ without }: DebtCount, none: string, scope: DebtScope): string | null {
  const left = (Object.entries(without) as [DebtReason, number][]).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])
  const words = (reason: DebtReason) => (reason === 'unavailable' ? none : reason === 'with-leases' ? `with debt from ${debtFrom(scope)} alone, which ${withLeases(scope)} leases` : LEFT[reason])
  return left.length ? `Left out: ${left.map(([reason, count]) => `${many(count)} ${words(reason)}`).join(', ')}.` : null
}
/** The least companies that the backend adds up. */
const LEAST_OF = 5
export function whyFewDebts({ of, without }: DebtCount, companies: number): string {
  if (companies < LEAST_OF) return `Fewer than ${LEAST_OF} companies`
  return without.not_read && of + without.not_read >= LEAST_OF ? DEBT_WORD.not_read : 'Too few with the figure'
}

/** Who they are. */
export const whoseWords = ({ country }: DebtScope) => `companies on this site based in ${/^[A-Z]+$/.test(country) ? 'the ' : ''}${country}`
export const NOT_THE_BONDS = 'These are not the companies whose bonds are in this page’s yield.'
export const datesWords = ({ from, to }: DebtDue) => (from && to ? `Accounts from ${formatInstrumentDate(from)} to ${formatInstrumentDate(to)}.` : null)
/** Why one column is pale. */
export const paleWords = ({ years, now }: DebtDue) => (years.some(({ year }) => year === now) ? `${now} is pale: some may be repaid by now.` : null)
/** Who is not asked at all. */
export function outsideWords({ financial, sectorUnknown, countryUnknown }: DebtScope): string {
  const out = [...(financial ? [`${many(financial)} banks, insurers and mortgage owners`] : []), ...(sectorUnknown ? [`${many(sectorUnknown)} with no known sector`] : [])]
  return [...(out.length ? [`Not counted: ${out.join(', and ')}.`] : []), ...(countryUnknown ? [`${many(countryUnknown)} ${countryUnknown === 1 ? 'other on this site has' : 'others on this site have'} no known country.`] : [])].join(' ')
}
export const TWICE = 'Debt of a maker of cars or machines can include its own bank’s. A company controlled by another listed one counts twice.'
export const leasesWords = (scope: DebtScope) => `Debt from ${debtFrom(scope)} ${withLeases(scope)} leases: it is in no sum, and by debt it is listed after that of the filings.`
/** What the known debt has that no column can, and what it does not have. */
export const knownWords = (scope: DebtScope) => `Known debt has commercial paper, due in weeks and in no column, but not debt that only ${debtFrom(scope)} gives.`

/** What the columns do not have: what is over, what has no year, and fiscal years moved to calendar ones. */
export function besideDue({ undated, passed, moved, share }: DebtDue, unit: InstrumentUnit, scope: DebtScope): string {
  const worth = ({ value }: DueYear) => (value === null ? 'an amount not known' : formatInstrumentValue(value, unit))
  const out = [...(undated ? [`${worth(undated)} due after ${undated.year} with no year given`] : []), ...(passed ? [`${worth(passed)} due by the end of ${passed.year}`] : [])]
  return [
    ...(out.length ? [`Not in a column: ${out.join(', and ')}.`] : []),
    ...(share === null ? [] : [knownWords(scope)]),
    ...(moved ? [`The fiscal year of ${many(moved)} ${moved === 1 ? 'company' : 'companies'} is in the calendar year with most of its months.`] : []),
  ].join(' ')
}
/** "Due in 2027, 1,012 companies". */
export const dueName = ({ year, companies, notSaid }: DueYear, when = 'in') => `Due ${when} ${year}, ${many(companies)} ${companies === 1 ? 'company' : 'companies'}${notSaid ? `, ${many(notSaid)} with a small part not said` : ''}`

export const stepWords = ({ from, to }: Pick<CoverStep, 'from' | 'to'>) => (from === null ? 'No profit' : to === null ? `${from} times or more` : from === 0 ? `Less than ${to === 1 ? 'once' : `${to} times`}` : `${from} to ${to} times`)
