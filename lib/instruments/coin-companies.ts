import { formatInstrumentDate } from './format'
import type { InstrumentDate } from './view'

/** The companies that say in their reports that they hold a coin, the most coins first. `coin-companies-reader.ts` reads them; the words are here. */
export type CoinCompanies = {
  companies: readonly CoinCompany[]
  /** All that were reviewed, of which these are the first. */
  count: number
  /** That say they hold it, and wait for a review. */
  notChecked: number
  /** That hold coins which their reports do not name, or not in figures that can be used. */
  notNamed: number
}

export type CoinCompany = {
  key: string
  name: string
  href: string | null
  /** What it said that it held on a day, and what its report says that it was worth on that day, in the money of the report. */
  held: { coins: number; worth: { value: number; currency: string }; date: InstrumentDate; note: string | null } | null
  /** Why the newest report that was read gives no number. Null with one. */
  without: NoCoins | null
  report: Filing & { periodEnd: InstrumentDate }
  /** A later filing that could not be read: the number is then not the latest. */
  unread: Filing | null
}
export type Filing = { form: string; filedOn: InstrumentDate; href: string | null }

const NO_COINS = {
  not_stated: { reason: 'Not stated', says: (end: string) => `Its report for the period to ${end} gives no number for this coin.` },
  not_confirmed: { reason: 'Not confirmed', says: (end: string) => `The figures of its report for the period to ${end} could not be confirmed.` },
  report_too_old: { reason: 'No recent report', says: (end: string) => `No recent report. The last one read is for the period to ${end}.` },
  /** A reason that the backend has before the page has words for it. */
  unknown: { reason: 'Not known', says: (end: string) => `No number is known from its report for the period to ${end}.` },
} as const
export type NoCoins = keyof typeof NO_COINS
export const isNoCoins = (code: string): code is NoCoins => Object.hasOwn(NO_COINS, code)
export const whyNoCoins = (why: NoCoins): string => NO_COINS[why].reason
export const noCoinsWords = (why: NoCoins, periodEnd: InstrumentDate): string => NO_COINS[why].says(formatInstrumentDate(periodEnd))

export const filedWords = (filedOn: InstrumentDate): string => `filed ${formatInstrumentDate(filedOn)}`
export const unreadWords = ({ filedOn }: Pick<Filing, 'filedOn'>): string => `A later report, filed on ${formatInstrumentDate(filedOn)}, could not be read`

/** Whole coins with two decimals at most; less than one coin keeps its first digits, so that it is never written as none. */
export const coinsWritten = (coins: number): string => (coins === 0 ? 'None' : coins.toLocaleString('en-US', coins < 1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 2 }))

const many = (count: number, one: string, more: string) => (count === 1 ? one : more.replace('#', count.toLocaleString('en-US')))
/** What the list leaves out, and why. The two counts are of different things, and are never added up. */
export function leftOutWords({ companies, count, notChecked, notNamed }: CoinCompanies): string {
  return [
    'Not every company that holds it is listed.',
    ...(count > companies.length ? [`These are the first ${companies.length} of ${count.toLocaleString('en-US')}.`] : []),
    ...(notChecked ? [many(notChecked, '1 more says that it holds it and is not counted: its report is still to be checked.', '# more say that they hold it and are not counted: their reports are still to be checked.')] : []),
    ...(notNamed ? [many(notNamed, '1 other holds coins and is not counted: its report does not say which, or gives unusable figures.', '# others hold coins and are not counted: their reports do not say which, or give unusable figures.')] : []),
  ].join(' ')
}
