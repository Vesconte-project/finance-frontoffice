import { formatInstrumentDate, formatSignedInstrumentValue } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate } from './view'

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
/** How often of 100 as a whole number, as the Model Lab writes it. */
export const wholeOf100 = (value: number) => String(Math.round(Number(value.toPrecision(12))))
/** "3.4", "32", "less than 1": of 100. Under 10 the decimal stays, because a range leaves out 0 at 5 and not at 5.4. */
export const luckOf = (luck: number) => (luck < 1 ? 'less than 1' : luck > 99 ? 'more than 99' : String(luck < 10 ? luck : Math.round(luck)))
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

/* ---------- The Correlation block ---------- */

/** The moves in some of the weeks, in percent: how many weeks, their average, and the middle half of them. */
export type Fifth = { weeks: number; average: number; low: number; high: number }
/** `acrossZero`: whether the range has 0 in it, as the backend says. Null where the link has no range. */
export type RangedLink = { link: Link; acrossZero: boolean | null }
/** What one moved in the worst and in the best fifth of the weeks of the main asset. Both or neither. */
export type Fifths = { worst: Fifth; best: Fifth }
/** One of the separate ten years before the last. `standIn`: measured with what stands in for the fund. */
export type Stretch = RangedLink & { firstYear: number; lastYear: number; from: InstrumentDate; to: InstrumentDate; standIn: boolean }
/** One that an instrument is measured against. */
export type Factor = {
  key: string
  name: string
  /** What it is measured by: a fund's symbol, "against other currencies". */
  code: string
  href: string
  /** By window. One its prices do not cover is left out. */
  windows: Readonly<Record<string, RangedLink & { moves: Fifths | null }>>
  /** Newest first. */
  earlier: readonly Stretch[]
  /** What stands in for the fund before its first year, and how it is counted. */
  standIn: { kind: string; name: string; before: number; basis: string } | null
  /** The first month both have, when that is after the start of the longest window. */
  since: InstrumentDate | null
}
/** The main asset in a window: the weeks that every line has, and its own moves in the worst and the best of them. */
export type OwnMoves = { weeks: number; from: InstrumentDate | null; to: InstrumentDate | null; moves: Fifths | null; /** There are too few weeks, or too many alike, for a worst and a best fifth of them. */ unmeasured: boolean }
/** What every fund is measured against, as `families.exposure.others` of the backend's policy. One of them is not measured against itself. */
const BESIDE_FUNDS = ['SPY', 'IWM', 'VGK', 'EWJ', 'MCHI', 'TLT', 'AGG', 'DBC']
/** How many rows a fund will have, before they come. */
export const rowsBeside = (fund: string) => BESIDE_FUNDS.filter((one) => one !== fund.toUpperCase()).length
/** What an instrument moved with, by the weekly moves of both. */
export type Links = { own: string; windows: readonly { key: string; label: string }[]; moves: Readonly<Record<string, OwnMoves>>; factors: readonly Factor[]; /** Where the site answers with `LinksThrough` of them. */ address: string }
/** One of them through time: its link over the year before each date, with the range, which holds it in `right` of 100, and the moves of both in every week. */
export type LinkThrough = {
  points: readonly { date: InstrumentDate; value: number }[]
  range: readonly { date: InstrumentDate; low: number; high: number }[]
  right: number | null
  weeks: { dates: readonly InstrumentDate[]; own: readonly number[]; other: readonly number[] }
}
/** By the key of each. */
export type LinksThrough = Readonly<Record<string, LinkThrough>>
/** The same on the page of an index or a coin. `money`: what the moves are counted in, null when each is in its own. */
export type MarketLinks = { found: Links | null; money: string | null; missing: 'no_rate' | null; sources: IndicatorSources }

const MOVE = { kind: 'percent', decimals: 1 } as const
export const moveWords = (value: number) => formatSignedInstrumentValue(value, MOVE)
/** "+0.2% to +1.2%". */
export const halfWords = ({ low, high }: Fifth) => `${moveWords(low)} to ${moveWords(high)}`
/** Nothing where the backend does not say on which side of 0 the range is. */
export const directionWords = ({ link, acrossZero }: RangedLink) => (acrossZero === null ? null : acrossZero ? 'No clear direction' : link.value < 0 ? 'Opposite' : 'Together')
/** "Under 1%", "15%": the same steps as `luckOf`. */
export const luckShare = ({ luck }: Link) => (luck === null ? 'Not measured' : luck < 1 ? 'Under 1%' : luck > 99 ? 'Over 99%' : `${luckOf(luck)}%`)
/** "1987–96", "1997–2006". */
export const yearsOf = ({ firstYear, lastYear }: Pick<Stretch, 'firstYear' | 'lastYear'>) => (firstYear === lastYear ? String(firstYear) : `${firstYear}\u2013${Math.floor(firstYear / 100) === Math.floor(lastYear / 100) ? String(lastYear).slice(2) : lastYear}`)
/** In place of what was not measured: since when it could be, where that is known. */
export const absentWords = ({ since }: Pick<Factor, 'since'>) => (since ? `Both since ${formatInstrumentDate(since)}` : 'Not measured')
/** The last `count` weeks as dots. Ten years of them are one ink blot: every third is drawn. */
export function weeksDrawn(line: LinkThrough | undefined, count: number): { items: { date: InstrumentDate; own: number; other: number }[]; every: number } {
  const every = count > 200 ? 3 : 1, dates = line?.weeks.dates ?? [], first = Math.max(0, dates.length - count)
  return { every, items: line && count ? dates.slice(first).flatMap((date, index, all) => ((all.length - 1 - index) % every ? [] : [{ date, own: line.weeks.own[first + index], other: line.weeks.other[first + index] }])) : [] }
}
/** The earlier stretches on one line each, oldest to newest: broken where one is missing between two, and where what was measured changes. */
export function joinedStretches(earlier: readonly Stretch[]): { key: string; from: number; to: number }[] {
  return earlier.slice(1).flatMap((older, index) => {
    const newer = earlier[index], ends = [older.link.value, newer.link.value]
    return older.standIn === newer.standIn && newer.firstYear - older.lastYear <= 2 ? [{ key: `${older.firstYear}-${newer.firstYear}`, from: Math.min(...ends), to: Math.max(...ends) }] : []
  })
}

/** What the luck and the ranges of the list count, a sentence each. Null where none was measured. */
export function listWords(links: readonly Link[]): { luck: string; ranges: string } | null {
  const compared = Math.max(0, ...links.map((link) => link.compared ?? 0)), right = links.flatMap((link) => link.right ?? [])
  if (!compared || !right.length) return null
  const least = Math.min(...right), most = Math.max(...right), held = least === most ? `${least}%` : `${least}% to ${most}%`
  // Some that were compared can be left out of the list that is drawn.
  if (compared > links.length) return { luck: `share of lists of ${compared} unrelated others with a link at least this far from 0.`, ranges: `The ranges and the luck count ${compared === 2 ? 'both' : `all ${compared}`} that were compared. In ${held} of lists like this one, every range holds its link.` }
  if (compared === 1) return { luck: 'share of unrelated others with a link at least this far from 0.', ranges: `The range holds the link in ${held} of cases like this one.` }
  return { luck: `share of lists of ${compared} unrelated others with a link at least this far from 0.`, ranges: `${compared === 2 ? 'Both ranges' : `All ${compared} ranges`} hold their links in ${held} of lists like this one.` }
}

/* ---------- Where it is drawn ---------- */

/** Dots closer than `apart` do not cover each other: each takes the first free step off the line, 0, then 1 over, 1 under, 2 over. In the order given. */
export function stepsApart(values: readonly number[], apart: number): number[] {
  const steps: number[] = []
  const near = (at: number) => values.flatMap((value, other) => (other < at && Math.abs(value - values[at]) < apart ? [steps[other]] : []))
  values.forEach((_, at) => { const taken = near(at); let step = 0; while (taken.includes(step)) step = step > 0 ? -step : 1 - step; steps.push(step) })
  return steps
}

export type EndLabel = { stretch: Stretch; end: 'low' | 'high'; /** Beside its dot, or under the line where there is no room beside it. */ under: boolean }
/** How much of the line, which is 2 long, the words beside a dot take. */
const WORDS = 0.62
/** The lowest and the highest of the earlier stretches, each named once, where its words cover nothing. */
export function endLabels(earlier: readonly Stretch[]): EndLabel[] {
  if (!earlier.length) return []
  const order = [...earlier].sort((a, b) => a.link.value - b.link.value), low = order[0], high = order[order.length - 1]
  if (order.length === 1) return [{ stretch: low, end: 1 - low.link.value >= WORDS ? 'high' : 'low', under: false }]
  return [{ stretch: low, end: 'low', under: low.link.value + 1 < WORDS }, { stretch: high, end: 'high', under: 1 - high.link.value < WORDS }]
}
/** Where the two ends of a range are written: each on its side, or both on the side that has room. */
export const rangePlace = ({ low, high }: LinkRange): 'both' | 'before' | 'after' => (low !== null && low < -0.76 ? 'after' : high !== null && high > 0.86 ? 'before' : 'both')
