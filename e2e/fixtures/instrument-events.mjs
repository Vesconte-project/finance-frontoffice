import { auctionsOf, SOLD } from './instrument-auctions.mjs'
import { bankWithMeetings, MEETING_BANKS, MEETING_SOURCE } from './instrument-meetings.mjs'
import { BANKS } from './instrument-rates.mjs'
import { moment } from './when.mjs'

/**
 * Invented events, as the backend sends them (`/v1/instruments/<id>/events`): the shape of a kept answer, and no figure here is a real one.
 *
 * - `country:qa-north`, `yields:qa-land`   two reports with dates, past and due, and the changes of a bank's rate
 * - `country:qa-south`    in a union of money since 2010: the changes of the union's bank from that day, and the union's unemployment
 * - `country:egypt`       a figure of its own with dates, and a bank whose source was silent for months
 * - `country:qa-isle`     nothing is tied to it
 * - `country:hungary`     a bank that nobody has collected yet
 * - `country:vietnam`     its answer comes long after the page
 * - `qa-limit` of each kind, `country:iceland` (a failure), `romania` (no answer at all): each way a list can fail or wait
 * - `index:qa-prices`     what is due in four weeks; `qa-paid` nothing is ever due; `qa-small` nothing is due in these weeks; `qa-reward` comes long after the page
 * - `central-bank:qa-*`   every change of each bank, as its page draws them
 * - `central-bank:qa-vote`, `qa-council`, `qa-slow`   banks with meetings (`instrument-meetings.mjs`); every other bank has none, as of a backend that does not know them
 * - `yields:united-states`   the same reports and changes, beside auctions (instrument-auctions.mjs); every other refuses the word, as a backend that does not know them
 * - any other: the backend does not know the question
 */
/** The day these answers are of. */
const TODAY = '2026-12-25'
const PERCENT = { kind: 'percent', currency: null }, DAY = 86_400_000
const plus = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10)
const round = (value) => Number(value.toFixed(4))
const head = (id, name, hasPage = true) => ({ id, kind: id.split(':')[0], name, hasPage })
const PRICES = head('macro:qa-year', 'Qa Land inflation'), JOBS = head('macro:qa-jobs', 'Qa Land unemployment', false), UNION_JOBS = head('macro:qa-union-jobs', 'Qa Union unemployment', false)
const SOURCE = { [PRICES.id]: ['Source: Qa Land Statistics, prices (P-1).', 'change_12m'], [JOBS.id]: ['Source: Qa Land Statistics, work (W-1).', 'rate'], [UNION_JOBS.id]: ['Source: Qa Union Statistics, work (U-1).', 'rate'], 'country:egypt': ['Source: Qa Nile Statistics (N-1).', 'rate'], bank: ['Source: Qa Bank of Records, policy rates.', 'policy_rate'], meetings: [MEETING_SOURCE, 'meetings'] }

const figure = (value, early = false) => ({ value, early })
const release = (of, date, period, said, { time = '08:30', timezone = 'America/New_York' } = {}) => ({
  date, time, timezone, ...moment('release', date, said.missing === 'not_yet' ? 'to_come' : said.missing === 'not_out' ? 'due' : 'out', { hour: time, place: timezone, usual: true }), kind: 'release', title: `The title of the source for ${of.name}`, instrument: of, source: (SOURCE[of.id])[0],
  release: { period: `${period}-01`, again: false, says: SOURCE[of.id][1], unit: PERCENT, published: null, now: null, missing: null, ...said }, rate: null,
})
const DUE = { missing: 'not_yet' }
const UNION_CLOCK = { time: '11:00', timezone: 'Europe/Luxembourg' }
const changesOf = (id, since = '') => {
  const { name, rate, moves } = BANKS[id]
  return moves.flatMap(([date, after], index) => (index && after !== moves[index - 1][1] && date >= since
    ? [{ date, time: null, timezone: null, ...moment('rate_change', date, 'out'), kind: 'rate_change', title: rate, instrument: head(id, name), source: SOURCE.bank[0], release: null, rate: { before: moves[index - 1][1], after, change: round(after - moves[index - 1][1]) } }] : []))
}
const of = (kind, instrument, more = {}) => ({ kind, instrument, dates: kind === 'release' ? 'published' : 'in_force', leavesOut: kind === 'release' ? [] : ['unchanged_decisions'], datesFrom: null, knownFrom: null, missing: instrument ? null : 'nothing_tied', ...more })
const bankOf = (id, since, more = {}) => { const from = since ?? BANKS[id].moves[0][0]; return of('rate_change', head(id, BANKS[id].name), { datesFrom: from, knownFrom: from, ...more }) }
const REPORTS = [
  release(PRICES, '2026-10-14', '2026-09', { published: figure(2.6), now: figure(2.7) }),
  release(PRICES, '2026-11-12', '2026-10', { missing: 'no_rate' }),
  release(JOBS, '2026-12-04', '2026-11', { missing: 'not_kept', now: figure(4.4) }),
  release(PRICES, '2026-12-10', '2026-11', { published: figure(2.8, true), now: figure(2.8) }),
  release(PRICES, '2026-12-17', '2026-11', { published: figure(2.8), now: figure(2.8), again: true }),
  release(JOBS, '2026-12-18', '2026-10', { missing: 'not_out' }),
  ...['2026-12', '2027-01', '2027-02', '2027-03'].flatMap((period, index) => [
    release(JOBS, plus('2027-01-08', index * 28), period, DUE), release(PRICES, plus('2027-01-13', index * 28), period, DUE), release(PRICES, plus('2027-01-20', index * 28), period, { ...DUE, again: true }),
  ]),
]
const REPORTED = [of('release', PRICES, { datesFrom: '2026-10-14', knownFrom: '2026-10-01' }), of('release', JOBS, { datesFrom: '2026-12-04', knownFrom: '2026-12-01' })]
const SOUTH = '2010-01-01'
const STUDIED = head('country:egypt', 'Qa Egypt')

const answer = (id, name, rows, looked) => {
  const events = [...rows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), told = new Set(events.map(({ source }) => source))
  return { instrument: head(id, name), knownFrom: '1999-01-01', knownOn: null, more: false, of: looked, events, sources: Object.values(SOURCE).filter(([attribution]) => told.has(attribution)).map(([attribution, key]) => ({ provider: 'qa', attribution, figures: [key], ...(key === 'change_12m' ? { ours: [key] } : {}) })) }
}
const NONE = [of('release', null), of('rate_change', null)]
const LAND = (id, name) => answer(id, name, [...REPORTS, ...changesOf('central-bank:qa-reserve')], [...REPORTED, bankOf('central-bank:qa-reserve')])
const ANSWERS = {
  'country:qa-north': () => LAND('country:qa-north', 'Qa North'),
  'yields:qa-land': () => LAND('yields:qa-land', 'Qa Land government bond yields'),
  [SOLD]: () => LAND(SOLD, 'Qa States government bond yields'),
  'country:qa-south': () => answer('country:qa-south', 'Qa South', [release(UNION_JOBS, '2026-12-03', '2026-10', { published: figure(6.3), now: figure(6.3) }, UNION_CLOCK), release(UNION_JOBS, '2027-01-08', '2026-11', DUE, UNION_CLOCK), ...changesOf('central-bank:qa-union', SOUTH)], [of('release', UNION_JOBS, { datesFrom: '2026-12-03', knownFrom: '2026-12-01' }), bankOf('central-bank:qa-union', SOUTH)]),
  'country:egypt': () => answer('country:egypt', 'Qa Egypt', [release(STUDIED, '2026-12-22', '2026-11', { published: figure(7.1), now: figure(7.1) }, { time: null, timezone: null }), ...changesOf('central-bank:qa-still')], [of('release', STUDIED, { datesFrom: '2026-12-22', knownFrom: '2026-12-01' }), bankOf('central-bank:qa-still', undefined, { leavesOut: ['unchanged_decisions', 'changes_in_a_silence'] })]),
  'country:qa-isle': () => answer('country:qa-isle', 'Qa Isle', [], NONE),
  'country:hungary': () => answer('country:hungary', 'Qa Hungary', [], [of('release', null), of('rate_change', head('central-bank:qa-new', 'Qa New Bank', false), { missing: 'not_collected' })]),
  'country:vietnam': () => LAND('country:vietnam', 'Qa Vietnam'),
  'index:qa-prices': (from) => answer('index:qa-prices', 'Qa Prices', [release(JOBS, plus(from, 9), '2026-12', DUE), release(PRICES, plus(from, 14), '2026-12', DUE), release(PRICES, plus(from, 21), '2026-12', { ...DUE, again: true })], REPORTED),
  'index:qa-reward': (from) => answer('index:qa-reward', 'Qa Reward', [release(PRICES, plus(from, 14), '2026-12', DUE)], REPORTED),
  'index:qa-small': () => answer('index:qa-small', 'Qa Small', [], REPORTED),
  'index:qa-paid': () => answer('index:qa-paid', 'Qa Paid', [], [of('release', null)]),
  ...Object.fromEntries(Object.entries(BANKS).map(([id, { name, holes }]) => [id, () => answer(id, name, changesOf(id), [of('release', null), bankOf(id, undefined, holes ? { leavesOut: ['unchanged_decisions', 'changes_in_a_silence'] } : {})])])),
  ...Object.fromEntries(Object.keys(MEETING_BANKS).map((id) => [id, () => { const { name, rows, of: looked } = bankWithMeetings(id); return answer(id, name, rows, looked) }])),
}
const LATE = { 'country:vietnam': 1500, 'index:qa-reward': 1500, 'central-bank:qa-slow': 1500 }
const LIMIT = () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } })
const FAILS = {
  'country:qa-limit': LIMIT, 'yields:qa-limit': LIMIT, 'central-bank:qa-limit': LIMIT, 'index:qa-limit': LIMIT,
  'country:iceland': () => ({ status: 500, body: { detail: 'fixture failure' } }),
}

export function instrumentEventsFixture(path, query = new URLSearchParams()) {
  const id = decodeURIComponent(path.match(/^\/v1\/instruments\/([^/]+)\/events$/)?.[1] ?? '')
  if (!id) return null
  if (FAILS[id]) return FAILS[id]()
  if (!Object.hasOwn(ANSWERS, id)) return { status: 404, body: { detail: 'Not Found' } }
  const known = query.get('known_on')
  if (known && known < '2026-12-01') return { status: 404, body: { detail: 'Nothing is known of that day.', knownFrom: '2026-12-01' } }
  if (query.get('kind') === 'auction') return auctionsOf(id, ANSWERS[id]().instrument.name, query) ?? { status: 422, body: { detail: 'Input should be release, rate_change or meeting' } }
  // What is to come is counted from the day these answers are of, or a meeting to come would be over once the tests run after it.
  const kind = query.get('kind'), asked = query.get('from'), from = kind === 'meeting' && asked > TODAY ? TODAY : asked, to = query.get('to')
  // A backend from before the meetings refuses the question.
  if (kind === 'meeting' && !MEETING_BANKS[id]) return { status: 422, body: { detail: 'Input should be release or rate_change' } }
  const whole = ANSWERS[id](from ?? TODAY)
  const body = { ...whole, knownOn: known, of: whole.of.filter((one) => !kind || one.kind === kind), events: whole.events.filter((one) => (!kind || one.kind === kind) && (!from || one.date >= from) && (!to || one.date <= to)) }
  return { status: 200, body, delayMs: LATE[id] ?? 0 }
}
