import 'server-only'
import { instantIn, timeZonePlace } from '../format-date'
import { breaksOf, day, each, flag, headOf, maybe, month, monthly, NOT_PUBLISHED, number, object, oneOf, onlyRecounted, orNull, PERIOD, periodGaps as gapsOf, points, readingOf, refuse, sourcesIn, unitOf, usualWords, words, type Raw, type Read } from './contract'
import { formatInstrumentDate } from './format'
import { instrumentHref } from './href'
import { EARLY, type IndicatorCountries, type IndicatorCountry, type IndicatorReleases, type IndicatorStudy, type NextRelease, type ReleaseFigure, type ReleaseRow } from './indicator'
import type { StudyMeasure } from './study'
import type { InstrumentChange, InstrumentDate, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of an indicator. It sends codes and figures; the words
 * are written here. Its figures are of whole months, sent by their first day.
 */

/** What a rate that is itself the figure is a share of, by the name our catalogue gives it. One without a line here keeps that name. */
const SHARE_OF: Readonly<Record<string, string>> = { 'Unemployment rate': 'Share of the labour force' }
/**
 * Its title in our catalogue says what it is, in which definition and, last, its place: "Unemployment rate, aged 16 and over, seasonally
 * adjusted: United States". The page's name has the place already, so it stays only where it says more: "euro area, its 21 countries".
 */
function levelOf(title: string) {
  const [what, place] = title.split(': '), [label, ...how] = what.split(', ')
  const line = [Object.hasOwn(SHARE_OF, label) ? SHARE_OF[label] : label, ...how].join(', ')
  return { line: place?.includes(', ') ? `${line}: ${place}` : line, label }
}
/** What each kind of rate is, under the page's name, and what the rate itself is called. */
const SAYS = {
  change_12m: () => ({ line: 'Change in prices over 12 months', label: 'Inflation rate' }),
  rate: (raw: Raw) => levelOf(words(object(raw.rate, 'rate').name, 'rate.name')),
} as const
const saysOf = oneOf('change_12m', 'rate')
const READING = { pace_3m: { label: 'Last 3 months', name: 'Prices over the last 3 months, as a yearly rate, without seasonal swings' } } as const
/** The names of its figures, beside who published each. */
const FIGURE = { change_12m: SAYS.change_12m().label, rate: 'Rate', pace_3m: READING.pace_3m.label } as const
const isReading = (key: string): key is keyof typeof READING => Object.hasOwn(READING, key)
const DECIMALS = 1

const percentOf = (value: unknown, where: string) => { const unit = unitOf(value, where); return unit?.kind === 'percent' ? unit : refuse(where) }

function changeOf(value: unknown, where: string, key?: string): InstrumentChange {
  const raw = object(value, where), from = month(raw.from, `${where}.from`)
  oneOf('points')(raw.unit, `${where}.unit`)
  const period = key && Object.hasOwn(PERIOD, key) ? PERIOD[key as keyof typeof PERIOD] : `since ${formatInstrumentDate(from)}`
  return { value: number(raw.value, `${where}.value`), unit: 'points', decimals: DECIMALS, tone: 'neutral', period }
}

/** The first chapter of its page, and what its band says. Null when no figure of it is held. */
export function readIndicatorStudy(payload: unknown, id: string): IndicatorStudy | null {
  const { raw, name } = headOf(payload, id, 'macro'), lines = each(object)(raw.series, 'series')
  if (!lines.length) {
    const only = onlyRecounted(raw, 'month')
    // Only a change over a year has two ends that can be counted in two ways. The backend then names no source and no day it is known from.
    return only && { name, ...SAYS.change_12m(), from: maybe(day)(raw.knownFrom, 'knownFrom'), sources: sourcesIn(raw.sources ?? [], FIGURE), value: null, change: null, view: null, ...only }
  }
  oneOf('month')(raw.every, 'every')
  const unit = percentOf(raw.unit, 'unit'), said = object(raw.value, 'value'), says = saysOf(said.says, 'value.says')
  const series = lines.map((line, index) => ({ key: words(line.key, `series[${index}].key`), label: words(line.name, `series[${index}].name`), points: monthly(points(line.points, `series[${index}].points`)), ...breaksOf(line, `series[${index}]`, 'month') }))
  const gaps = lines.flatMap((line, index) => gapsOf(line.gaps, `series[${index}].gaps`, 'month', series[index].key))
  const ranges = each((item, where): SeriesRange => {
    const range = object(item, where), key = words(range.key, `${where}.key`)
    return { key, from: month(range.from, `${where}.from`), changes: each((change, at) => ({ ...changeOf(change, at, key), series: words(object(change, at).series, `${at}.series`) }))(range.changes, `${where}.changes`) }
  })(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  const ranged: { label: string; years: number }[] = []
  const now = month(said.date, 'value.date')
  const measures = each((item, where): StudyMeasure[] => {
    const one = object(item, where), key = words(one.key, `${where}.key`)
    // The backend can have a reading before the page has words for it.
    if (!isReading(key)) { console.error('[indicator]', `A reading without words here is left out: ${key}`); return [] }
    const { points: held, place, usual, draw, of, years: over } = readingOf(one, where), last = month(of, `${where}.place.date`)
    if (usual) ranged.push({ label: READING[key].label, years: over })
    return [{ key, ...READING[key], ...(last === now ? {} : { of: last }), unit: percentOf(one.unit, `${where}.unit`), draw, points: monthly(held), gaps: gapsOf(one.gaps, `${where}.gaps`), ...breaksOf(one, where, 'month'), place, ...(usual ? { usual } : {}) }]
  })(raw.measures, 'measures').flat()
  return {
    name, ...SAYS[says](raw), from: orNull(day)(raw.knownFrom, 'knownFrom'), sources: sourcesIn(raw.sources, FIGURE),
    value: { value: number(said.value, 'value.value'), unit: percentOf(said.unit, 'value.unit'), dateLabel: flag(said.early, 'value.early') ? EARLY : 'Month', date: now },
    change: orNull((value, where) => changeOf(value, where))(raw.change, 'change'),
    view: { series, unit, ranges, measures, gaps, ...(ranged.length ? { usualLabel: usualWords(ranged) } : {}) },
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
  const { raw, name } = headOf(payload, id, 'macro'), says = orNull(saysOf)(raw.says, 'says')
  if (!says) return null
  const seen = new Set<InstrumentDate>()
  const rows = each((item, where): ReleaseRow => {
    const one = object(item, where), first = orNull(figure)(one.first, `${where}.first`), now = orNull(figure)(one.now, `${where}.now`)
    const here = orNull(day)(one.seen, `${where}.seen`), later = orNull(object)(one.later, `${where}.later`)
    const again = later && { date: day(later.date, `${where}.later.date`), seen: orNull(day)(later.seen, `${where}.later.seen`) }
    // Nothing of this month came before its last date: that one brought the first figure, whatever day was due before.
    const due = orNull(day)(one.date, `${where}.date`)
    const moved = here && again && here >= again.date
    for (const at of [here, again?.seen]) if (at) seen.add(at)
    return {
      period: month(one.period, `${where}.period`), date: moved ? (first && again.date) : due,
      first: first ?? (!here ? { missing: NOT_PUBLISHED } : now ? { missing: 'Not recorded', detail: 'We did not see it come out' } : { missing: 'Not calculated' }),
      now: now ?? { missing: here ? 'Not calculated' : NOT_PUBLISHED },
      full: again?.seen && now && !now.early && !(moved && first) ? (again.seen < again.date ? again.seen : again.date) : null,
    }
  })(raw.releases, 'releases')
  const next = orNull(nextOf)(raw.next, 'next'), planned = orNull(day)(raw.calendarFrom, 'calendarFrom'), on = orNull(day)(raw.knownOn, 'knownOn')
  if (rows.some((row, index) => index > 0 && row.period >= rows[index - 1].period)) refuse('releases')
  return { name, unit: percentOf(raw.unit, 'unit'), next: next ?? (planned && (!on || planned <= on) ? 'none' : null), rows, from: orNull(day)(raw.knownFrom, 'knownFrom'), brought: [...seen], sources: sourcesIn(raw.sources, FIGURE) }
}

/** The short names the site writes countries by. Throws for what is no code. */
const REGION = new Intl.DisplayNames(['en'], { type: 'region', style: 'short', fallback: 'none' })
function countryNamed(code: string, where: string): string {
  try { return REGION.of(code) ?? refuse(where) } catch { return refuse(where) }
}
const wholeNamed = (title: string) => { const place = title.split(': ').at(-1)!.split(', ')[0]; return `${place[0].toUpperCase()}${place.slice(1)}` }
/** Its countries side by side, the whole first. Null for one that has none, or whose backend knows of none. */
export function readIndicatorCountries(payload: unknown, id: string): IndicatorCountries | null {
  const raw = object(payload, 'answer'), dates = each(month)(raw.dates, 'dates'), sent = each(object)(raw.rows, 'rows')
  if (sent.length < 2) return null
  oneOf('month')(raw.every, 'every')
  const shared = maybe(month)(raw.newestOfAll, 'newestOfAll'), indicator = words(each(object)(raw.instruments, 'instruments')[0]?.name, 'instruments[0].name')
  const read = (value: unknown, where: string) => { const one = object(value, where); return { value: number(one.value, `${where}.value`), of: month(one.date, `${where}.date`), early: flag(one.early, `${where}.early`), change: maybe((change, from) => changeOf(change, from))(one.change, `${where}.change`) ?? null } }
  const kinds = new Set(sent.map((one, index) => SAYS[saysOf(one.figure, `rows[${index}].figure`)](one).label))
  if (kinds.size > 1 || (shared && !dates.includes(shared))) refuse('rows')
  const [label] = kinds
  const rows = sent.map((one, index): IndicatorCountry => {
    const where = `rows[${index}]`, line = orNull(words)(one.line, `${where}.line`), values = each(orNull(number))(one.values, `${where}.values`), key = line ?? 'whole'
    if (one.instrument !== id || values.length !== dates.length || (line === null) !== (index === 0)) refuse(where)
    const page = maybe(object)(one.country, `${where}.country`), stopped = maybe(flag)(one.stopped, `${where}.stopped`) ?? false, then = shared && !stopped ? read(one.atNewestOfAll, `${where}.atNewestOfAll`) : null, newest = orNull(read)(one.newest, `${where}.newest`), { breaks } = breaksOf(one, where, 'month')
    if (then && then.of !== shared) refuse(`${where}.atNewestOfAll`)
    const held = values.flatMap((value, month) => (value === null ? [] : [month]))
    // Without a newest figure there is none at all, and only a new way of counting is a reason that the page knows.
    if (!newest && (!breaks || held.length)) refuse(`${where}.newest`)
    /** No figure is of a month until a whole year is counted in its way. */
    const waits = (month: number) => { const since = (breaks ?? []).filter((date) => date <= dates[month]).at(-1); return since !== undefined && !held.some((other) => other <= month && dates[other] >= since) }
    return {
      key, whole: line === null, stopped,
      // What they make up has no code: its title names it, and the indicator where the rate is worked out and has none.
      name: page ? words(page.name, `${where}.country.name`) : line ? countryNamed(line, `${where}.line`) : one.rate ? wholeNamed(words(object(one.rate, `${where}.rate`).name, `${where}.rate.name`)) : indicator,
      href: page && flag(page.hasPage, `${where}.country.hasPage`) ? instrumentHref('country', words(page.id, `${where}.country.id`).split(':')[1]) : null,
      value: then?.value ?? null, early: then?.early ?? false, change: then?.change ?? null, newest: newest && { value: newest.value, of: newest.of, early: newest.early }, ...(breaks ? { breaks } : {}),
      points: values.flatMap((value, index) => (value === null ? [] : [{ date: dates[index], value }])),
      gaps: values.flatMap((value, index) => (value === null && index > held[0] && index < held[held.length - 1] && !waits(index) ? [{ from: dates[index], to: dates[index], reason: NOT_PUBLISHED, series: key }] : [])),
    }
  })
  const since = new Set(sent.flatMap((one, index) => { const change = shared && rows[index].change ? object(object(one.atNewestOfAll, 'atNewestOfAll').change, 'change') : null; return change ? [month(change.from, `rows[${index}].atNewestOfAll.change.from`)] : [] }))
  if (since.size > 1) refuse('rows')
  return { title: `${label} by country`, label, unit: percentOf(sent[0].unit, 'rows[0].unit'), month: shared ?? null, before: [...since][0] ?? null, rows, sources: sourcesIn(raw.sources, FIGURE) }
}
