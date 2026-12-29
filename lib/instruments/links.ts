import type { ScatterAxis } from './charts-time'
import { formatSignedInstrumentValue } from './format'
import type { InstrumentDate, InstrumentSeries } from './view'

/** Where a link lies, −1 to 1, and of 100 ranges made alike how many hold it. Null where there are too few changes to say. */
export type LinkRange = { value: number; low: number | null; high: number | null; right: number | null }
/**
 * How closely two lines moved together, by order: 1 always together, −1 always opposite. The backend works it out in one place for every page.
 * The range and the luck count every line of the same list (`compared`), so the closest one is not said to be more than it is.
 */
export type Link = LinkRange & {
  /** In 100, how often luck alone puts one of the list at least this far from 0. 0.1 is the least that is said. Null where it cannot be measured. */
  luck: number | null
  compared: number | null
  /** The changes both have, and how many separate ones they are worth. */
  rows: number
  cases: number | null
}

/* Every word about a link. None says that it is true or false: the reader has the range and the luck. */

export const LINK = { kind: 'index', decimals: 2 } as const
export const linkValue = (value: number) => formatSignedInstrumentValue(value, LINK)
export const SCALE = '1 is always together, −1 always opposite'
/** How often of 100, as a whole number: the one way on the whole site, the Lab too. The exact value stays with the exact figures. */
export const wholeOf100 = (value: number) => String(Math.round(Number(value.toPrecision(12))))
/** "9", "32", "less than 1": of 100. */
export const luckOf = (luck: number) => (luck < 1 ? 'less than 1' : luck > 99 ? 'more than 99' : wholeOf100(luck))
export const rangeWords = ({ low, high }: LinkRange) => (low === null || high === null ? null : `${linkValue(low)} to ${linkValue(high)}`)
const UNMEASURED = 'too few changes to measure its range or its luck'
/** Under the name of one, where its link is written beside it. */
export function doubtWords(link: Link): string {
  const range = rangeWords(link)
  return range === null || link.luck === null ? `Only ${link.rows} in common, ${UNMEASURED}` : `Between ${range.replace(' to ', ' and ')}. Luck alone gives a link at least this far from 0 in ${luckOf(link.luck)} of 100`
}
/** The same in a narrow list, whose own words say once what the luck is (`LUCK_IS`). */
export const shortDoubt = (link: Link) => { const range = rangeWords(link); return `${linkValue(link.value)}${range === null || link.luck === null ? `, ${UNMEASURED}` : ` (${range}), luck ${luckOf(link.luck)} in 100`}` }
export const LUCK_IS = 'Luck: how often chance alone gives a link at least this far from 0'
/** What the ranges and the luck of one list count, said once under it. */
export function countedWords(links: readonly Link[]): string | null {
  const compared = Math.max(0, ...links.map((link) => link.compared ?? 0)), right = links.flatMap((link) => link.right ?? [])
  if (!compared || !right.length) return null
  const least = Math.min(...right), most = Math.max(...right), held = `${least === most ? least : `${least} to ${most}`} of 100`
  // One compared with nothing else has no list to count.
  if (compared === 1) return `Each range and each luck count one comparison alone. In ${held} like it, the range holds the link.`
  return `The ranges and the luck count ${compared === 2 ? 'both' : `all ${compared}`} that were compared. In ${held} lists like this one, every range holds its link.`
}

/** One that an instrument is measured against. */
export type Factor = {
  key: string
  name: string
  /** What it is measured by: a fund's symbol, "against other currencies". */
  code: string
  href: string
  axis: ScatterAxis
  /** By window. One its prices do not cover is left out. */
  link: Readonly<Record<string, Link>>
  /** The moves of both in every week they have in common. */
  weeks: { dates: readonly InstrumentDate[]; own: readonly number[]; other: readonly number[] }
  /** The same link over the year before each date, with the range it could lie in: of 100 of these, how many hold it. */
  through: { series: InstrumentSeries; range: readonly { date: InstrumentDate; low: number; high: number }[]; right: number | null }
}

/** What a fund or a coin moved with, by the weekly moves of both. */
export type Links = { ownAxis: ScatterAxis; windows: readonly { key: string; label: string }[]; factors: readonly Factor[] }
