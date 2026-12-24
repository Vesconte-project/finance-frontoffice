import 'server-only'
import { instantIn, timeZonePlace } from '../format-date'
import { day, each, flag, number, object, oneOf, orNull, PERIOD, points, readingOf, refuse, unitOf, usualWords, words, type Raw, type Read } from './contract'
import { formatInstrumentDate } from './format'
import { EARLY, type IndicatorReleases, type IndicatorStudy, type NextRelease, type ReleaseFigure, type ReleaseRow } from './indicator'
import type { StudyMeasure } from './study'
import type { InstrumentChange, InstrumentDate, SeriesGap, SeriesPoint, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of an indicator. It sends codes and figures; the words
 * are written here. Its figures are of whole months, sent by their first day.
 */

/** What each kind of rate is, under the page's name. */
const SAYS = { change_12m: 'Change in prices over 12 months' } as const
const READING = { pace_3m: { label: 'Last 3 months', name: 'Prices over the last 3 months, as a yearly rate, without seasonal swings' } } as const
/** The names of its figures, beside who published each. */
const FIGURE = { change_12m: 'Rate', pace_3m: READING.pace_3m.label } as const
const NOT_PUBLISHED = 'Not published'
const DECIMALS = 1

const month: Read<InstrumentDate> = (value, where) => { const read = day(value, where); return read.endsWith('-01') ? read.slice(0, 7) : refuse(where) }
const monthly = (list: readonly SeriesPoint[]): SeriesPoint[] => list.map(({ date, value }) => ({ date: date.slice(0, 7), value }))
/** The months a line has no figure of. A figure can need another month than its own: the same one a year before. */
const gapsOf = (value: unknown, where: string, series?: string): SeriesGap[] => each((item, at): SeriesGap => {
  const gap = object(item, at), date = month(gap.date, `${at}.date`), without = each(month)(gap.without, `${at}.without`)
  const reason = without.includes(date) || !without.length ? NOT_PUBLISHED : `${without.map(formatInstrumentDate).join(' and ')} ${without.length > 1 ? 'were' : 'was'} not published`
  return { from: date, to: date, reason, ...(series ? { series } : {}) }
})(value, where)

function headOf(payload: unknown, id: string): { raw: Raw; name: string } {
  const raw = object(payload, 'answer'), head = object(raw.instrument, 'instrument')
  if (head.id !== id) refuse('instrument.id')
  oneOf('macro')(head.kind, 'instrument.kind')
  return { raw, name: words(head.name, 'instrument.name') }
}
const sourcesOf = (raw: Raw) => each((item, at) => { const source = object(item, at); return { words: words(source.attribution, `${at}.attribution`), figures: each(oneOf('change_12m', 'pace_3m'))(source.figures, `${at}.figures`).map((key) => FIGURE[key]) } })(raw.sources, 'sources')
const percentOf = (value: unknown, where: string) => { const unit = unitOf(value, where); return unit?.kind === 'percent' ? unit : refuse(where) }

function changeOf(value: unknown, where: string, key?: string): InstrumentChange {
  const raw = object(value, where), from = month(raw.from, `${where}.from`)
  oneOf('points')(raw.unit, `${where}.unit`)
  const period = key && Object.hasOwn(PERIOD, key) ? PERIOD[key as keyof typeof PERIOD] : `since ${formatInstrumentDate(from)}`
  return { value: number(raw.value, `${where}.value`), unit: 'points', decimals: DECIMALS, tone: 'neutral', period }
}

/** The first chapter of its page, and what its band says. Null when no figure of it is held. */
export function readIndicatorStudy(payload: unknown, id: string): IndicatorStudy | null {
  const { raw, name } = headOf(payload, id), lines = each(object)(raw.series, 'series')
  if (!lines.length) return null
  oneOf('month')(raw.every, 'every')
  const unit = percentOf(raw.unit, 'unit'), said = object(raw.value, 'value'), says = oneOf('change_12m')(said.says, 'value.says')
  const series = lines.map((line, index) => ({ key: words(line.key, `series[${index}].key`), label: words(line.name, `series[${index}].name`), points: monthly(points(line.points, `series[${index}].points`)) }))
  const gaps = lines.flatMap((line, index) => gapsOf(line.gaps, `series[${index}].gaps`, series[index].key))
  const ranges = each((item, where): SeriesRange => {
    const range = object(item, where), key = words(range.key, `${where}.key`)
    return { key, from: month(range.from, `${where}.from`), changes: each((change, at) => ({ ...changeOf(change, at, key), series: words(object(change, at).series, `${at}.series`) }))(range.changes, `${where}.changes`) }
  })(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  const years = new Set<number>()
  const measures = each((item, where): StudyMeasure => {
    const one = object(item, where), key = oneOf('pace_3m')(one.key, `${where}.key`), { points: held, place, usual, draw, years: over } = readingOf(one, where)
    if (usual) years.add(over)
    return { key, ...READING[key], unit: percentOf(one.unit, `${where}.unit`), draw, points: monthly(held), gaps: gapsOf(one.gaps, `${where}.gaps`), place, ...(usual ? { usual } : {}) }
  })(raw.measures, 'measures')
  return {
    name, line: SAYS[says], from: orNull(day)(raw.knownFrom, 'knownFrom'), sources: sourcesOf(raw),
    value: { value: number(said.value, 'value.value'), unit: percentOf(said.unit, 'value.unit'), dateLabel: flag(said.early, 'value.early') ? EARLY : 'Month', date: month(said.date, 'value.date') },
    change: orNull((value, where) => changeOf(value, where))(raw.change, 'change'),
    view: { series, unit, ranges, measures, gaps, ...(years.size ? { usualLabel: usualWords([...years]) } : {}) },
  }
}

const figure: Read<ReleaseFigure> = (value, where) => { const raw = object(value, where); return { value: number(raw.value, `${where}.value`), early: flag(raw.early, `${where}.early`) } }
const ZONE = /^[A-Za-z_]+(\/[A-Za-z_-]+)+$/, CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

function nextOf(value: unknown, where: string): NextRelease {
  const raw = object(value, where), date = day(raw.date, `${where}.date`), time = orNull(words)(raw.time, `${where}.time`), zone = orNull(words)(raw.timezone, `${where}.timezone`)
  if ((time && !CLOCK.test(time)) || (zone && !ZONE.test(zone))) refuse(`${where}.time`)
  const at = time && zone ? instantIn(date, time, zone) ?? refuse(`${where}.timezone`) : null
  return { date, period: month(raw.period, `${where}.period`), again: flag(raw.again, `${where}.again`), clock: at ? { time: time!, place: `${timeZonePlace(zone!)} time`, at } : null }
}

/** What it published since its releases are followed, and what comes next. Null when nothing of it is held. */
export function readIndicatorReleases(payload: unknown, id: string): IndicatorReleases | null {
  const { raw, name } = headOf(payload, id), says = orNull(oneOf('change_12m'))(raw.says, 'says')
  if (!says) return null
  const seen = new Set<InstrumentDate>()
  const rows = each((item, where): ReleaseRow => {
    const one = object(item, where), first = orNull(figure)(one.first, `${where}.first`), now = orNull(figure)(one.now, `${where}.now`)
    const here = orNull(day)(one.seen, `${where}.seen`), later = orNull(object)(one.later, `${where}.later`)
    const again = later && { date: day(later.date, `${where}.later.date`), seen: orNull(day)(later.seen, `${where}.later.seen`) }
    for (const at of [here, again?.seen]) if (at) seen.add(at)
    return {
      period: month(one.period, `${where}.period`), date: orNull(day)(one.date, `${where}.date`),
      first: first ?? (!here ? { missing: NOT_PUBLISHED } : now ? { missing: 'Not recorded', detail: 'Published before we saw it' } : { missing: 'Not calculated' }),
      now: now ?? { missing: here ? 'Not calculated' : NOT_PUBLISHED },
      full: again?.seen && now && !now.early ? again.date : null,
    }
  })(raw.releases, 'releases')
  const next = orNull(nextOf)(raw.next, 'next'), planned = orNull(day)(raw.calendarFrom, 'calendarFrom'), on = orNull(day)(raw.knownOn, 'knownOn')
  if (rows.some((row, index) => index > 0 && row.period >= rows[index - 1].period)) refuse('releases')
  return { name, unit: percentOf(raw.unit, 'unit'), next: next ?? (planned && (!on || planned <= on) ? 'none' : null), rows, from: orNull(day)(raw.knownFrom, 'knownFrom'), brought: [...seen], sources: sourcesOf(raw) }
}
