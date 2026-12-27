import { formatInstrumentDate, formatInstrumentValue } from './format'
import type { HeldFund } from './held-funds'
import type { InstrumentDate } from './view'

/** The funds that hold the bonds of a page, a government's or those of companies. `bond-funds-reader.ts` reads them; the words are here. */

/** Until its bonds are repaid: on average by their weight, and the years that hold the middle 80% of it. A few long bonds can put the average past those. */
export type YearsLeft = { average: number; from: number; to: number }
const NO_YEARS = {
  no_list: { reason: 'No public list', detail: 'We have no public list of what the fund owns.' },
  old_list: { reason: 'Old list', detail: 'Its newest public list is more than a year old.' },
  no_maturities: { reason: 'No repayment dates', detail: 'No bond on its list has a repayment date still ahead.' },
  few_dated: { reason: 'Few repayment dates', detail: 'Less than 90% of its bonds, by weight, have a repayment date.' },
  pending: { reason: 'Not available now', detail: 'Its list is still being added up.' },
  unknown: { reason: 'Not known' },
} as const satisfies Record<string, { reason: string; detail?: string }>
export type NoYears = keyof typeof NO_YEARS
export const isNoYears = (code: string): code is NoYears => Object.hasOwn(NO_YEARS, code)
export const whyNoYears = (why: NoYears): { reason: string; detail?: string } => NO_YEARS[why]

export type BondFund = HeldFund & {
  /** Which companies it lends to, where that tells the funds apart. */
  says: string | null
  /** The day of its newest public list: the years are counted from it. */
  date: InstrumentDate | null
  years: YearsLeft | null
  why: NoYears | null
}
export type BondFundGroups = readonly { key: string; /** Null where there is nothing to tell apart. */ title: string | null; funds: readonly BondFund[] }[]
/** `not_here`: no list tells the bonds of this issuer, so there will be no such funds. `pending`: they are still being worked out. */
export type BondFunds = { none: 'not_here' | 'pending' } | { groups: BondFundGroups }

/** Whether it is known that there are none to draw, today or tomorrow: the chapter is then not on the page. */
export const isFundless = (data: BondFunds | null) => data !== null && 'none' in data && data.none === 'not_here'
/** Why there are none, where the place of the block was already on the page. */
export const NO_FUNDS = { reason: 'Not known', detail: 'No public list tells which funds hold them.' } as const

const STEPS = [1, 2, 5, 10, 20, 50], MOST_STEPS = 4
/** The years written over the bars, from zero past the longest. Null where no fund has any. */
export function yearsScale(funds: readonly Pick<BondFund, 'years'>[]): readonly number[] | null {
  const ends = funds.flatMap(({ years }) => (years ? [years.average, years.to] : []))
  if (!ends.length) return null
  const last = Math.max(...ends), step = STEPS.find((one) => last <= one * MOST_STEPS) ?? Math.ceil(last / MOST_STEPS)
  return Array.from({ length: Math.max(1, Math.ceil(last / step)) + 1 }, (_, index) => index * step)
}
export const inYears = (value: number) => formatInstrumentValue(value, { kind: 'index', decimals: 1 })
export const yearsWords = ({ average, from, to }: YearsLeft) => `${inYears(average)} years on average, the middle 80% from ${inYears(from)} to ${inYears(to)}`

/** What a size counts, and of which days it is. Null without one. */
export function sizeWords(dates: readonly InstrumentDate[]): string | null {
  const days = [...dates].sort(), first = days[0], last = days.at(-1)
  if (!first || !last) return null
  return `Size is the net assets of every share class, ${first === last ? 'as of' : 'on each fund’s date:'} ${formatInstrumentDate(first)}${first === last ? '' : ` to ${formatInstrumentDate(last)}`}.`
}
