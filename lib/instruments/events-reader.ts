import 'server-only'
import { instantIn, timeZonePlace } from '../format-date'
import { auctionRow, type Auction } from './auctions'
import { auctionIn } from './auctions-reader'
import { day, each, flag, month, number, object, oneOf, orNull, refuse, sourcesIn, unitOf, words, type Raw, type Read } from './contract'
import { standsOf, todayOf, type EventGap, type EventKind, type EventRow, type EventsOf, type InstrumentEvents } from './events'
import { formatInstrumentDate, formatInstrumentValue } from './format'
import { instrumentHref, type PageKind } from './href'
import { EARLY } from './indicator'
import { INSTRUMENT_KINDS } from './kinds'
import { bankCalled, DID, LEVEL, looseFrom, meetingRow, type Meeting, type Moved } from './meetings'
import { meetingIn } from './meetings-reader'
import { rateName } from './rates-reader'

/** The one file that knows how the backend speaks of events (`/events`), of an instrument of any kind. */

/** The names of the figures, beside who published each. */
const FIGURE = { change_12m: 'Inflation', rate: 'Unemployment', policy_rate: 'Policy rate', meetings: 'Meetings', auctions: 'Auctions', auctions_compared: 'Usual bids and buyers' } as const
const KNOWN: readonly string[] = ['release', 'rate_change', 'meeting', 'auction'] satisfies EventKind[]
const ofKind = oneOf<EventKind>('release', 'rate_change', 'meeting', 'auction')
const gap = oneOf<EventGap>('nothing_tied', 'not_collected', 'no_calendar', 'no_calendar_then', 'not_known_then')
const PAGES = Object.keys(INSTRUMENT_KINDS).filter((kind) => kind !== 'company') as PageKind[]

type Figure = { value: number; early: boolean }
const figure: Read<Figure> = (value, where) => { const raw = object(value, where); return { value: number(raw.value, `${where}.value`), early: flag(raw.early, `${where}.early`) } }
const headIn: Read<{ id: string; kind: PageKind; name: string; hasPage: boolean }> = (value, where) => {
  const raw = object(value, where)
  return { id: words(raw.id, `${where}.id`), kind: oneOf(...PAGES)(raw.kind, `${where}.kind`), name: words(raw.name, `${where}.name`), hasPage: flag(raw.hasPage, `${where}.hasPage`) }
}

const ZONE = /^(UTC|[A-Za-z_]+(\/[A-Za-z_-]+)+)$/, CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
function clockOf(raw: Raw, date: string, where: string): EventRow['clock'] {
  const time = orNull(words)(raw.time, `${where}.time`), zone = orNull(words)(raw.timezone, `${where}.timezone`)
  if ((time && !CLOCK.test(time)) || (zone && !ZONE.test(zone))) refuse(`${where}.time`)
  return time && zone ? { time, place: zone === 'UTC' ? zone : `${timeZonePlace(zone)} time`, at: instantIn(date, time, zone) ?? refuse(`${where}.timezone`) } : null
}

/** Why a day of the calendar has no figure of its own. `not_yet` is none of these: it is to come. */
const MISSING = {
  not_out: { missing: 'Not published', detail: 'The day passed without a figure' },
  not_kept: { missing: 'Not recorded', detail: 'The figure of that day was not seen as it came out' },
  // The report came out, but the rate it is quoted by also needs a month that never did.
  no_rate: { missing: 'Not calculated', detail: 'A figure that it needs was never published' },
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

function changeOf(value: unknown, where: string, own: boolean): Pick<EventRow, 'due' | 'note' | 'figure'> & { moved: { name: string; before: number; after: number } } {
  const raw = object(value, where), before = number(raw.before, `${where}.before`), after = number(raw.after, `${where}.after`)
  if (before === after) refuse(where)
  const name = after > before ? DID.raised : DID.cut
  return { due: false, moved: { name, before, after }, note: own ? null : name, figure: { text: formatInstrumentValue(after, LEVEL), small: `from\u00a0${formatInstrumentValue(before, LEVEL)}` } }
}

/** What happened to the instrument and what is due. */
export function readInstrumentEvents(payload: unknown, id: string): InstrumentEvents {
  const raw = object(payload, 'answer'), on = orNull(day)(raw.knownOn, 'knownOn')
  if (object(raw.instrument, 'instrument').id !== id) refuse('instrument.id')
  const ours = <T,>(read: Read<T>): Read<T[]> => (value, where) => each((item, at) => (KNOWN.includes(words(object(item, at).kind, `${at}.kind`)) ? [read(item, at)] : []))(value, where).flat()
  const months = new Set<string>(), before = (of: string) => (period: string) => { const month = `${of} ${period}`, had = months.has(month); months.add(month); return had }
  const today = on ?? new Date().toISOString().slice(0, 10), meetings: Meeting[] = [], auctions: Auction[] = [], changes: { date: string; before: number; after: number }[] = []
  const ofBank = new Map<string, { name: string; all: Meeting[] }>(), loose = new Map<string, NonNullable<ReturnType<typeof looseFrom>>>()
  // Which rate of a bank its changes are of, and the days on which its meetings moved that one.
  const outcomes: { bank: string; rates: readonly Moved[] }[] = [], followed = new Map<string, string>(), decided = new Set<string>()
  const sent = ours((item, where): { date: string; bank: string; change?: true; row: () => EventRow } => {
    const one = object(item, where), date = day(one.date, `${where}.date`), kind = ofKind(one.kind, `${where}.kind`), head = headIn(one.instrument, `${where}.instrument`), own = head.id === id
    const href = own || !head.hasPage ? null : instrumentHref(head.kind, head.id.slice(head.id.indexOf(':') + 1), kind === 'release' ? undefined : 'rate-changes')
    if (kind === 'meeting') {
      const meeting = meetingIn(one.meeting, `${where}.meeting`, date, clockOf(one, date, where), today)
      if (own) meetings.push(meeting)
      const mine = ofBank.get(head.id)
      if (mine) mine.all.push(meeting); else ofBank.set(head.id, { name: head.name, all: [meeting] })
      if (meeting.outcome) outcomes.push({ bank: head.id, rates: meeting.outcome.rates })
      return { date, bank: head.id, row: () => meetingRow(meeting, { bank: head.name, own, href, key: `${date} ${head.id} meeting`, followed: followed.get(head.id) ?? null, ...(loose.get(head.id)?.dates.has(date) ? { loose: loose.get(head.id)!.words } : {}) }) }
    }
    if (kind === 'auction') {
      const auction = auctionIn(one.auction, `${where}.auction`, date, clockOf(one, date, where), today), key = `${date} ${head.id} auction ${auctions.length}`
      auctions.push(auction)
      return { date, bank: head.id, row: () => auctionRow(auction, key) }
    }
    const { moved, ...said } = kind === 'release' ? { ...releaseOf(one.release, `${where}.release`, on, before(head.id)), moved: null } : changeOf(one.rate, `${where}.rate`, own)
    if (own && moved) changes.push({ date, before: moved.before, after: moved.after })
    // The figures of a country itself stand under its name in the backend, which does not say what they are.
    const name = own ? moved?.name ?? words(one.title, `${where}.title`) : head.name
    if (kind === 'rate_change') followed.set(head.id, rateName({ name: one.title, mainFrom: null }, `${where}.title`).full)
    const row = { key: `${date} ${head.id} ${said.note ?? ''}`, date, kind, clock: clockOf(one, date, where), since: kind === 'rate_change' && !own, name, ...said, href }
    return { date, bank: head.id, ...(kind === 'rate_change' ? { change: true as const } : {}), row: () => row }
  })(raw.events, 'events')
  if (sent.some((one, index) => index > 0 && one.date < sent[index - 1].date)) refuse('events')
  // Without a change to tell by, it is the main one of the newest meeting.
  for (const { bank, rates } of [...outcomes].reverse()) if (!followed.has(bank)) followed.set(bank, rates[0].rate)
  for (const { bank, rates } of outcomes) for (const { rate, inForce } of rates) if (inForce && rate === followed.get(bank)) decided.add(`${inForce} ${bank}`)
  for (const [bank, { name, all }] of ofBank) { const one = looseFrom(all, { bank: name, own: bank === id }); if (one) loose.set(bank, one) }
  // A change and the meeting that decided it are one piece of news, on the day it was decided.
  const rows = sent.flatMap(({ date, bank, change, row }): EventRow[] => (!change ? [row()] : decided.has(`${date} ${bank}`) ? [] : [{ ...row(), since: row().since || meetings.length > 0 }]))
  const of = ours((item, where): EventsOf => {
    const one = object(item, where), head = orNull(headIn)(one.instrument, `${where}.instrument`), left = each(words)(one.leavesOut, `${where}.leavesOut`)
    return {
      kind: ofKind(one.kind, `${where}.kind`), name: head?.name ?? null, called: head && (head.kind === 'central-bank' ? bankCalled(head.name) : head.name), from: orNull(day)(one.datesFrom, `${where}.datesFrom`), missing: orNull(gap)(one.missing, `${where}.missing`),
      silence: left.includes('changes_in_a_silence'), recounted: left.includes('changes_over_a_break'), bills: left.includes('bills'),
    }
  })(raw.of, 'of')
  return { rows, of, meetings, auctions, changes, rate: followed.get(id) ?? null, more: flag(raw.more, 'more'), on, today, sources: sourcesIn(raw.sources, FIGURE) }
}
