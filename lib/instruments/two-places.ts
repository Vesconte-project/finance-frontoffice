import type { RateView } from './currency'
import { asWritten } from './format'
import type { IndicatorSources } from './indicator'
import { oneOfMoney } from './money-words'
import { decimalsOf } from './rates-reader'
import type { BankStudy, YieldStudy } from './rates'
import { readAt, recountsOf, timed, timeOf } from './series'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesGap, SeriesPoint, SeriesRange } from './view'

/**
 * The rates of a currency beside those of another, from the page of each central bank. The only arithmetic is the
 * difference of two figures of one day, or of one month: a rate less inflation comes worked out, and so does the gap
 * between two yields that do not count a year alike. A quarter stands at its last month, whose rate it has.
 */

/** A currency and what its central bank's page says. */
export type Place = { code: string; bank: BankStudy }
export type PairView = RateView & { unit: InstrumentUnit; gaps: readonly SeriesGap[]; /** What the reader has to know to read the two together. */ note: string | null }
/** Each is null where one of the two places has none of it. */
export type TwoPlaces = { policy: PairView | null; yields: PairView | null; afterInflation: PairView | null; sources: IndicatorSources }

type Line = Pick<InstrumentSeries, 'label' | 'points' | 'draw' | 'breaks'> & { gaps?: readonly SeriesGap[] }
const KEYS = ['own', 'other'] as const
/** The date a figure stands at beside another. */
const placeOf = ({ date, at = date }: SeriesPoint) => at
/** A quarter's rate is the one at its end, and its date is its first day: beside a month it stands at its last one. */
const endOf = (date: InstrumentDate): InstrumentDate | null => { const [, year, quarter] = /^(\d{4})-Q([1-4])$/.exec(date) ?? []; return quarter ? `${year}-${String(Number(quarter) * 3).padStart(2, '0')}` : null }
const atItsEnd = (points: readonly SeriesPoint[]): SeriesPoint[] => points.map((point) => { const at = endOf(point.date); return at ? { ...point, at } : point })
const gapsToTheirEnd = (gaps: readonly SeriesGap[]): SeriesGap[] => gaps.map((gap) => { const until = endOf(gap.to); return until ? { ...gap, until } : gap })
const last = (points: readonly SeriesPoint[]) => points[points.length - 1]

/** A rate moves a few times a year, and a figure of a month once: a shorter window would hold no line. */
const WINDOWS = ['1Y', '5Y', '10Y', 'All']
/** The windows of the bank that goes back further, as far as either line goes. */
function rangesOf(places: readonly Place[], lines: readonly Line[]): SeriesRange[] {
  const first = lines.map(({ points }) => points[0].date).sort((one, two) => timeOf(one) - timeOf(two))[0], [longest] = places.map(({ bank }) => bank.view.ranges).sort((one, two) => two.length - one.length)
  return longest.filter(({ key, from }) => WINDOWS.includes(key) && (key === 'All' || timeOf(from) > timeOf(first))).map(({ key, from }) => ({ key, from: key === 'All' ? first : from, changes: [] }))
}

/** What a line has on a date: a rate in force until the next one, or the figure that stands at that very date. */
function on({ points, draw, breaks, gaps = [] }: Line, date: InstrumentDate): SeriesPoint | undefined {
  if (draw !== 'steps') return points.find((point) => placeOf(point) === date)
  const held = readAt(timed(points, -Infinity), timeOf(date), true, gaps, recountsOf({ points, breaks }))
  return held ? { date, value: held.value } : undefined
}
/** The difference and the figures of both lines on its date, which are what the reader sees beside it. No decimal of a rate is lost. */
function less(codes: readonly string[], sent: number, lines: readonly Line[], date: InstrumentDate, { decimals, counted = '' }: { decimals?: number; counted?: string } = {}): RateView['gap'] {
  const value = asWritten(sent, 4)
  return { label: `${codes.map(oneOfMoney).join(' less ')}${counted}`, value, unit: { kind: 'points', decimals: decimals ?? decimalsOf(value) }, on: Object.fromEntries(lines.map((line, at) => [KEYS[at], on(line, date)!])) }
}
/** The difference on the last date that both lines have. One written with fewer decimals than were sent is of the figures as written. */
function gapOf(lines: readonly Line[], codes: readonly string[], decimals?: number): RateView['gap'] {
  const [own, other] = lines, date = own.draw === 'steps' ? lines.map(({ points }) => last(points).date).sort()[0] : own.points.map(placeOf).filter((place) => on(other, place)).at(-1)
  const [one, two] = date ? [on(own, date), on(other, date)] : [], written = (value: number) => (decimals === undefined ? value : asWritten(value, decimals))
  return date === undefined || one === undefined || two === undefined ? undefined : less(codes, written(one.value) - written(two.value), lines, date, { decimals })
}

const pairOf = (places: readonly Place[], lines: readonly Line[], unit: InstrumentUnit, gap: RateView['gap'], note: string | null): PairView => ({
  series: lines.map(({ label, points, draw, breaks }, at) => ({ key: KEYS[at], label, points, ...(draw ? { draw } : {}), ...(breaks ? { breaks } : {}) })),
  ranges: rangesOf(places, lines), unit, gap, note, gaps: lines.flatMap(({ gaps = [] }, at) => gaps.map((one) => ({ ...one, series: KEYS[at] }))),
})
const readingOf = ({ bank }: Place, key: string) => bank.view.measures.find((one) => one.key === key)

function yieldsOf(places: readonly Place[], curve: YieldStudy | null): PairView | null {
  const held = places.map((place) => ({ bonds: place.bank.bonds, ten: readingOf(place, 'ten_year_yield') }))
  if (!held.every(({ bonds, ten }) => bonds && ten)) return null
  const lines = held.map(({ bonds, ten }): Line => ({ label: bonds!.of, points: ten!.points, breaks: ten!.breaks, gaps: ten!.gaps })), codes = places.map(({ code }) => code), [own, other] = held.map(({ bonds }) => bonds!), unit = held[0].ten!.unit
  if (own.counted !== null && own.counted === other.counted) return pairOf(places, lines, unit, gapOf(lines, codes, 2), null)
  // It comes less the yield of the place it is against, and is read from the page's own currency.
  const sent = curve?.gap && own.of !== other.of && [own.of, other.of].includes(curve.gap.against) ? curve.gap.series.points.filter(({ date }) => lines.every((line) => on(line, date) !== undefined)).at(-1) : undefined
  return pairOf(places, lines, unit, sent ? less(codes, curve!.gap!.against === own.of ? -sent.value : sent.value, lines, sent.date, { decimals: 2, counted: ', counted the same way' }) : undefined, 'The yields are as published, and the two do not count a year the same way.')
}

function afterNote(lines: readonly Line[]): string {
  const quarters = lines.filter(({ points }) => last(points).at).length
  return `The rate at the end of each ${quarters === 0 ? 'month' : quarters === lines.length ? 'quarter' : 'month or quarter'}, less the 12-month rise in consumer prices.${quarters % lines.length ? ' A quarter is compared with its last month.' : ''}`
}

/** `curve` is the page of the bonds whose gap to the other place's is worked out. */
export function twoPlaces(own: Place, other: Place, curve: YieldStudy | null): TwoPlaces {
  const places = [own, other], codes = places.map(({ code }) => code)
  const rates = places.map(({ bank }): Line => ({ label: bank.full, points: bank.view.series[0].points, draw: bank.view.series[0].draw, breaks: bank.view.series[0].breaks, gaps: bank.view.gaps }))
  const left = places.map((place) => readingOf(place, 'less_inflation'))
  const yields = yieldsOf(places, curve), afterInflation = left.every((one) => one !== undefined)
    ? ((lines: readonly Line[]) => pairOf(places, lines, left[0]!.unit, gapOf(lines, codes, 1), afterNote(lines)))(left.map((one, at) => ({ label: places[at].bank.full, points: atItsEnd(one!.points), breaks: one!.breaks, gaps: gapsToTheirEnd(one!.gaps ?? []) })))
    : null
  /** By the names the banks' pages have for them, the blocks of this one. */
  const blocks: Readonly<Record<string, string | null>> = { 'Policy rate': 'Policy rates', '10-year yield': yields && 'Yields in both currencies', 'Gap to the euro area': yields?.gap ? 'Yields in both currencies' : null, 'Less inflation': afterInflation && 'Policy rate after inflation' }
  const drawn = (names: readonly string[]) => [...new Set(names.flatMap((name) => blocks[name] ?? []))]
  return {
    policy: pairOf(places, rates, own.bank.view.unit, gapOf(rates, codes), places.flatMap(({ bank }) => bank.main ?? []).join(' ') || null),
    yields, afterInflation,
    // The yields are as published, and the page says of every gap at once whose it is.
    sources: [...own.bank.sources, ...other.bank.sources, ...(curve && yields?.gap ? curve.sources : [])].map(({ figures, ours, ...source }) => ({ ...source, figures: drawn(figures), ours: drawn(ours.filter((name) => name !== 'Gap to the euro area')) })).filter(({ figures }) => figures.length),
  }
}
