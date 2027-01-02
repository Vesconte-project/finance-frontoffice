/**
 * When an invented event happens, as the backend says it of every kind: the block `when` and the name of the kind beside it.
 * Beside it what a listing's session, a changed day and a last day to deliver say, null where a fixture does not give them.
 * What is still to come is said by each fixture and never worked out from the clock, so that a page reads the same on every day the tests run.
 */
const KIND_NAMES = {
  results: 'Results', ex_dividend: 'Ex-dividend date', split: 'Stock split', filing: 'SEC filing', release: 'Economic release',
  meeting: 'Central bank meeting', rate_change: 'Policy rate change', auction: 'Government debt sale',
}
const BEGINS = ['ex_dividend', 'split', 'rate_change']

/** The instant of a clock time in a place. */
function instant(day, hour, place) {
  const wanted = Date.parse(`${day}T${hour}:00Z`), format = new Intl.DateTimeFormat('en-US', { timeZone: place, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
  const shown = (time) => { const part = Object.fromEntries(format.formatToParts(time).map(({ type, value }) => [type, Number(value)])); return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) }
  const guess = wanted - (shown(wanted) - wanted)
  return new Date(guess - (shown(guess) - wanted)).toISOString().replace('.000Z', 'Z')
}

/** `hour` is on the clock of `place`; without a place, that of an exchange whose name nobody gave, `offset` hours from UTC. */
export function moment(kind, day, state, { hour = null, place = null, offset = 0, until = null, lastDay = null, usual = false, dayIs = null, knownOn = null, session = null, plan = null, dueBy = null } = {}) {
  const at = !hour ? null : place ? instant(day, hour, place) : new Date(Date.parse(`${day}T${hour}:00Z`) - offset * 3_600_000).toISOString().replace('.000Z', 'Z')
  return {
    kindName: KIND_NAMES[kind], session: session && { exchange: 'XNYS', partFrom: null, partTo: null, closedEarlyAt: null, before: null, first: null, last: null, move: null, ...session },
    plan: plan && { before: null, beforeIs: null, beforePassed: false, changedOn: null, first: plan.before ?? null, times: plan.before ? 1 : 0, off: null, offOn: null, offIs: null, wasOff: null, wasOffOn: null, backOn: null, ...plan },
    dueBy: dueBy && { day: null, what: 'report', periodEnd: null, by: 'rule', place: 'US', count: null, unit: null, was: null, onlyIf: null, noticeOn: null, filedOn: null, state: null, daysLeft: null, why: null, ...dueBy },
    when: {
      day, hour, until, lastDay, hourIs: BEGINS.includes(kind) ? 'starts_the_day' : !hour ? 'not_known' : until ? 'whole_hour' : usual ? 'usual' : 'exact', timezone: place, at, state,
      dayIs: state === 'to_come' ? dayIs ?? { results: 'expected', release: 'scheduled' }[kind] ?? null : null, knownOn,
    },
  }
}
