/**
 * When an invented event happens, as the backend says it of every kind: the block `when` and the name of the kind beside it.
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
export function moment(kind, day, state, { hour = null, place = null, offset = 0, until = null, lastDay = null, usual = false, dayIs = null, knownOn = null } = {}) {
  const at = !hour ? null : place ? instant(day, hour, place) : new Date(Date.parse(`${day}T${hour}:00Z`) - offset * 3_600_000).toISOString().replace('.000Z', 'Z')
  return {
    kindName: KIND_NAMES[kind],
    when: {
      day, hour, until, lastDay, hourIs: BEGINS.includes(kind) ? 'starts_the_day' : !hour ? 'not_known' : until ? 'whole_hour' : usual ? 'usual' : 'exact', timezone: hour ? place : null, at, state,
      dayIs: state === 'to_come' ? dayIs ?? { results: 'expected', release: 'scheduled' }[kind] ?? null : null, knownOn,
    },
  }
}

/** The same answer as a backend from before the block sends it. */
export function older(answer) {
  if (Array.isArray(answer)) return answer.map(older)
  if (answer === null || typeof answer !== 'object') return answer
  return Object.fromEntries(Object.entries(answer).flatMap(([key, value]) => (['when', 'kindName', 'resultId', 'firstDay', 'lastDay'].includes(key) ? [] : [[key, older(value)]])))
}
