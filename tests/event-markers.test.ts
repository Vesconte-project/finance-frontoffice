import assert from 'node:assert/strict'
import test from 'node:test'
import { buildEventMarkers, companyEvents, eventMarker, markerBarIndex, stackMarkerLevels, withNext, type EventRowLike } from '../lib/event-markers'
import { onDay } from '../lib/when'
import { distanceFromAverage } from '../lib/technical-readings'

const row = (overrides: Partial<EventRowLike>): EventRowLike => ({
  domain: 'earningsEvents',
  eventId: null,
  eventType: 'earnings',
  title: 'Q1 results',
  occursAt: '2026-01-20',
  knownAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

test('one marker per event: the latest revision wins and its date moves with it', () => {
  const markers = buildEventMarkers([
    row({ eventId: 'e1', occursAt: '2026-01-27', knownAt: '2025-12-01T00:00:00Z' }),
    row({ eventId: 'e1', occursAt: '2026-01-20', knownAt: '2026-01-05T00:00:00Z' }),
    row({ eventId: 'e1', occursAt: '2026-01-20', knownAt: '2026-01-02T00:00:00Z' }),
  ], '2026-10-04')
  assert.deepEqual(markers.map(({ id, date, category, what, title, state, words }) => [id, date, category, what, title, state, words.line]), [['e1', '2026-01-20', 'earnings', 'Results', 'Q1 results', 'out', 'Jan 20, 2026']])
})

test('recurring events with the same title stay separate when they have their own ids', () => {
  const markers = buildEventMarkers([
    row({ domain: 'corporateActions', eventType: 'cash_dividend', title: 'Quarterly dividend', eventId: 'd1', occursAt: '2026-02-10' }),
    row({ domain: 'corporateActions', eventType: 'cash_dividend', title: 'Quarterly dividend', eventId: 'd2', occursAt: '2026-05-10' }),
  ], '2026-10-04')
  assert.deepEqual(markers.map((marker) => [marker.date, marker.category]), [['2026-02-10', 'dividends'], ['2026-05-10', 'dividends']])
})

test('future, undated, untitled, market-wide and unread events are left off the chart; a split is a company event', () => {
  const markers = buildEventMarkers([
    row({ eventId: 'future', occursAt: '2026-11-01' }),
    row({ eventId: 'undated', occursAt: null }),
    row({ eventId: 'untitled', title: '  ' }),
    row({ eventId: 'macro', domain: 'economicReleases', title: 'CPI' }),
    row({ eventId: 'unknown', domain: 'someOtherDomain', eventType: 'meeting', title: 'Annual meeting', occursAt: '2026-03-01' }),
    row({ eventId: 'split', domain: 'corporateActions', eventType: 'split', title: 'split ex-date', occursAt: '2026-04-01' }),
  ], '2026-10-04')
  assert.deepEqual(markers.map((marker) => [marker.id, marker.category]), [['split', 'company']])
})

const WHEN = { day: '2026-11-17', hour: null, until: null, lastDay: null, hourIs: 'not_known', timezone: null, at: null, state: 'to_come', dayIs: 'expected', knownOn: null }

test('what is still to come, and what we have no figure of, is on no price', () => {
  const rows = [
    row({ eventId: 'a', resultId: 'r1', title: 'Earnings 2026Q3 reported', occursAt: '2026-10-29', kindName: 'Results', when: { ...WHEN, day: '2026-10-29', hour: '16:30', hourIs: 'exact', timezone: 'America/New_York', at: '2026-10-29T20:30:00Z', state: 'out', dayIs: null } }),
    row({ eventId: 'b', resultId: 'r2', title: 'Earnings 2026Q4 estimated', occursAt: '2026-11-17', when: { ...WHEN, state: 'due', dayIs: null } }),
    row({ eventId: 'c', resultId: 'r3', title: 'Earnings 2027Q1 scheduled', occursAt: '2027-02-02', when: { ...WHEN, day: '2027-02-02' } }),
  ]
  // The day of the reader's clock says nothing: only the answer does.
  for (const today of ['2026-10-01', '2026-11-20', '2027-06-01']) {
    assert.deepEqual(buildEventMarkers(rows, today).map((marker) => marker.id), ['r1'])
    assert.deepEqual(companyEvents(rows, today).map((event) => [event.title, event.words.line]), [
      ['Results for 2026Q3', 'Oct 29, 2026 · 16:30, New York time'],
      ['Results for 2026Q4', 'Expected Nov 17, 2026 · we have no figure yet'],
      ['Results for 2027Q1', 'Feb 2, 2027 · hour not known · expected day'],
    ])
  }
})

test('one result known by two readings is one event, on the day of the last of them', () => {
  const [only, ...rest] = companyEvents([
    row({ eventId: 'first', resultId: 'r', occursAt: '2026-11-10', knownAt: '2026-09-01T00:00:00Z', when: { ...WHEN, day: '2026-11-10' } }),
    row({ eventId: 'second', resultId: 'r', occursAt: '2026-11-17', knownAt: '2026-10-01T00:00:00Z', when: WHEN }),
  ], '2026-10-05')
  assert.deepEqual([only.id, only.date, rest.length], ['r', '2026-11-17', 0])
})

test('the next results are marked once, whatever day each of the two answers gives them', () => {
  const next = (day: string, resultId: string | null) => eventMarker('next-results', 'earnings', 'Results for 2026Q4', onDay(day, { state: 'to_come' }), { resultId })
  const list = [next('2027-01-05', 'r4')], days = (one: Parameters<typeof withNext>[1]) => withNext(list, one).map(({ date }) => date)
  // The same result, read before its day moved; the same day without a name; another result; and none.
  assert.deepEqual([days(next('2026-12-30', 'r4')), days(next('2027-01-05', null)), days(next('2026-12-30', 'r3')), days(null)], [['2027-01-05'], ['2027-01-05'], ['2026-12-30', '2027-01-05'], ['2027-01-05']])
})

test('an answer without the block says of a result only its day, and whether its figures are out', () => {
  const events = companyEvents([
    row({ eventId: 'out', title: 'Earnings 2026Q3 reported', occursAt: '2026-10-05' }),
    row({ eventId: 'next', title: 'Earnings  estimated', occursAt: '2026-10-05' }),
    row({ eventId: 'paid', domain: 'corporateActions', eventType: 'cash_dividend', title: 'cash_dividend ex-date', occursAt: '2026-10-05' }),
    row({ eventId: 'split', domain: 'corporateActions', eventType: 'split', title: 'split ex-date', occursAt: '2026-10-06' }),
  ], '2026-10-05')
  assert.deepEqual(events.map((event) => [event.id, event.title, event.state, event.words.line, event.words.technical, event.left]), [
    ['next', 'Results', 'to_come', 'Oct 5, 2026', null, null],
    ['out', 'Results for 2026Q3', 'out', 'Oct 5, 2026', null, null],
    // A day that begins with its event has begun.
    ['paid', 'Cash dividend', 'out', 'Oct 5, 2026 · ex-dividend date: whoever buys from this day on does not get it', null, null],
    ['split', 'Split', 'to_come', 'Oct 6, 2026 · first day after the split', null, null],
  ])
})

test('an event lands on its own trading day, or the next session after a closed day', () => {
  const daily = ['2026-01-16', '2026-01-20', '2026-01-21'].map((date) => ({ date }))
  assert.equal(markerBarIndex(daily, '2026-01-20'), 1)
  assert.equal(markerBarIndex(daily, '2026-01-18'), 1, 'a Sunday belongs to the next session')
  assert.equal(markerBarIndex(daily, '2026-01-10'), null)
  assert.equal(markerBarIndex(daily, '2026-01-22'), null)
  assert.equal(markerBarIndex([], '2026-01-20'), null)
})

test('in weeks, an event lands on the week that holds its day', () => {
  // Monday was a holiday in the second one, and the last has begun but not ended.
  const weeks = [
    { date: '2026-01-12', firstDay: '2026-01-12', lastDay: '2026-01-16' },
    { date: '2026-01-20', firstDay: '2026-01-20', lastDay: '2026-01-23' },
    { date: '2026-01-26', firstDay: '2026-01-26', lastDay: '2026-01-28' },
  ]
  const at = (day: string) => markerBarIndex(weeks, day)
  assert.deepEqual(['2026-01-12', '2026-01-14', '2026-01-16'].map(at), [0, 0, 0])
  assert.deepEqual(['2026-01-17', '2026-01-19', '2026-01-22'].map(at), [1, 1, 1])
  assert.deepEqual(['2026-01-28', '2026-01-29', '2026-01-11'].map(at), [2, null, null])
})

test('markers closer than the gap stack upwards; distant ones stay on the first level', () => {
  assert.deepEqual(stackMarkerLevels([100, 104, 108, 300, 200], 15), [0, 1, 2, 0, 0])
  assert.deepEqual(stackMarkerLevels([100, 130], 15), [0, 0])
  assert.deepEqual(stackMarkerLevels([], 15), [])
})

test('distance to an average is a signed percentage of the average', () => {
  assert.equal(distanceFromAverage(110, 100), 10)
  assert.equal(distanceFromAverage(95, 100), -5)
  assert.equal(distanceFromAverage(null, 100), null)
  assert.equal(distanceFromAverage(100, 0), null)
})
