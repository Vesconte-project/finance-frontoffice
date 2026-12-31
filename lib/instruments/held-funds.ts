import { formatInstrumentDate, listed } from './format'
import { acrossNote } from './rate-sources'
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

/** Which figure a size is. `filings`: the net assets, of every class of its shares, on the list the fund filed. Any other is what a data provider gives as its size, which can be the price times the shares: `yahoo`, the name of another, or null for one whose name is not known. */
export type SizeSource = string | null
/** The provider of a size that the fund did not file, as it stands under one. */
export const sizeProvider = (source: SizeSource): string | null => (source === 'filings' ? null : source === 'yahoo' ? 'Yahoo' : source ?? 'Source not known')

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
  /** The two ends of `change` have exchange rates of different sources. */
  acrossRates?: true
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
/** What a size counts, and of which days it is. Where only some are of a data provider it says which: by the code of each (`of`), or by the word that stands under it. Null without one. */
export function sizeWords(sizes: readonly { date: InstrumentDate; source: SizeSource; of?: string }[]): string | null {
  const filed = sizes.filter(({ source }) => source === 'filings'), providers = [...new Set(sizes.map(({ source }) => source))].filter((source) => source !== 'filings')
  return [
    ...(filed.length ? [`Size is the net assets of every share class, ${daysOf(filed)}.`] : []),
    ...providers.map((provider) => {
      const own = sizes.filter(({ source }) => source === provider), codes = own.flatMap(({ of }) => of ?? [])
      const figure = provider === 'yahoo' ? 'Yahoo’s figure' : provider === null ? 'the figure of a source whose name is not available now' : `the figure of ${provider}`
      const whose = sizes.length === own.length ? 'Size is' : codes.length ? `The size of ${listed(codes)} is` : `Where it says ${sizeProvider(provider)}, size is`
      return `${whose} ${figure}, ${daysOf(own)}.`
    }),
  ].join(' ') || null
}

/** The most funds of one page that are sent: past it, only the largest come. */
const MOST = 60
export const listedWords = (count: number) => (count >= MOST ? `At most the ${MOST} largest are listed.` : null)
/** Null where none has such a change. */
export const acrossWords = (funds: readonly Pick<HeldFund, 'change' | 'acrossRates'>[]) => acrossNote(funds.flatMap(({ change, acrossRates }) => (change ? [{ period: '1 year', across: acrossRates === true }] : [])))
export const waivedWords = (funds: readonly Pick<HeldFund, 'cost'>[]) => (funds.some(({ cost }) => cost?.waived) ? 'A fee waiver can end.' : null)
