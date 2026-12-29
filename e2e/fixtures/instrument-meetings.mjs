import { BANKS } from './instrument-rates.mjs'
import { moment } from './when.mjs'

/**
 * Invented meetings of central banks, as `/v1/instruments/<id>/events` sends them (`kind: meeting`). No figure or person here is a real one.
 *
 * - `central-bank:qa-vote`      tells its votes: some against, one absent, the newest without its names, one called out of the calendar; the next has its hour, the one after can still move, a later one was called off
 * - `central-bank:qa-council`   never tells its votes, and has two rates, of which the other was its main one until September 2024: meetings that moved both, one of them, or each its own way, and one of which nobody can say what it did
 * - `central-bank:qa-slow`      as `qa-vote`, long after the page
 *
 * Each has the rate of another bank (`like`), whose page it shares.
 */
export const MEETING_BANKS = {
  'central-bank:qa-vote': { like: 'central-bank:qa-reserve', name: 'Qa Vote Bank', from: '2021-01-27', every: 45, before: 1, votes: true },
  'central-bank:qa-council': { like: 'central-bank:qa-union', name: 'Qa Council Bank', from: '1999-03-04', every: 42, before: 6, votes: false },
  'central-bank:qa-slow': { like: 'central-bank:qa-reserve', name: 'Qa Slow Bank', from: '2021-01-27', every: 45, before: 1, votes: true },
}
const DAY = 86_400_000, LAST = '2026-12-24'
const plus = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10)
const round = (value) => Number(value.toFixed(4))
export const MEETING_SOURCE = 'Source: Qa Bank of Records, calendar and minutes.'

const AGAINST = [
  [], [], [{ name: 'Ana Qa', wanted: 'preferred to raise the rate by 1/4 percentage point at this meeting' }], [],
  [{ name: 'Ana Qa', wanted: 'preferred no change to the rate at this meeting' }, { name: 'Bento Qa', wanted: 'preferred no change to the rate at this meeting' }, { name: 'Carla Qa', wanted: 'preferred to lower the rate by 1/2 percentage point at this meeting' }],
]
const NAMES = ['Dora Qa', 'Elias Qa', 'Fia Qa', 'Gil Qa', 'Hugo Qa', 'Ines Qa', 'Jon Qa', 'Kai Qa', 'Lia Qa']
/** The main rate of the council until then, by the day in force of the other's change: it was raised in 2003 when the other was cut, and stayed in 2019. */
const MAIN = { name: 'Qa Union main rate', opens: 3, after: { '2000-06-09': 4.25, '2001-09-18': 3.25, '2003-06-06': 3.5, '2006-08-09': 3.75, '2008-07-09': 4.25, '2009-01-21': 2, '2014-06-11': 0.15, '2022-07-27': 0.5, '2023-09-20': 4.5, '2024-06-12': 4.25, '2024-09-18': 3.65 }, alone: { from: '2009-05-01', after: 1 } }
const RATES = 'Source: Qa Bank of Records, policy rates.'
const NOT_HELD = { votes: null, votesMissing: 'not_held', names: [], namesMissing: 'not_held', outcome: null, outcomeMissing: 'not_held' }

function meetingsOf(id) {
  const { like, name, from, every, before, votes } = MEETING_BANKS[id], { moves, rate, mainFrom } = BANKS[like]
  const instrument = { id, kind: 'central-bank', name, hasPage: true }, source = MEETING_SOURCE
  const row = (date, meeting, { time: hour = null, timezone: place = null } = {}) => ({ date, time: hour, timezone: place, ...moment('meeting', date, meeting.state === undefined ? 'out' : meeting.state === 'cancelled' ? null : 'to_come', { hour, place, dayIs: meeting.state }), kind: 'meeting', title: `The meetings of ${name}, as their source calls them`, instrument, source, release: null, rate: null, meeting: { startsOn: votes ? plus(date, -1) : null, state: 'held', unscheduled: false, ...meeting } })
  const took = moves.flatMap(([date, after], index) => (index && plus(date, -before) >= from ? [{ date: plus(date, -before), inForce: date, before: moves[index - 1][1], after }] : []))
  const days = took.map(({ date }) => date), all = [...days]
  for (let date = from; date <= LAST; date = plus(date, every)) if (!days.some((other) => Math.abs(Date.parse(other) - Date.parse(date)) < 21 * DAY)) all.push(date)
  all.sort()
  const alone = all.find((date) => date >= MAIN.alone.from)
  let main = MAIN.opens
  const held = all.map((date, index) => {
    const move = took.find((one) => one.date === date), level = moves.findLast(([day]) => day <= date)[1], against = AGAINST[index % AGAINST.length], absent = index % 11 === 4 ? 1 : null, newest = index === all.length - 1
    const own = move ? { rate, before: move.before, after: move.after, inForce: move.inForce, source: RATES } : null, other = mainFrom && date < mainFrom, next = date === alone ? MAIN.alone.after : MAIN.after[move?.inForce] ?? main
    const moved = [...(other && next !== main ? [{ rate: MAIN.name, before: main, after: next, inForce: plus(date, before), source: RATES }] : []), ...(own ? [own] : [])]
    const ways = new Set(moved.map((one) => (one.after > one.before ? 'raised' : 'cut')))
    if (other) main = next
    const outcome = moved.length ? { did: ways.size > 1 ? 'mixed' : [...ways][0], rates: moved } : { did: 'unchanged', rates: [{ rate: other ? MAIN.name : rate, before: other ? main : level, after: other ? main : level, inForce: null, source: RATES }] }
    // One whose change is near another meeting too.
    const unsure = !votes && move?.inForce === '2001-09-18'
    return row(date, {
      unscheduled: Boolean(votes) && index === 9,
      ...(votes ? {
        votes: { for: NAMES.length, against: newest ? 0 : against.length, absent }, votesMissing: null,
        names: newest ? [] : [...NAMES.map((one) => ({ name: one, side: 'for', wanted: null })), ...against.map((one) => ({ ...one, side: 'against' })), ...(absent ? [{ name: 'Mia Qa', side: 'absent', wanted: null }] : [])], namesMissing: newest ? 'in_the_minutes' : null,
      } : { votes: null, votesMissing: 'not_published', names: [], namesMissing: 'not_published' }),
      outcome: unsure ? null : outcome, outcomeMissing: unsure ? 'not_proven' : null,
    }, votes ? { time: '14:00', timezone: 'America/New_York' } : {})
  })
  const never = votes ? {} : { votesMissing: 'not_published', namesMissing: 'not_published' }
  const coming = votes
    ? [row('2027-01-27', { ...NOT_HELD, state: 'scheduled' }, { time: '14:00', timezone: 'America/New_York' }), row('2027-03-17', { ...NOT_HELD, state: 'tentative' }), row('2027-04-28', { ...NOT_HELD, state: 'cancelled' })]
    : [row('2027-02-04', { ...NOT_HELD, ...never, state: 'scheduled', startsOn: '2027-02-03' }), row('2027-03-18', { ...NOT_HELD, ...never, state: 'scheduled', startsOn: '2027-03-17' })]
  return [...held, ...coming]
}

/** The rows of a bank, its changes and its meetings, and what was looked at. */
export function bankWithMeetings(id) {
  const { like, name } = MEETING_BANKS[id], { moves, rate } = BANKS[like], instrument = { id, kind: 'central-bank', name, hasPage: true }, meetings = meetingsOf(id)
  const changes = moves.flatMap(([date, after], index) => (index && after !== moves[index - 1][1] ? [{ date, time: null, timezone: null, ...moment('rate_change', date, 'out'), kind: 'rate_change', title: rate, instrument, source: 'Source: Qa Bank of Records, policy rates.', release: null, rate: { before: moves[index - 1][1], after, change: round(after - moves[index - 1][1]) }, meeting: null }] : []))
  const looked = (kind, dates, leavesOut, datesFrom) => ({ kind, instrument, dates, leavesOut, datesFrom, knownFrom: datesFrom, missing: null })
  return {
    name, rows: [...changes, ...meetings],
    of: [{ kind: 'release', instrument: null, dates: 'published', leavesOut: [], datesFrom: null, knownFrom: null, missing: 'nothing_tied' }, looked('rate_change', 'in_force', ['unchanged_decisions'], moves[0][0]), looked('meeting', 'decided', ['decisions_without_a_meeting'], meetings[0].date)],
  }
}
