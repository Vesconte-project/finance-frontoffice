import 'server-only'
import { instantIn, timeZonePlace } from '../format-date'
import { day, each, flag, month, number, object, oneOf, orNull, refuse, sourcesIn, unitOf, words, type Raw, type Read } from './contract'
import { standsOf, todayOf, type EventGap, type EventKind, type EventRow, type EventsOf, type InstrumentEvents } from './events'
import { formatInstrumentDate, formatInstrumentValue } from './format'
import { instrumentHref, type PageKind } from './href'
import { EARLY } from './indicator'
import { INSTRUMENT_KINDS } from './kinds'

/** The one file that knows how the backend speaks of events (`/events`), of an instrument of any kind. */

/** The names of the figures, beside who published each. */
const FIGURE = { change_12m: 'Inflation', rate: 'Unemployment', policy_rate: 'Policy rate' } as const
const KNOWN: readonly string[] = ['release', 'rate_change'] satisfies EventKind[]
const ofKind = oneOf<EventKind>('release', 'rate_change')
const gap = oneOf<EventGap>('nothing_tied', 'not_collected', 'no_calendar', 'no_calendar_then', 'not_known_then')
const PAGES = Object.keys(INSTRUMENT_KINDS).filter((kind) => kind !== 'company') as PageKind[]
const RATE = { kind: 'percent', decimals: 2, most: 4 } as const

type Figure = { value: number; early: boolean }
const figure: Read<Figure> = (value, where) => { const raw = object(value, where); return { value: number(raw.value, `${where}.value`), early: flag(raw.early, `${where}.early`) } }
const headIn: Read<{ id: string; kind: PageKind; name: string; hasPage: boolean }> = (value, where) => {
  const raw = object(value, where)
  return { id: words(raw.id, `${where}.id`), kind: oneOf(...PAGES)(raw.kind, `${where}.kind`), name: words(raw.name, `${where}.name`), hasPage: flag(raw.hasPage, `${where}.hasPage`) }
}

const ZONE = /^[A-Za-z_]+(\/[A-Za-z_-]+)+$/, CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
function clockOf(raw: Raw, date: string, where: string): EventRow['clock'] {
  const time = orNull(words)(raw.time, `${where}.time`), zone = orNull(words)(raw.timezone, `${where}.timezone`)
  if ((time && !CLOCK.test(time)) || (zone && !ZONE.test(zone))) refuse(`${where}.time`)
  return time && zone ? { time, place: `${timeZonePlace(zone)} time`, at: instantIn(date, time, zone) ?? refuse(`${where}.timezone`) } : null
}

/** Why a day of the calendar has no figure of its own. `not_yet` is none of these: it is to come. */
const MISSING = {
  not_out: { missing: 'Not published', detail: 'The day passed without a figure' },
  not_kept: { missing: 'Not recorded', detail: 'The figure of that day was not seen as it came out' },
  no_rate: { missing: 'Not published' },
  not_collected: { missing: 'Not available', detail: 'The figures of this report are being built', unread: true },
} as const

/** `on` is the past day the figures of "today" are read on, and `before` says that the list has an earlier day of the same month. */
function releaseOf(value: unknown, where: string, on: string | null, before: (period: string) => boolean): Pick<EventRow, 'due' | 'note' | 'figure'> {
  const raw = object(value, where), unit = unitOf(raw.unit, `${where}.unit`) ?? refuse(`${where}.unit`)
  const missing = orNull(oneOf('not_yet', 'not_out', 'not_kept', 'no_rate', 'not_collected'))(raw.missing, `${where}.missing`)
  const published = orNull(figure)(raw.published, `${where}.published`), now = orNull(figure)(raw.now, `${where}.now`), text = ({ value: held }: Figure) => formatInstrumentValue(held, unit)
  if ((published === null) !== (missing !== null)) refuse(`${where}.missing`)
  const today = todayOf(on)
  // Of two days still to come for one month, the backend can only say that nothing is out before either.
  const period = month(raw.period, `${where}.period`), second = before(period), again = flag(raw.again, `${where}.again`) || second ? 'full figures' : published?.early ? EARLY.toLowerCase() : null
  return {
    due: missing === 'not_yet', note: [formatInstrumentDate(period), again].filter(Boolean).join(', '),
    figure: published ? { text: text(published), small: now && text(now) !== text(published) ? `${text(now)} ${today}` : null }
      : missing === null || missing === 'not_yet' ? null
        // The figure of that day is not known, and the one of the month is.
        : missing === 'not_kept' && now ? { text: text(now), small: standsOf(on), late: true } : MISSING[missing],
  }
}

function changeOf(value: unknown, where: string, own: boolean): Pick<EventRow, 'due' | 'note' | 'figure'> & { moved: string } {
  const raw = object(value, where), before = number(raw.before, `${where}.before`), after = number(raw.after, `${where}.after`)
  if (before === after) refuse(where)
  const moved = after > before ? 'Raised' : 'Lowered'
  return { due: false, moved, note: own ? null : moved, figure: { text: formatInstrumentValue(after, RATE), small: `from\u00a0${formatInstrumentValue(before, RATE)}` } }
}

/** What happened to the instrument and what is due. */
export function readInstrumentEvents(payload: unknown, id: string): InstrumentEvents {
  const raw = object(payload, 'answer'), on = orNull(day)(raw.knownOn, 'knownOn')
  if (object(raw.instrument, 'instrument').id !== id) refuse('instrument.id')
  const ours = <T,>(read: Read<T>): Read<T[]> => (value, where) => each((item, at) => (KNOWN.includes(words(object(item, at).kind, `${at}.kind`)) ? [read(item, at)] : []))(value, where).flat()
  const months = new Set<string>(), before = (of: string) => (period: string) => { const month = `${of} ${period}`, had = months.has(month); months.add(month); return had }
  const rows = ours((item, where): EventRow => {
    const one = object(item, where), date = day(one.date, `${where}.date`), kind = ofKind(one.kind, `${where}.kind`), head = headIn(one.instrument, `${where}.instrument`), own = head.id === id
    const { moved, ...said } = kind === 'release' ? { ...releaseOf(one.release, `${where}.release`, on, before(head.id)), moved: null } : changeOf(one.rate, `${where}.rate`, own)
    // The figures of a country itself stand under its name in the backend, which does not say what they are.
    const name = own ? moved ?? words(one.title, `${where}.title`) : head.name
    return {
      key: `${date} ${head.id} ${said.note ?? ''}`, date, kind, clock: clockOf(one, date, where), since: kind === 'rate_change' && !own, name, ...said,
      href: own || !head.hasPage ? null : instrumentHref(head.kind, head.id.slice(head.id.indexOf(':') + 1), kind === 'rate_change' ? 'rate-changes' : undefined),
    }
  })(raw.events, 'events')
  if (rows.some((row, index) => index > 0 && row.date < rows[index - 1].date)) refuse('events')
  const of = ours((item, where): EventsOf => {
    const one = object(item, where), head = orNull(headIn)(one.instrument, `${where}.instrument`)
    return {
      kind: ofKind(one.kind, `${where}.kind`), name: head?.name ?? null, from: orNull(day)(one.datesFrom, `${where}.datesFrom`), missing: orNull(gap)(one.missing, `${where}.missing`),
      silence: each(words)(one.leavesOut, `${where}.leavesOut`).includes('changes_in_a_silence'),
    }
  })(raw.of, 'of')
  return { rows, of, more: flag(raw.more, 'more'), on, sources: sourcesIn(raw.sources, FIGURE) }
}
