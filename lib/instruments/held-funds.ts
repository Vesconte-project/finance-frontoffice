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

export type HeldFund = {
  key: string
  name: string
  /** Null for one without a page. */
  href: string | null
  /** Percent a year. `waived`: what is left after a fee waiver. */
  cost: { value: number; waived: boolean } | null
  /** Its net assets, with every class of its shares. */
  size: { value: number; currency: string; date: InstrumentDate } | null
  /** Over 12 months, with payouts. */
  change: InstrumentChange | null
  line: readonly number[] | null
  /** Where the figure is there and its money is not. */
  without: { size?: NoMoney; change?: NoMoney }
}

/** One scale for the year of every fund: a calm one is then drawn calm. */
export function lineScale(funds: readonly Pick<HeldFund, 'line'>[]): readonly [number, number] | undefined {
  const values = funds.flatMap(({ line }) => line ?? [])
  return values.length ? [Math.min(...values), Math.max(...values)] : undefined
}

/** The most funds of one page that are sent: past it, only the largest come. */
const MOST = 60
export const listedWords = (count: number) => (count >= MOST ? `At most the ${MOST} largest are listed.` : null)
export const waivedWords = (funds: readonly Pick<HeldFund, 'cost'>[]) => (funds.some(({ cost }) => cost?.waived) ? 'A fee waiver can end.' : null)
