import type { EventRow, InstrumentEvents } from './events'
import { formatInstrumentDate, formatInstrumentValue, listed } from './format'
import type { InstrumentDate, SeriesPoint } from './view'
import type { When } from '../when'

/**
 * The meetings of central banks: what each did to the rate, who voted how, and the next. Every word about a meeting stands here;
 * `meetings-reader.ts` knows how the backend speaks of them. What nobody can say a meeting did is never called unchanged.
 */

/** `mixed`: two rates moved, each its own way. */
export type Did = 'raised' | 'cut' | 'unchanged' | 'mixed'
/** A rate of the bank at a meeting. `inForce` is the first day of its new level, null for one that stayed. */
export type Moved = { rate: string; before: number; after: number; inForce: InstrumentDate | null }
/** `unknown` is a word of the backend that the site does not have yet. */
export type Unvoted = 'not_published' | 'not_held' | 'not_known' | 'in_the_minutes' | 'unknown'
export type NoOutcome = 'not_held' | 'not_reached' | 'not_proven' | 'no_rate' | 'unknown'
export type Votes = { for: number; against: number; /** Null where the source names nobody absent. */ absent: number | null }
export type Meeting = {
  /** Its last day, when the bank decides. */
  date: InstrumentDate
  startsOn: InstrumentDate | null
  /** `tentative` can still move. `cancelled` by the bank; `withdrawn` only left its calendar. */
  state: 'tentative' | 'scheduled' | 'held' | 'cancelled' | 'withdrawn' | 'unknown'
  when: When
  /** Still to come, or called off on a day that is not over. */
  coming: boolean
  /** Called out of the calendar. */
  unscheduled: boolean
  votes: Votes | null
  votesMissing: Unvoted | null
  /** Those who did not vote with the others. `wanted` is in the source's words. */
  against: readonly { name: string; wanted: string | null }[]
  namesMissing: Unvoted | null
  /** The rates it moved, the main one of that day first; or the main one alone, where it moved none. */
  outcome: { did: Did; rates: readonly Moved[] } | null
  outcomeMissing: NoOutcome | null
}

export const LEVEL = { kind: 'percent', decimals: 2, most: 4 } as const
export const DID: Record<Did, string> = { raised: 'Raised', cut: 'Cut', unchanged: 'Unchanged', mixed: 'Raised and cut' }
export const wayOf = ({ before, after }: Moved): Exclude<Did, 'mixed'> => (after > before ? 'raised' : after < before ? 'cut' : 'unchanged')
const level = (value: number) => formatInstrumentValue(value, LEVEL)

/** Why it is not known what a meeting did. */
const NO_OUTCOME: Record<NoOutcome, { missing: string; detail?: string }> = {
  not_held: { missing: 'Not out yet' },
  not_reached: { missing: 'Not known yet', detail: 'A change can still come into force' },
  not_proven: { missing: 'Not certain', detail: 'The rates of those days do not show it' },
  no_rate: { missing: 'No rate', detail: 'The source has no rate of the bank for those days' },
  unknown: { missing: 'Not known' },
}

/** The votes as a row of the bank's own list says them. Undefined where the bank never tells them, or there were none. */
function votesOf({ votes, votesMissing, against, namesMissing }: Meeting): EventRow['votes'] {
  if (!votes) return votesMissing === 'not_known' || votesMissing === 'unknown' ? { tally: 'Votes not known', against: [], wait: null } : undefined
  const wishes = [...new Set(against.map(({ wanted }) => wanted))]
  return {
    tally: [`${votes.for} for`, ...(votes.against ? [`${votes.against} against`] : []), ...(votes.absent ? [`${votes.absent} absent`] : [])].join(', '),
    against: wishes.map((wanted) => ({ who: listed(against.filter((one) => one.wanted === wanted).map(({ name }) => name)), wanted })),
    wait: namesMissing === 'in_the_minutes' ? 'Names come with the minutes' : null,
  }
}

/**
 * The days of a bank that can still move, where they are all of those after the last sure one: what is said of them together, under
 * the list, and no more on their rows. A day alone, or one among sure ones, says it on its row.
 */
export function looseFrom(meetings: readonly Meeting[], { bank, own }: { bank: string; own: boolean }): { dates: ReadonlySet<InstrumentDate>; words: string } | null {
  const sure = meetings.filter(({ state }) => state === 'held' || state === 'scheduled').map(({ date }) => date).sort().at(-1)
  const dates = meetings.flatMap(({ state, coming, date }) => (state === 'tentative' && coming && (!sure || date > sure) ? [date] : []))
  if (dates.length < 2) return null
  const whose = own ? 'The days' : `${bank} meetings`
  return { dates: new Set(dates), words: `${whose}${sure ? ` after ${formatInstrumentDate(sure)}` : ''} may still move.` }
}

/**
 * A meeting as a row of a list: of its bank's own (`own`), or under the name of the bank on another page. `followed` is the rate
 * whose changes the lists follow: a figure of any other is named on its row.
 */
export function meetingRow(meeting: Meeting, { bank, own, href, key, followed, loose }: { bank: string; own: boolean; href: string | null; key: string; followed: string | null; /** From `looseFrom`: said once for the list. */ loose?: string }): EventRow {
  const { date, state, when, coming, unscheduled, outcome, outcomeMissing } = meeting, off = when.state === null || state === 'cancelled' || state === 'withdrawn', mixed = outcome?.did === 'mixed'
  const main = outcome?.rates[0], others = outcome?.rates.slice(1) ?? [], other = main && (main.rate !== followed || mixed) ? main.rate : null
  const did = !outcome ? null : mixed || !own ? DID[mixed ? wayOf(main!) : outcome.did] : null
  const facts = [
    // Named first where it is one of two: which rate went which way.
    other && mixed ? `${other} ${did!.toLowerCase()}` : did, other && !mixed ? other : null, main?.inForce ? `in force ${formatInstrumentDate(main.inForce)}` : null,
    unscheduled ? 'unscheduled' : null, state === 'cancelled' && !when.plan?.off ? 'called off' : null,
  ].filter((fact) => fact !== null).join(', ')
  return {
    key, date, kind: 'meeting', when: loose ? { ...when, dayIs: null } : when, coming, href,
    name: own ? outcome ? DID[outcome.did] : 'Meeting' : `${bank} meeting`, note: facts ? `${facts[0].toUpperCase()}${facts.slice(1)}` : null,
    figure: main ? { text: level(main.after), small: main.inForce ? `from\u00a0${level(main.before)}` : null } : coming || off || !outcomeMissing ? null : NO_OUTCOME[outcomeMissing],
    ...(off ? { none: 'No decision' } : {}),
    ...(loose ? { loose } : {}),
    ...(outcome ? { decided: { rate: other ? null : main!.rate, inForce: outcome.rates.flatMap(({ inForce }) => inForce ?? []) } } : {}),
    ...(others.length ? { also: others.map((one) => `${one.rate} ${DID[wayOf(one)].toLowerCase()} to ${level(one.after)} from ${level(one.before)}${one.inForce && one.inForce !== main?.inForce ? `, in force ${formatInstrumentDate(one.inForce)}` : ''}`) } : {}),
    ...(own && !coming && !off ? { votes: votesOf(meeting) } : {}),
  }
}

/** The answer has the meetings of a bank: what decides which list and which words its page has. */
export const haveMeetings = (events: InstrumentEvents | null): events is InstrumentEvents =>
  events !== null && events.of.some(({ kind, name, missing }) => kind === 'meeting' && name !== null && (missing === null || missing === 'no_calendar_then'))

/** The first that is still to come and was not called off. */
export const nextMeeting = ({ meetings }: InstrumentEvents): Meeting | null => meetings.find(({ coming, state }) => coming && (state === 'scheduled' || state === 'tentative')) ?? null

export type Decision = {
  key: string
  date: InstrumentDate
  /** What it did, or why that is not known. */
  said: string
  rates: readonly Moved[]
  /** Which way the line went, and where it was after the meeting. */
  way: 'raised' | 'cut' | null
  level: number | null
  votes: Votes | null
}
/** The meetings that were held, and the level of the followed rate, which is `rate`, from the first of them on. */
export type Decisions = { points: readonly Decision[]; line: readonly SeriesPoint[]; rate: string | null; votes: boolean }

export function decisionsOf({ meetings, changes, rate }: InstrumentEvents): Decisions | null {
  const held = meetings.filter(({ state }) => state === 'held')
  if (!held.length) return null
  const first = held[0].date, ours = ({ outcome }: Meeting) => outcome?.rates.find((one) => one.rate === rate)
  const levelOn = (date: InstrumentDate): number | null => changes.filter((change) => change.date <= date).at(-1)?.after ?? changes[0]?.before ?? held.flatMap((one) => ours(one)?.before ?? [])[0] ?? null
  const points = held.map((meeting): Decision => {
    const { date, outcome, outcomeMissing, votes } = meeting, moved = ours(meeting), way = moved ? wayOf(moved) : 'unchanged'
    return { key: date, date, said: outcome ? DID[outcome.did] : NO_OUTCOME[outcomeMissing ?? 'unknown'].missing, rates: outcome?.rates ?? [], way: way === 'unchanged' ? null : way, level: moved?.after ?? levelOn(date), votes }
  })
  const start = levelOn(first), line = [...(start === null ? [] : [{ date: first, value: start }]), ...changes.flatMap(({ date, after }) => (date > first ? [{ date, value: after }] : []))]
  return { points, line, rate, votes: points.some((point) => point.votes !== null) }
}

/** The line from a day on, opening at the level of that day, however long before it was set. */
export function lineSince(line: readonly SeriesPoint[], date: InstrumentDate): SeriesPoint[] {
  const opens = line.filter((point) => point.date <= date).at(-1)
  return [...(opens ? [{ date, value: opens.value }] : []), ...line.filter((point) => point.date > date)]
}

/** A bank inside a sentence. A name that describes it in English takes the article, one in another language or that starts as a proper name does not. */
export const bankCalled = (name: string): string => (/ of |(National|Central|Reserve) Bank$|Authority$|^Federal Reserve$/.test(name) ? `the ${name}` : name)
