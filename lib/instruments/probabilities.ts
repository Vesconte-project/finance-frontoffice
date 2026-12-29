import type { Every } from './contract'
import { CORRECTED } from './forecasts'
import { formatInstrumentDate, formatInstrumentValue, listed } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentUnit } from './view'

/**
 * How likely a survey holds each range of a policy rate (`/probabilities`): the shape its block draws, and every word about it. The
 * words are for the codes of the answer. Which bank, which survey and which ranges is the backend's to say. The chances are drawn as
 * they came: they can add up to a little more or less than a whole, so nothing here adds them.
 */

export type ChanceRow = {
  key: string
  /** "4.01% to 4.25%", "2.50% or less". */
  name: string
  /** In percent. */
  chance: number
  /** In the edition before, where that asked about the same range. */
  before: number | null
  /** The last policy rate is in it. */
  holdsRate: boolean
}
export type Target = {
  key: string
  /** `day` for a meeting, `year` for the end of one, null for the longer run. */
  every: Extract<Every, 'day' | 'year'> | null
  period: InstrumentDate | null
  ended: boolean
  /** The month its survey is named by: "October 2026". */
  edition: string
  published: InstrumentDate | null
  corrected: boolean
  before: { edition: string; sameRanges: boolean } | null
  rate: { value: number; date: InstrumentDate } | null
  /** The highest range first, as on the scale of a rate. */
  rows: readonly ChanceRow[]
  /** Later ones of its kind were left out. */
  more: boolean
}
/** A newer edition that is not whole: of which target, and whether that one is here from an older edition. */
export type Newer = { edition: string; target: string; shown: boolean }
export type Chances = { survey: string | null; /** The nearest first, the longer run last. */ targets: readonly Target[]; newer: readonly Newer[]; sources: IndicatorSources; links: readonly { label: string; href: string }[] }

const RATE: InstrumentUnit = { kind: 'percent', decimals: 2, most: 4 }
/** As many decimals as it came with. */
export const CHANCE: InstrumentUnit = { kind: 'percent', decimals: 0, most: 2 }
const rateIn = (value: number) => formatInstrumentValue(value, RATE)
export const rangeWords = (from: number | null, to: number | null): string => (from === null ? `${rateIn(to ?? 0)} or less` : to === null ? `${rateIn(from)} or more` : `${rateIn(from)} to ${rateIn(to)}`)

/** Who answers a survey. One without words here is only a survey. */
const ANSWER: Readonly<Record<string, string>> = { 'market-expectations': 'dealers and investors' }
export const askedOf = ({ survey }: Pick<Chances, 'survey'>, { edition }: Target) => `Average answer${survey !== null && Object.hasOwn(ANSWER, survey) ? ` of ${ANSWER[survey]}` : ''}, survey of ${edition}`

const LONGER = 'Longer run'
/** A target in the control. */
export const choiceOf = ({ every, period }: Pick<Target, 'every' | 'period'>) => (period === null ? LONGER : every === 'year' ? `End of ${period}` : formatInstrumentDate(period))
/** The target the page opens on. */
export const openOn = ({ targets }: Chances): Target => targets.find(({ ended }) => !ended) ?? targets[0]

function whenOf({ every, period, ended }: Target): string {
  if (period === null) return ' in the longer run'
  if (every === 'year') return ` at the end of ${period}`
  return ended ? `, asked before the meeting of ${formatInstrumentDate(period)}` : ` after the meeting of ${formatInstrumentDate(period)}`
}
/** The largest chance and what it is of; all that have it, where several do. */
export function chanceWords(target: Target): { chance: string; of: string } | null {
  const most = Math.max(...target.rows.map(({ chance }) => chance)), names = target.rows.flatMap(({ name, chance }) => (chance === most ? [name] : []))
  if (most <= 0) return null
  return { chance: formatInstrumentValue(most, CHANCE), of: `chance${names.length > 1 ? ' each' : ''} of a policy rate of ${listed(names)}${whenOf(target)}` }
}
export const overWords = ({ ended, every, period }: Target) => (!ended || period === null ? null : every === 'year' ? `${period} has ended.` : `The meeting of ${formatInstrumentDate(period)} is over.`)
/** Said beside a target that a newer survey asked about, and beside every one when that is of a target with nothing to show. */
export function newerWords({ newer }: Chances, { key }: Target): string | null {
  const one = newer.find(({ target }) => target === key) ?? newer.find(({ shown }) => !shown)
  return one ? `The survey of ${one.edition} is not complete here yet.` : null
}
export const beforeWords = (chance: number, edition: string) => `${formatInstrumentValue(chance, CHANCE)} in ${edition}`
export const rateWords = ({ value, date }: NonNullable<Target['rate']>) => `Policy rate, ${rateIn(value)} on ${formatInstrumentDate(date)}`
/** What a doubt would ask, under the picture. */
export const notesOf = ({ every, before, published, corrected, more }: Target): string[] => [
  ...(before && !before.sameRanges ? [`The survey of ${before.edition} asked in other ranges.`] : []),
  ...(published ? [`Published ${formatInstrumentDate(published)}.`] : []),
  ...(corrected ? [`${CORRECTED}.`] : []),
  ...(more ? [`Later ${every === 'year' ? 'years' : 'meetings'} are left out.`] : []),
]
