import { formatInstrumentDate, listed } from './format'
import type { InstrumentChange, InstrumentDate } from './view'

/** The funds that hold what a page is about, bonds or a coin: what their rows share. `held-funds-reader.ts` reads them; the words are here. */

/** Why a figure that there is cannot be said in the money it was asked for in. */
const NO_MONEY = {
  no_rate: 'There is no exchange rate for it.',
  fx_rates_unavailable: 'Exchange rates are not available now.',
  currency_unknown: 'Its currency is not known.',
  unknown: undefined,
} as const satisfies Record<string, string | undefined>
export type NoMoney = keyof typeof NO_MONEY
export const isNoMoney = (code: string): code is NoMoney => Object.hasOwn(NO_MONEY, code)
export const whyNoMoney = (why: NoMoney): string | undefined => NO_MONEY[why]

/** In the place of a size while the sizes could not be read: the fund may have one. */
export const SIZE_UNREAD = 'Not available now'

/** Which of two figures a size is: the net assets, of every class of its shares, on the list the fund filed, or what Yahoo gives as its size, which can be the price times the shares. */
export type SizeSource = 'filings' | 'yahoo'

export type HeldFund = {
  key: string
  name: string
  /** Null for one without a page. */
  href: string | null
  /** Percent a year. `waived`: what is left after a fee waiver. */
  cost: { value: number; waived: boolean } | null
  size: { value: number; currency: string; date: InstrumentDate; source: SizeSource } | null
  /** Over 12 months, with payouts. */
  change: InstrumentChange | null
  line: readonly number[] | null
  /** Where the figure is there and its money is not. `unread`: the sizes could not be read for now, and it may have one. */
  without: { size?: NoMoney | 'unread'; change?: NoMoney }
}

/** One scale for the year of every fund: a calm one is then drawn calm. */
export function lineScale(funds: readonly Pick<HeldFund, 'line'>[]): readonly [number, number] | undefined {
  const values = funds.flatMap(({ line }) => line ?? [])
  return values.length ? [Math.min(...values), Math.max(...values)] : undefined
}

/** "as of Sep 30, 2026", or the first and the last of several days. */
function daysOf(sizes: readonly { date: InstrumentDate }[]): string {
  const days = sizes.map(({ date }) => date).sort(), first = days[0], last = days[days.length - 1]
  return first === last ? `as of ${formatInstrumentDate(first)}` : `on each fund’s date: ${formatInstrumentDate(first)} to ${formatInstrumentDate(last)}`
}
/** What a size counts, and of which days it is. Where only some are Yahoo's it says which: by the code of each (`of`), or by the word that stands under it. Null without one. */
export function sizeWords(sizes: readonly { date: InstrumentDate; source: SizeSource; of?: string }[]): string | null {
  const filed = sizes.filter(({ source }) => source === 'filings'), yahoo = sizes.filter(({ source }) => source === 'yahoo'), codes = yahoo.flatMap(({ of }) => of ?? [])
  const whose = !filed.length ? 'Size is Yahoo’s figure' : codes.length ? `The size of ${listed(codes)} is Yahoo’s figure` : 'Where it says Yahoo, size is Yahoo’s figure'
  return [
    ...(filed.length ? [`Size is the net assets of every share class, ${daysOf(filed)}.`] : []),
    ...(yahoo.length ? [`${whose}, ${daysOf(yahoo)}.`] : []),
  ].join(' ') || null
}

/** The most funds of one page that are sent: past it, only the largest come. */
const MOST = 60
export const listedWords = (count: number) => (count >= MOST ? `At most the ${MOST} largest are listed.` : null)
export const waivedWords = (funds: readonly Pick<HeldFund, 'cost'>[]) => (funds.some(({ cost }) => cost?.waived) ? 'A fee waiver can end.' : null)
