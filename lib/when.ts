import { formatClockIn, formatDayMonth, formatFullDay, formatFullMoment, formatTime, timeZonePlace } from './format-date'

/**
 * When an event happens, in words: the one file that has them, for every kind of event and every page
 * (`tests/when.test.ts`). The backend says when in one block, `when`, and beside it the session that the event can
 * move (`session`), what happened to its day (`plan`) and the last day to deliver its report (`dueBy`).
 * `tests/contracts/when_examples.json` and `moved_examples.json` have the words, the same bytes in every repository.
 * An answer without one of the three says nothing of it.
 *
 * The day and the hour are those of the place of the event, so every reader sees the same line. An hour is
 * never guessed: one that nobody gives is said to be missing. What is left until then is the only thing that
 * changes with the clock (`components/ui/TimeLeft.tsx`).
 */

const HOUR_IS = ['exact', 'whole_hour', 'usual', 'starts_the_day', 'not_known'] as const
const STATES = ['to_come', 'due', 'out'] as const
const DAY_IS = ['expected', 'tentative', 'scheduled'] as const

/** A day that was given can be called off by who gave it, or only leave the calendar of its source, which says no reason. */
const OFF = ['called_off', 'taken_out'] as const
const PARTS = ['before_open', 'during', 'after_close', 'no_session', 'before_close'] as const
const DUE_STATES = ['to_come', 'met', 'passed', 'over'] as const
const NOT_DUE = ['country_not_read', 'class_not_known', 'period_not_known'] as const
type Off = (typeof OFF)[number]
type Part = (typeof PARTS)[number]

/** The session of the exchange of a listing that the event can move: the first that closes after it. */
export type Session = {
  /** Null where nobody knows its exchange, and then all the rest is null too. */
  exchange: string | null
  /** The part of the day of both ends of its moment: they are two when the hour is not known. */
  partFrom: Part | null
  partTo: Part | null
  closedEarlyAt: string | null
  before: string | null
  first: string | null
  /** Another than `first` when it can be either of the two. */
  last: string | null
  /** In percent, from the close of `before` to the one of `last`, and the two closes as they are stored. */
  move: { from: number; to: number; percent: number } | null
}
/** What happened to its day. */
export type Plan = {
  before: string | null
  beforeIs: (typeof DAY_IS)[number] | null
  beforePassed: boolean
  changedOn: string | null
  first: string | null
  times: number
  off: Off | null
  offOn: string | null
  offIs: (typeof DAY_IS)[number] | null
  wasOff: Off | null
  wasOffOn: string | null
  backOn: string | null
}
/** The last day to deliver the report of a period. */
export type DueBy = {
  day: string | null
  what: 'report' | 'results'
  periodEnd: string | null
  by: 'rule' | 'source' | null
  place: string | null
  count: number | null
  unit: 'days' | 'months' | null
  was: string | null
  onlyIf: 'same_size_class' | null
  noticeOn: string | null
  filedOn: string | null
  state: (typeof DUE_STATES)[number] | null
  daysLeft: number | null
  why: (typeof NOT_DUE)[number] | null
}

export type When = {
  /** At the place of the event, as the hours are. */
  day: string
  hour: string | null
  /** The end of an hour that is only known to be somewhere in it. */
  until: string | null
  /** The last of several days, any of which it can be. */
  lastDay: string | null
  /** Null where nothing is to be said of its hour. */
  hourIs: (typeof HOUR_IS)[number] | null
  /** Null for a place that is not known by its name. */
  timezone: string | null
  at: string | null
  /** `due`: its moment has passed and we have nothing of it. Null for one that was called off. */
  state: (typeof STATES)[number] | null
  /** Of one that is still to come: whether its day is sure. */
  dayIs: (typeof DAY_IS)[number] | null
  /** The day on which we read it, in UTC. */
  knownOn: string | null
  session?: Session | null
  plan?: Plan | null
  dueBy?: DueBy | null
}

/** The kinds of event by the name that a reader sees, as the backend serves them (`kindName`). */
export const KIND_NAME = {
  results: 'Results', ex_dividend: 'Ex-dividend date', split: 'Stock split', filing: 'SEC filing',
  release: 'Economic release', meeting: 'Central bank meeting', rate_change: 'Policy rate change', auction: 'Government debt sale',
} as const
export type WhenKind = keyof typeof KIND_NAME

const DAY = /^\d{4}-\d{2}-\d{2}$/, CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/, ZONE = /^(UTC|[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+)$/

type Raw = Record<string, unknown>
const rawOf = (value: unknown): Raw | null => (typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Raw : null)
const oneOf = <T extends string>(value: unknown, known: readonly T[]): T | null => (known.includes(value as T) ? value as T : null)
const isDay = (value: unknown): value is string => typeof value === 'string' && DAY.test(value)
const isInstant = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value))
const dayOf = (value: unknown): string | null => (isDay(value) ? value : null)
const wholeOf = (value: unknown): number | null => (Number.isInteger(value) ? value as number : null)

/**
 * The block of an answer, with the three that stand `beside` it in the same row. Null for what is no such block. A word that the site does
 * not have yet says nothing, and takes nothing away: of an event in a state that is new here only the day is said, and never that it is off.
 */
export function readWhen(value: unknown, beside?: unknown): When | null {
  const raw = rawOf(value), row = rawOf(beside)
  if (!raw) return null
  const text = (key: keyof When, form: RegExp) => (raw[key] === null || raw[key] === undefined ? null : typeof raw[key] === 'string' && form.test(raw[key]) ? raw[key] : undefined)
  const read = { day: text('day', DAY), hour: text('hour', CLOCK), until: text('until', CLOCK), lastDay: text('lastDay', DAY), timezone: text('timezone', ZONE), knownOn: text('knownOn', DAY) }
  const at = raw.at === null || raw.at === undefined ? null : isInstant(raw.at) ? raw.at : undefined
  if (!read.day || at === undefined || Object.values(read).includes(undefined)) return null
  if (raw.state !== null && oneOf(raw.state, STATES) === null) return onDay(read.day)
  const hourIs = oneOf(raw.hourIs, HOUR_IS)
  if ((hourIs === 'exact' || hourIs === 'usual' || hourIs === 'whole_hour') && (!read.hour || (hourIs === 'whole_hour' && !read.until))) return null
  return { ...read, at, hourIs, state: oneOf(raw.state, STATES), dayIs: oneOf(raw.dayIs, DAY_IS), session: readSession(row?.session), plan: readPlan(row?.plan), dueBy: readDueBy(row?.dueBy) } as When
}

function readSession(value: unknown): Session | null {
  const raw = rawOf(value), move = rawOf(raw?.move)
  if (!raw) return null
  const { from, to, percent } = move ?? {}, priced = [from, to, percent].every((one) => typeof one === 'number' && Number.isFinite(one))
  return {
    exchange: typeof raw.exchange === 'string' ? raw.exchange : null, partFrom: oneOf(raw.partFrom, PARTS), partTo: oneOf(raw.partTo, PARTS), closedEarlyAt: isInstant(raw.closedEarlyAt) ? raw.closedEarlyAt : null,
    before: dayOf(raw.before), first: dayOf(raw.first), last: dayOf(raw.last), move: priced ? { from, to, percent } as Session['move'] : null,
  }
}

function readPlan(value: unknown): Plan | null {
  const raw = rawOf(value)
  return raw && {
    before: dayOf(raw.before), beforeIs: oneOf(raw.beforeIs, DAY_IS), beforePassed: raw.beforePassed === true, changedOn: dayOf(raw.changedOn), first: dayOf(raw.first), times: wholeOf(raw.times) ?? 0,
    off: oneOf(raw.off, OFF), offOn: dayOf(raw.offOn), offIs: oneOf(raw.offIs, DAY_IS), wasOff: oneOf(raw.wasOff, OFF), wasOffOn: dayOf(raw.wasOffOn), backOn: dayOf(raw.backOn),
  }
}

/** Also of the next report of a company that has no next results (`nextReport`). */
export function readDueBy(value: unknown): DueBy | null {
  const raw = rawOf(value), what = raw && oneOf(raw.what, ['report', 'results'])
  return raw && what && {
    what, day: dayOf(raw.day), periodEnd: dayOf(raw.periodEnd), by: oneOf(raw.by, ['rule', 'source']), place: typeof raw.place === 'string' ? raw.place : null, count: wholeOf(raw.count), unit: oneOf(raw.unit, ['days', 'months']),
    was: dayOf(raw.was), onlyIf: oneOf(raw.onlyIf, ['same_size_class']), noticeOn: dayOf(raw.noticeOn), filedOn: dayOf(raw.filedOn), state: oneOf(raw.state, DUE_STATES), daysLeft: wholeOf(raw.daysLeft), why: oneOf(raw.why, NOT_DUE),
  }
}

/** A day of which nothing else is said. */
export const onDay = (day: string, more: Partial<When> = {}): When => ({ day, hour: null, until: null, lastDay: null, hourIs: null, timezone: null, at: null, state: 'out', dayIs: null, knownOn: null, ...more })

/** Whether it is still to come. One that was called off is, until its day has ended. */
export const isToCome = ({ state, day }: When, today: string): boolean => (state === null ? day >= today : state === 'to_come')

/** What begins with its day has no hour of its own. */
const BEGINS: Partial<Record<string, string>> = {
  ex_dividend: 'ex-dividend date: whoever buys from this day on does not get it',
  split: 'first day after the split',
  rate_change: 'first day in force',
}
const SURE = { expected: 'expected day', tentative: 'the day may still move', scheduled: null } as const
const HOUR = { exact: 'hour given by the source', usual: 'usual hour of the source', whole_hour: 'the source gives only the hour', not_known: 'the source gives no hour', starts_the_day: null } as const

/** The clock of an hour: `New York time`. */
export const placeTime = (zone: string): string => (zone === 'UTC' ? zone : `${timeZonePlace(zone)} time`)

export type WhenWords = {
  /** The whole of it on one line: `lead`, `day` and `rest`, which a list sets apart. */
  line: string
  lead: string | null
  day: string
  rest: string | null
  /** The same for a machine: the instant, or the day where no hour is known. */
  stamp: string
  /** For who wants it: the moment in UTC, the exchange, where the hour is from, the day on which we read it, how often its day changed and how its last day is counted. */
  technical: string | null
  /** What happened to its day. Of one that is off it is the `line` too. */
  change: string | null
  /** The same in two words, for a list that never says when: only of a day that was given, because a guess changes often. */
  sign: 'New day' | 'Called off' | 'Taken out' | null
  /** The part of the session, of a listing. */
  session: string | null
  /** The move that it can have made, and between which closes. `percent` is null where there is none yet, and `span` says why. */
  move: { percent: string | null; down: boolean; span: string } | null
  /** The last day to deliver the report, where it is known. */
  lastDay: string | null
}

/** `today` only tells why there is no move: a session of a later day has not closed, one of today may have or not, and one of before has no price. */
export function whenWords(when: When, kind: string, today = new Date().toISOString().slice(0, 10)): WhenWords {
  const change = changeWords(when, kind), { plan, dueBy } = when
  return {
    ...momentWords(when, kind), ...(change && plan?.off ? { line: change } : {}), change, sign: signOf(when),
    session: when.state === null ? null : sessionWords(when), move: moveWords(when, today), lastDay: dueBy?.day ? dueWords(dueBy) : null,
  }
}

function momentWords(when: When, kind: string): Pick<WhenWords, 'line' | 'lead' | 'day' | 'rest' | 'stamp' | 'technical'> {
  const { day, hour, until, lastDay, hourIs, timezone, at, state, dayIs } = when, joined = (parts: readonly (string | null | undefined)[]) => parts.filter(Boolean).join(' · ') || null
  const said = (lead: string | null, shown: string, rest: string | null) => ({ line: joined([[lead, shown].filter(Boolean).join(' '), rest])!, lead, day: shown, rest, stamp: hour && at && state !== null ? at : day, technical: joined(technicalOf(when)) })
  const date = formatFullDay(day)!
  // One that was called off has no moment, only the day it was planned for.
  if (state === null) return said(null, date, null)
  if (state === 'due') return said('Expected', date, 'we have no figure yet')
  const sure = dayIs && SURE[dayIs]
  if (lastDay) return said('From', `${day.slice(0, 4) === lastDay.slice(0, 4) ? formatDayMonth(day) : date} to ${formatFullDay(lastDay)}`, dayIs === 'expected' ? 'expected days' : sure)
  const clock = timezone === null ? 'exchange time' : placeTime(timezone)
  const moment = {
    exact: `${hour}, ${clock}`, usual: `${hour}, ${clock}`, whole_hour: `between ${hour} and ${until}, ${clock}`,
    starts_the_day: BEGINS[kind] ?? null, not_known: 'hour not known',
  }
  return said(null, date, joined([hourIs && moment[hourIs], sure]))
}

/** The moment in UTC has its own day where that is not the one of the event. */
function technicalOf({ day, at, state, hourIs, timezone, knownOn, session, plan, dueBy }: When): (string | null | undefined)[] {
  const moment = at && state !== null && hourIs !== 'starts_the_day' && timezone !== 'UTC' ? at.slice(0, 10) === day ? formatTime(at) : formatFullMoment(at) : null
  return [
    moment, state && session?.exchange, state && hourIs && HOUR[hourIs], knownOn && `read on ${formatFullDay(knownOn)}`, plan?.times ? `day changed ${many(plan.times, 'time')}` : null,
    dueBy?.day && dueBy.count && dueBy.unit && dueBy.periodEnd ? `last day ${many(dueBy.count, dueBy.unit.slice(0, -1))} after ${formatFullDay(dueBy.periodEnd)}${byRule(dueBy) ? `, by the rule of ${byRule(dueBy)}` : ''}` : null,
    dueBy && !dueBy.day ? dueWords(dueBy) : null,
  ]
}

const many = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`
const HAD_DAY = { expected: 'expected on', tentative: 'planned for', scheduled: 'planned for' } as const
/** Their source publishes on the day itself, so a day that passed without anything had nothing. The results of a company can be out and not here. */
const PUBLISHED: readonly string[] = ['release', 'meeting', 'auction']

/** What happened to the day, as `plan` has it. No reason is said: no source gives one. */
function changeWords({ day, state, dayIs, plan }: When, kind: string): string | null {
  if (!plan) return null
  const { before, beforeIs, beforePassed, changedOn, first, times, off, offOn, offIs, wasOff, backOn } = plan
  const full = (date: string) => formatFullDay(date)!, saw = (what: string, on: string | null) => (on ? `. We saw ${what} on ${full(on)}` : '')
  if (off) return `${off === 'called_off' ? 'Called off' : 'Taken out of the calendar'}. It was ${HAD_DAY[offIs ?? 'scheduled']} ${full(day)}${saw('it', offOn)}`
  if (state === 'out') return before ? `It was ${HAD_DAY[beforeIs ?? 'scheduled']} ${full(before)}` : null
  if (wasOff && backOn) return `${wasOff === 'called_off' ? 'It was called off, and is on again' : 'It was taken out of the calendar, and is there again'}${saw('it', backOn)}`
  if (!before) return null
  if (wasOff === 'called_off') return `It was called off, and now has a new day. It was ${HAD_DAY[beforeIs ?? 'scheduled']} ${full(before)}${saw('the new day', changedOn)}`
  const guess = beforeIs === 'expected', sure = guess && dayIs !== 'expected' && state === 'to_come'
  const seen = times > 1 && changedOn ? `. We saw ${times} changes, the last on ${full(changedOn)}${first ? `. The first day was ${full(first)}` : ''}` : saw(sure ? 'it' : 'the change', changedOn)
  const passed = beforePassed && kind === 'results' ? ', and we have no figure from that day' : ''
  if (sure) return `The day is now confirmed. It was expected on ${full(before)}${passed}${seen}`
  if (guess) return `The expected day changed. It was ${full(before)}${passed}${seen}`
  const days = Math.round((Date.parse(day) - Date.parse(before)) / 86_400_000)
  return `Now ${many(Math.abs(days), 'day')} ${days < 0 ? 'sooner' : 'later'}: ${beforePassed && PUBLISHED.includes(kind) ? `nothing came out on ${full(before)}` : `it was ${full(before)}${passed}`}${seen}`
}

function signOf({ state, plan }: When): WhenWords['sign'] {
  // An answer without `plan` has only those that their source called off.
  if (state === null) return plan?.off === 'taken_out' ? 'Taken out' : 'Called off'
  return state !== 'out' && plan?.before && plan.beforeIs !== 'expected' ? 'New day' : null
}

/** The words of the parts of a session, also where the Model Lab places its own instants. */
export const PART: Record<Part, string> = { before_open: 'Before the open', during: 'During the session', after_close: 'After the close', no_session: 'The exchange was closed that day', before_close: 'Before the figure of that day was fixed' }

/** The part of the session. What begins with its day has no hour, and only a day on which the exchange was closed says something of it. */
function sessionWords({ session, hourIs, timezone, state, lastDay }: When): string | null {
  // Of several days, any of which it can be, there is no one part to say.
  if (!session || lastDay) return null
  const { exchange, partFrom, partTo, closedEarlyAt } = session, place = timezone && timezone !== 'UTC' ? timeZonePlace(timezone) : null, begins = hourIs === 'starts_the_day'
  if (partFrom === 'no_session' && partTo === 'no_session') return `${place ?? 'The exchange'} ${state === 'to_come' ? 'is' : 'was'} closed that day`
  if (begins) return null
  if (!exchange) return 'We do not have the opening hours of this exchange'
  if (!partFrom || !partTo) return null
  const usual = hourIs === 'usual' ? ', by its usual hour' : ''
  if (partFrom === partTo) return `${PART[partFrom]}${partFrom === 'after_close' && closedEarlyAt && place ? `: ${place} closed early, at ${formatClockIn(Date.parse(closedEarlyAt), timezone!)}` : ''}${usual}`
  if (hourIs === 'whole_hour' && partFrom === 'during' && partTo === 'after_close') return 'During the session or after the close: we only know the hour'
  if (hourIs === 'whole_hour' && partFrom === 'before_open' && partTo === 'during') return 'Before the open or during the session: we only know the hour'
  return 'It could be before or after the close'
}

/** The served move of one that happened. Nothing is worked out here but whether a dividend or a split was between the two closes. */
function moveWords({ state, session, hourIs, lastDay }: When, today: string): WhenWords['move'] {
  if (state !== 'out' || !session?.last) return null
  const { before, first, last, move } = session
  if (!move || !before) return { percent: null, down: false, span: last > today ? 'The first session after it has not closed yet' : last === today ? 'There is no price yet of the first session after it' : 'We have no price of that session' }
  const tenths = Math.round(Math.abs(move.percent) * 10) / 10, down = move.percent < 0 && tenths > 0, two = first !== last, paid = Math.abs((move.to / move.from - 1) * 100 - move.percent) > 0.01
  const why = !two ? '' : hourIs === 'not_known' ? ', because the hour is not known' : hourIs === 'whole_hour' ? ', because we only know the hour' : ''
  return {
    percent: `${tenths === 0 ? '' : down ? '\u2212' : '+'}${tenths.toFixed(1)}%${!two ? '' : lastDay ? ' over the sessions of those days' : ' over two sessions'}`, down,
    span: `close of ${formatDayMonth(before)} to close of ${formatDayMonth(last)}${why}${paid ? ', dividends and splits taken into account' : ''}`,
  }
}

/** The places whose rules are read, by the name that a sentence has for them. */
const RULE_OF: Partial<Record<string, string>> = { US: 'the United States' }
const byRule = ({ by, place }: DueBy) => (by === 'rule' && place ? RULE_OF[place] ?? null : null)

/** The last day to deliver, or why it is not known. */
export function dueWords(due: DueBy): string | null {
  const { day, what, periodEnd, was, onlyIf, noticeOn, filedOn, state, daysLeft, why } = due, full = (date: string) => formatFullDay(date)!
  if (!day) return why && { country_not_read: 'We do not know the last day for this country', class_not_known: 'We do not know the last day: the size class of the company is not known', period_not_known: 'We do not know the last day: the end of the period is not known' }[why]
  if (filedOn) return `The report was filed on ${full(filedOn)}. ${filedOn <= day ? `The last day was ${full(day)}` : noticeOn ? `The last day was ${full(day)}, and the company had said that it would be late` : `That was after the last day, ${full(day)}`}`
  if (noticeOn) return `The company told the regulator on ${full(noticeOn)} that this report will be late. The last day ${state === 'to_come' ? 'is' : 'was'} ${full(day)}`
  if (state === 'passed') return `${full(day)} was the last day. No report was filed by then`
  if (state !== 'to_come') return `${full(day)} was the last day${state === 'over' ? '. We do not know yet whether the report was filed' : ''}`
  const left = daysLeft === null || daysLeft > 7 || daysLeft < 0 ? '' : daysLeft === 0 ? ' · last day' : ` · ${many(daysLeft, 'day')} left`
  if (was) return `The company has more time. The report now has to be filed by ${full(day)}. It was ${full(was)}${left}`
  const rule = byRule(due), said = what === 'results' ? `the results have to be out by ${full(day)}` : `the report${periodEnd ? ` for the period that ended on ${full(periodEnd)}` : ''} has to be filed by ${full(day)}`
  return `${rule ? `By the rule of ${rule}, ${said}` : `T${said.slice(1)}`}${onlyIf ? ', if the company keeps its size class' : ''}${left}`
}

/** How long is left until an event whose hour is known: `in 7 hours`. Null once it began. */
export function timeLeft({ state, at, hourIs }: Pick<When, 'state' | 'at' | 'hourIs'>, now: number): string | null {
  if (state !== 'to_come' || !at || hourIs === 'starts_the_day') return null
  const minutes = Math.floor((Date.parse(at) - now) / 60_000)
  if (!(minutes >= 0)) return null
  const [count, unit] = minutes < 60 ? [minutes, 'minute'] : minutes < 48 * 60 ? [Math.floor(minutes / 60), 'hour'] : [Math.floor(minutes / 1440), 'day']
  return `in ${many(count, unit)}`
}

/** Said once under a list with such hours. */
export const USUAL_HOURS = 'Hours are the usual ones of each source.'
export const hasUsualHour = (rows: readonly { when: When }[]): boolean => rows.some(({ when }) => when.hourIs === 'usual' && when.state !== 'due' && when.state !== null)
