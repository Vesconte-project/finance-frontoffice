import 'server-only'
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
import { isToCome, whenOf, type When } from '../when'

/** The one file that knows how the backend speaks of events (`/events`), of an instrument of any kind. */

/** The names of the figures, beside who published each. */
const FIGURE = { change_12m: 'Inflation', rate: 'Unemployment', policy_rate: 'Policy rate', meetings: 'Meetings', auctions: 'Auctions', auctions_compared: 'Usual bids and buyers' } as const
const KNOWN: readonly string[] = ['release', 'rate_change', 'meeting', 'auction'] satisfies EventKind[]
const ofKind: Read<EventRow['kind']> = (value, where) => { const kind = words(value, where); return KNOWN.includes(kind) ? kind as EventKind : 'other' }
const gap = oneOf<EventGap>('nothing_tied', 'not_collected', 'no_calendar', 'no_calendar_then', 'not_known_then')
const PAGES = Object.keys(INSTRUMENT_KINDS).filter((kind) => kind !== 'company') as PageKind[]

type Figure = { value: number; early: boolean }
const figure: Read<Figure> = (value, where) => { const raw = object(value, where); return { value: number(raw.value, `${where}.value`), early: flag(raw.early, `${where}.early`) } }
const headIn: Read<{ id: string; kind: PageKind; name: string; hasPage: boolean }> = (value, where) => {
  const raw = object(value, where)
  return { id: words(raw.id, `${where}.id`), kind: oneOf(...PAGES)(raw.kind, `${where}.kind`), name: words(raw.name, `${where}.name`), hasPage: flag(raw.hasPage, `${where}.hasPage`) }
}

/** The moment of an event. What an answer without the block says of its state comes from the row itself, as `older`. */
const whenIn = (raw: Raw, where: string, today: string, older?: Partial<When>): When => whenOf(raw, words(raw.kind, `${where}.kind`), day(raw.date, `${where}.date`), today, older) ?? refuse(`${where}.when`)

/** Why a day of the calendar has no figure of its own. */
const MISSING = {
  // Its hour has passed, and nothing of it is here.
  not_yet: { missing: 'Not out yet' },
  not_out: { missing: 'Not published', detail: 'The day passed without a figure' },
  not_kept: { missing: 'Not recorded', detail: 'The figure of that day was not seen as it came out' },
  // The report came out, but the rate it is quoted by also needs a month that never did.
  no_rate: { missing: 'Not calculated', detail: 'A figure that it needs was never published' },
  not_collected: { missing: 'Not available', detail: 'The figures of this report are being built', unread: true },
} as const

type Said = Pick<EventRow, 'when' | 'coming' | 'note' | 'figure'>
/** `on` is the past day the figures of "today" are read on. */
function releaseOf(one: Raw, at: string, today: string, on: string | null): Said {
  const where = `${at}.release`, raw = object(one.release, where), unit = unitOf(raw.unit, `${where}.unit`) ?? refuse(`${where}.unit`)
  const missing = orNull(oneOf('not_yet', 'not_out', 'not_kept', 'no_rate', 'not_collected'))(raw.missing, `${where}.missing`)
  const published = orNull(figure)(raw.published, `${where}.published`), now = orNull(figure)(raw.now, `${where}.now`), text = ({ value: held }: Figure) => formatInstrumentValue(held, unit)
  if ((published === null) !== (missing !== null)) refuse(`${where}.missing`)
  const when = whenIn(one, at, today, { state: missing === 'not_yet' ? 'to_come' : 'out' }), coming = isToCome(when, today)
  const again = flag(raw.again, `${where}.again`) ? 'full figures' : published?.early ? EARLY.toLowerCase() : null
  return {
    when, coming, note: [formatInstrumentDate(month(raw.period, `${where}.period`)), again].filter(Boolean).join(', '),
    figure: published ? { text: text(published), small: now && text(now) !== text(published) ? `${text(now)} ${todayOf(on)}` : null }
      : missing === null || coming ? null
        // The figure of that day is not known, and the one of the month is.
        : missing === 'not_kept' && now ? { text: text(now), small: standsOf(on), late: true } : MISSING[missing],
  }
}

function changeOf(one: Raw, at: string, today: string, own: boolean): Said & { moved: { name: string; before: number; after: number } } {
  const where = `${at}.rate`, raw = object(one.rate, where), before = number(raw.before, `${where}.before`), after = number(raw.after, `${where}.after`)
  if (before === after) refuse(where)
  const name = after > before ? DID.raised : DID.cut
  return { when: whenIn(one, at, today), coming: false, moved: { name, before, after }, note: own ? null : name, figure: { text: formatInstrumentValue(after, LEVEL), small: `from\u00a0${formatInstrumentValue(before, LEVEL)}` } }
}

/** What happened to the instrument and what is due. */
export function readInstrumentEvents(payload: unknown, id: string): InstrumentEvents {
  const raw = object(payload, 'answer'), on = orNull(day)(raw.knownOn, 'knownOn')
  if (object(raw.instrument, 'instrument').id !== id) refuse('instrument.id')
  const today = on ?? new Date().toISOString().slice(0, 10), meetings: Meeting[] = [], auctions: Auction[] = [], changes: { date: string; before: number; after: number }[] = []
  const ofBank = new Map<string, { name: string; all: Meeting[] }>(), loose = new Map<string, NonNullable<ReturnType<typeof looseFrom>>>()
  // Which rate of a bank its changes are of, and the days on which its meetings moved that one.
  const outcomes: { bank: string; rates: readonly Moved[] }[] = [], followed = new Map<string, string>(), decided = new Set<string>()
  const sent = each((item, where): { date: string; bank: string; change?: 'own' | 'other'; row: () => EventRow } => {
    const one = object(item, where), date = day(one.date, `${where}.date`), kind = ofKind(one.kind, `${where}.kind`), head = headIn(one.instrument, `${where}.instrument`), own = head.id === id
    const href = own || !head.hasPage ? null : instrumentHref(head.kind, head.id.slice(head.id.indexOf(':') + 1), kind === 'rate_change' || kind === 'meeting' ? 'rate-changes' : undefined)
    if (kind === 'meeting') {
      const meeting = meetingIn(one.meeting, `${where}.meeting`, date, (state) => whenIn(one, where, today, state), today)
      if (own) meetings.push(meeting)
      const mine = ofBank.get(head.id)
      if (mine) mine.all.push(meeting); else ofBank.set(head.id, { name: head.name, all: [meeting] })
      if (meeting.outcome) outcomes.push({ bank: head.id, rates: meeting.outcome.rates })
      return { date, bank: head.id, row: () => meetingRow(meeting, { bank: head.name, own, href, key: `${date} ${head.id} meeting`, followed: followed.get(head.id) ?? null, ...(loose.get(head.id)?.dates.has(date) ? { loose: loose.get(head.id)!.words } : {}) }) }
    }
    if (kind === 'auction') {
      const auction = auctionIn(one.auction, `${where}.auction`, date, (state) => whenIn(one, where, today, state), today), key = `${date} ${head.id} auction ${auctions.length}`
      auctions.push(auction)
      return { date, bank: head.id, row: () => auctionRow(auction, key) }
    }
    if (kind === 'other') {
      const when = whenIn(one, where, today), called = words(one.kindName, `${where}.kindName`)
      return { date, bank: head.id, row: () => ({ key: `${date} ${head.id} ${called}`, date, kind, when, coming: isToCome(when, today), name: own ? called : head.name, href, note: own ? null : called, figure: null, none: 'No figure' }) }
    }
    const { moved, ...said } = kind === 'release' ? { ...releaseOf(one, where, today, on), moved: null } : changeOf(one, where, today, own)
    if (own && moved) changes.push({ date, before: moved.before, after: moved.after })
    // The figures of a country itself stand under its name in the backend, which does not say what they are.
    const name = own ? moved?.name ?? words(one.title, `${where}.title`) : head.name
    if (kind === 'rate_change') followed.set(head.id, rateName({ name: one.title, mainFrom: null }, `${where}.title`).full)
    const row = { key: `${date} ${head.id} ${said.note ?? ''}`, date, kind, name, ...said, href }
    return { date, bank: head.id, ...(kind === 'rate_change' ? { change: own ? 'own' as const : 'other' as const } : {}), row: () => row }
  })(raw.events, 'events')
  if (sent.some((one, index) => index > 0 && one.date < sent[index - 1].date)) refuse('events')
  // Without a change to tell by, it is the main one of the newest meeting.
  for (const { bank, rates } of [...outcomes].reverse()) if (!followed.has(bank)) followed.set(bank, rates[0].rate)
  for (const { bank, rates } of outcomes) for (const { rate, inForce } of rates) if (inForce && rate === followed.get(bank)) decided.add(`${inForce} ${bank}`)
  for (const [bank, { name, all }] of ofBank) { const one = looseFrom(all, { bank: name, own: bank === id }); if (one) loose.set(bank, one) }
  // Without meetings, the head of the list on a bank's own page says of all its days that they are the first in force.
  const plain = (row: EventRow): EventRow => ({ ...row, when: { ...row.when, hourIs: null } })
  // A change and the meeting that decided it are one piece of news, on the day it was decided.
  const rows = sent.flatMap(({ date, bank, change, row }): EventRow[] => (!change ? [row()] : decided.has(`${date} ${bank}`) ? [] : [change === 'own' && !meetings.length ? plain(row()) : row()]))
  // The notes under a list have no words for a kind that the site does not know yet.
  const of = each((item, where): EventsOf[] => {
    const one = object(item, where), kind = ofKind(one.kind, `${where}.kind`)
    if (kind === 'other') return []
    const head = orNull(headIn)(one.instrument, `${where}.instrument`), left = each(words)(one.leavesOut, `${where}.leavesOut`)
    return [{
      kind, name: head?.name ?? null, called: head && (head.kind === 'central-bank' ? bankCalled(head.name) : head.name), from: orNull(day)(one.datesFrom, `${where}.datesFrom`), missing: orNull(gap)(one.missing, `${where}.missing`),
      silence: left.includes('changes_in_a_silence'), recounted: left.includes('changes_over_a_break'), bills: left.includes('bills'),
    }]
  })(raw.of, 'of').flat()
  return { rows, of, meetings, auctions, changes, rate: followed.get(id) ?? null, more: flag(raw.more, 'more'), on, today, readAt: Date.now(), sources: sourcesIn(raw.sources, FIGURE) }
}
