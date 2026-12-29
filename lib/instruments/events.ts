import type { Answer } from './answer'
import { auctionNotes, type Auction } from './auctions'
import { formatInstrumentDate, listed } from './format'
import type { IndicatorSources } from './indicator'
import { haveMeetings, type Meeting } from './meetings'
import { RECOUNTED } from './recounted'
import type { InstrumentDate } from './view'
import { hasUsualHour, USUAL_HOURS, type When } from '../when'

/**
 * What happened to an instrument and what is due, as the lists of its page draw it: the releases of indicators, the
 * changes of policy rates, the meetings that decide them (`meetings.ts`) and the auctions of bonds (`auctions.ts`). Every other word about them stands here;
 * `events-reader.ts` knows how the backend speaks of them.
 */

export type EventKind = 'release' | 'rate_change' | 'meeting' | 'auction'
export type EventRow = {
  key: string
  date: InstrumentDate
  /** `other` is a kind that the site has no words for yet: its row has the name that the backend gives it. */
  kind: EventKind | 'other'
  /** Its moment, which `when.ts` puts in words. */
  when: When
  /** Still to come, or called off on a day that is not over. */
  coming: boolean
  /** Whose it is. On the page of that instrument, what happened. */
  name: string
  href: string | null
  note: string | null
  /** Null while there is none to expect. */
  figure: { text: string; small: string | null; /** It is not the one of its day, which nobody recorded. */ late?: true } | { missing: string; detail?: string; /** Nobody has read the figures of its report yet. */ unread?: true } | null
  /** What stands for a figure that never comes, for a reader who does not see its empty place. */
  none?: string
  /** Of a meeting whose outcome is known: the rate of its figure, null where the row names it, and the first days of what it decided. Those changes have no row of their own. */
  decided?: { rate: string | null; inForce: readonly InstrumentDate[] }
  /** Of a meeting whose day can still move, as those beside it can: what is said of them once, under the list. */
  loose?: string
  /** Said under the note, a line for each: what a meeting did to its bank's other rates, what was bid at an auction. */
  also?: readonly string[]
  /** Of a meeting on its bank's own page: how many voted for what was decided, and who did not. */
  votes?: { tally: string; against: readonly { who: string; wanted: string | null }[]; /** What is still to come of them. */ wait: string | null }
  /** What a reader can ask for: who bought at an auction. */
  more?: { ask: string; lead: string; lines: readonly { key: string; figure: string; words: string }[] }
}

/** Why there are no events of a kind, or not all of them. */
export type EventGap = 'nothing_tied' | 'not_collected' | 'no_calendar' | 'no_calendar_then' | 'not_known_then'
/** One indicator or bank whose events were looked for, or none of its kind. */
export type EventsOf = { kind: EventKind; name: string | null; /** The same inside a sentence. */ called: string | null; from: InstrumentDate | null; missing: EventGap | null; /** Its source was silent for more than a month. */ silence: boolean; /** A change that goes from one way of counting to another is not among them. */ recounted: boolean; /** Bonds repaid within a year are not among them. */ bills: boolean }
export type InstrumentEvents = {
  /** The oldest first. */
  rows: readonly EventRow[]
  of: readonly EventsOf[]
  /** Those of the page's own bank, and every change of the rate that is followed, `rate`, whichever meeting decided it. */
  meetings: readonly Meeting[]
  /** Those of the page's own bonds. They come in an answer of their own (`withAuctions`). */
  auctions: readonly Auction[]
  changes: readonly { date: InstrumentDate; before: number; after: number }[]
  rate: string | null
  /** There are older ones that were not sent. */
  more: boolean
  /** The past day they are read on. */
  on: InstrumentDate | null
  /** That day, or the one they were read on. */
  today: InstrumentDate
  /** The instant at which they were read: what is left until the next one is counted from it as the page opens. */
  readAt: number
  sources: IndicatorSources
}

const GAPS: Record<Exclude<EventGap, 'nothing_tied'>, (names: string) => string> = {
  not_collected: (names) => `The figures of ${names} are being built.`,
  no_calendar: (names) => `The release dates of ${names} are not known.`,
  no_calendar_then: (names) => `What was due for ${names} is not known for that day.`,
  not_known_then: (names) => `Nothing of ${names} is kept from that day.`,
}
/** Of a bank whose rate is kept from that day, while its meetings are not. */
const NO_MEETING_THEN = (names: string) => `No meeting of ${names} is kept from that day.`
/** Nothing of one kind belongs to the instrument, while something of the other does. */
const UNTIED: Partial<Record<EventKind, string>> = { release: 'Only rate changes are listed: no report with dates is followed here.', rate_change: 'Only reports are listed: no central bank is followed here.' }
/** A rate's day is no day of a decision, and a decision that changed nothing left no trace in the rate. */
const RATE_DAYS = 'A rate is dated when it came into force, not when it was decided; decisions to hold are left out.'
/** Beside meetings, which are dated when they decide. */
const ALONE = 'A change without a meeting is dated when it came into force.'

/** Its figures are on their way: the backend has none of any of it, or does not know the question. */
export const areBuilt = (events: InstrumentEvents | null): events is InstrumentEvents => events !== null && (events.rows.length > 0 || !events.of.some(({ missing }) => missing === 'not_collected'))
/** Nothing is tied to the instrument, so that there will never be one of these. */
export const neverAny = ({ of }: InstrumentEvents) => of.every(({ missing }) => missing === 'nothing_tied')
/** The same, of an answer that is here: the place of such a block is not on the page. */
export const isUndated = (came: Answer<InstrumentEvents | null> | null) => came?.state === 'ready' && came.data !== null && neverAny(came.data)

export const comingOf = ({ rows }: InstrumentEvents): readonly EventRow[] => rows.filter(({ coming }) => coming)
/** The newest first. */
export const pastOf = ({ rows }: InstrumentEvents): readonly EventRow[] => rows.filter(({ coming }) => !coming).reverse()

/** How the figures of today are called on a page that is read on a past day. */
export const todayOf = (on: InstrumentDate | null) => (on ? `on ${formatInstrumentDate(on)}` : 'today')

/** The figure of a month as it is now, where nobody recorded the one of the day. */
export const standsOf = (on: InstrumentDate | null) => (on ? `as it stood ${todayOf(on)}` : 'as it stands today')

/** The first day that anything of a kind has dates for. */
const startOf = ({ of }: Pick<InstrumentEvents, 'of'>, wanted: EventKind) => of.flatMap(({ kind, from }) => (kind === wanted && from ? [from] : [])).sort()[0]

/** What is said once of the moments that are shown: which days can still move, and whose hours are the usual ones. */
export const hourNotes = (shown: readonly EventRow[]): string[] => [...new Set(shown.flatMap(({ loose }) => loose ?? [])), ...(hasUsualHour(shown) ? [USUAL_HOURS] : [])]

/** Whether it is known that no rate that is followed was decided on a day without a row. Every bank has its meetings from before it on, and no change after it is without one: such a change says when it came into force, and can have been decided on that day. */
export const decisionsKnown = ({ rows, of }: Pick<InstrumentEvents, 'rows' | 'of'>, day: InstrumentDate) => of.every(({ kind, name }) => {
  if (kind !== 'rate_change' || !name) return true
  const next = rows.find((row) => row.date > day && (row.name === `${name} meeting` || (row.kind === 'rate_change' && row.name === name)))
  return of.some((one) => one.kind === 'meeting' && one.name === name && !one.missing && one.from !== null && one.from <= day) && next?.kind !== 'rate_change'
})

/** What a reader has to know of the rows that are shown: how they are dated, and what is not among them. `own` on the page of the bank or the indicator itself, and for a list that does not promise every kind. */
export function notesOf(events: InstrumentEvents, shown: readonly EventRow[], { own = false }: { own?: boolean } = {}): string[] {
  const { of, meetings, more, on } = events
  const has = (kind: EventKind) => shown.some((row) => row.kind === kind), named = (pick: (one: EventsOf) => boolean) => of.flatMap((one) => (one.called && pick(one) ? [one.called] : []))
  const starts = startOf({ of }, 'release'), silent = named(({ silence }) => silence), anew = named(({ recounted }) => recounted)
  // What is to come has no figure to miss: only a past day of the report does.
  const lacks = (name: string | null) => shown.some((row) => row.name === name && row.figure && 'unread' in row.figure)
  const bare = (one: EventsOf) => one.kind === 'meeting' && one.missing === 'not_known_then' && !of.some(({ kind, name, missing }) => kind !== 'meeting' && name === one.name && missing === 'not_known_then'), unmet = named(bare)
  const decided = shown.flatMap((row) => row.decided ?? []), rates = [...new Set(decided.flatMap(({ rate }) => rate ?? []))], silentVotes = shown.some(({ kind, coming }) => kind === 'meeting' && !coming) && meetings.some(({ coming, votesMissing }) => !coming && votesMissing === 'not_published')
  return [
    ...hourNotes(shown),
    ...auctionNotes(events, shown),
    ...(rates.length ? [`At a meeting, the rate shown is the ${rates.join(' and the ')}${decided.some(({ rate }) => rate === null) ? ', where no other is named' : ''}.`] : []),
    ...(decided.length ? ['What each meeting did to the rate is our calculation.'] : []),
    ...(silentVotes ? of.flatMap(({ kind, called }) => (kind === 'meeting' && called ? [`${called[0].toUpperCase()}${called.slice(1)} does not publish its votes.`] : [])) : []),
    ...(has('rate_change') ? [haveMeetings(events) ? ALONE : RATE_DAYS] : []),
    // It is said of all that the source ever sent, whichever days are shown: a gap can be older than any of them.
    ...(silent.length || anew.length ? [[
      ...(silent.length ? [`The whole history of ${listed(silent)} has gaps of more than a month in its source: a change may be missing.`] : []),
      ...(anew.length ? [`A change of ${listed(anew)} is left out where it began to be ${RECOUNTED}.`] : []),
    ].join(' ')] : []),
    ...(shown.some(({ kind, coming }) => kind === 'release' && !coming) && starts ? [`Release dates start on ${formatInstrumentDate(starts)}.`] : []),
    ...(shown.some(({ figure }) => figure && 'late' in figure) ? [`Where it says “${standsOf(on)}”, the figure first published was not recorded.`] : []),
    ...(more ? ['Older ones are left out.'] : []),
    ...(own ? [] : of.flatMap(({ kind, missing }) => (missing === 'nothing_tied' ? UNTIED[kind] ?? [] : []))),
    ...(Object.keys(GAPS) as (keyof typeof GAPS)[]).flatMap((gap) => { const names = named((one) => one.missing === gap && !bare(one) && (gap !== 'not_collected' || one.kind === 'rate_change' || (one.kind === 'release' && lacks(one.name)))); return names.length ? [GAPS[gap](listed([...new Set(names)]))] : [] }),
    ...(unmet.length ? [NO_MEETING_THEN(listed(unmet))] : []),
  ]
}

/** One line in the place of a list with no row. */
export function nothingWords(events: InstrumentEvents, name: string, none: string): string {
  if (neverAny(events)) return events.of.length > 1 ? `No scheduled reports or rate changes for ${name}.` : `No scheduled reports for ${name}.`
  // The reason is what a gap says, where there is one: else there were none.
  return [none, ...notesOf(events, [])].join(' ')
}

const KINDS: Record<EventKind, { none: string; dates: string }> = { release: { none: 'report', dates: 'Release dates' }, rate_change: { none: 'rate change', dates: 'Rate changes' }, meeting: { none: 'meeting', dates: 'Meetings' }, auction: { none: 'auction', dates: 'Auctions' } }
/** The same for one month (`2026-12`): a kind without dates yet at its end was not absent, it was not known, and neither are the auctions of a month that goes on. */
export function noneIn(events: InstrumentEvents, month: { key: string; label: string }): string {
  const all = (['release', 'rate_change', 'meeting', 'auction'] as const).flatMap((kind) => { const from = startOf(events, kind); return from && (kind !== 'auction' || month.key < events.today.slice(0, 7)) ? [{ ...KINDS[kind], from, known: from.slice(0, 7) <= month.key }] : [] })
  const none = listed(all.filter(({ known }) => known).map((kind) => `no ${kind.none}`))
  return [...(none ? [`${none[0].toUpperCase()}${none.slice(1)} in ${month.label}.`] : []), ...all.filter(({ known }) => !known).map(({ dates, from }) => `${dates} start on ${formatInstrumentDate(from)}.`)].join(' ')
}
