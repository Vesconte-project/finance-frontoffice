import assert from 'node:assert/strict'
import test from 'node:test'
import type { AlertItem, PanelSummary, ThesisSummary } from '../lib/model-lab/contract'
import { UNDATED, applyFilter, byDay, dayLabel, dayOf, pulse, shortWhy, sourceKey, sourcesOf, timeOf, withinDays } from '../lib/model-lab/alerts-view'

const TODAY = '2026-12-01'

function alert(id: string, at: string, patch: Partial<AlertItem> = {}): AlertItem {
  return { id, kind: 'panel', source: 'Core panel', sourceId: 'p1', tone: 'ok', at, title: id, why: '', rule: '', before: null, after: null, read: false, ...patch }
}

const alerts: AlertItem[] = [
  alert('a', '2026-12-01T07:00:00.000Z'),
  alert('b', '2026-12-01T06:00:00.000Z', { tone: 'warn', read: true }),
  alert('c', '2026-11-30T18:00:00.000Z', { kind: 'thesis', source: 'Winners', sourceId: 't1', tone: 'bad' }),
  alert('d', '2026-11-02T09:00:00.000Z', { read: true }),
  alert('e', '2026-10-30T09:00:00.000Z', { read: true }),
]

test('the pulse has one day per day of the window, oldest first, ending today', () => {
  const days = pulse(alerts, TODAY)
  assert.equal(days.length, 30)
  assert.equal(days[0].day, '2026-11-02')
  assert.equal(days[29].day, TODAY)
  assert.deepEqual(days[29].marks.map((m) => m.id), ['b', 'a'], 'oldest at the bottom of the stack')
  assert.deepEqual(days[29].marks[0], { id: 'b', read: true }, 'a mark carries read, not tone')
  assert.deepEqual(days[0].marks.map((m) => m.id), ['d'])
  assert.equal(days.reduce((n, d) => n + d.marks.length, 0), 4, 'an alert older than the window is left out')
})

test('the window keeps the last 30 days', () => {
  const recent = withinDays(alerts, TODAY)
  assert.deepEqual(recent.map((a) => a.id), ['a', 'b', 'c', 'd'])
})

test('times are parsed, so an offset lands on its UTC day and time, and a bad time is undated', () => {
  // 00:30 in Lisbon summer time is 23:30 UTC the day before.
  assert.equal(dayOf('2026-07-01T00:30:00+01:00'), '2026-06-30')
  assert.equal(timeOf('2026-07-01T00:30:00+01:00'), '23:30 UTC')
  assert.equal(timeOf('2026-12-01T07:05:00Z'), '07:05 UTC')
  assert.equal(dayOf('yesterday'), null)
  assert.equal(timeOf(''), null)
  const late = alert('late', '2026-12-01T00:30:00+01:00')
  const odd = alert('odd', 'not a time')
  const groups = byDay([odd, late, ...alerts])
  assert.equal(groups.find((g) => g.items.some((a) => a.id === 'late'))?.day, '2026-11-30')
  assert.equal(groups.at(-1)?.day, UNDATED, 'undated alerts come last')
  assert.equal(dayLabel(UNDATED, TODAY), 'No date')
  assert.ok(!withinDays([odd], TODAY).length, 'an undated alert is in no window')
  assert.equal(pulse([odd], TODAY).reduce((n, d) => n + d.marks.length, 0), 0)
})

test('the reason stays on one line of at most fourteen words', () => {
  assert.deepEqual(shortWhy('3 of 4 models now flag it, against 1 the day before.'), { text: '3 of 4 models now flag it, against 1 the day before.', cut: false })
  const long = shortWhy('The volatility flag has been on for six days, and two of the four models have a good record.')
  assert.equal(long.cut, true)
  assert.equal(long.text.replace('…', '').split(' ').length, 14)
  assert.ok(long.text.endsWith('…'))
  assert.equal(shortWhy('  ').text, '')
})

test('days are newest first, and so are the alerts in a day', () => {
  const groups = byDay([...alerts].reverse())
  assert.deepEqual(groups.map((g) => g.day), ['2026-12-01', '2026-11-30', '2026-11-02', '2026-10-30'])
  assert.deepEqual(groups[0].items.map((a) => a.id), ['a', 'b'])
  assert.equal(dayLabel('2026-12-01', TODAY), 'Today')
  assert.equal(dayLabel('2026-11-30', TODAY), 'Yesterday')
  assert.equal(dayLabel('2026-11-02', TODAY), 'Nov 2')
  assert.equal(dayLabel('2025-11-02', TODAY), 'Nov 2, 2025')
  assert.equal(timeOf('2026-12-01T07:05:00.000Z'), '07:05 UTC')
})

test('sources count their alerts, keep quiet watched ones and join the current rule', () => {
  const panel = { id: 'p1', name: 'Core panel', members: [{}, {}, {}, {}], agreementNeeded: 3, weeklyCap: 3, quietDays: 3, holdDays: 2, status: 'watching' } as unknown as PanelSummary
  const thesis = (id: string, status: ThesisSummary['status']) => ({ id, statement: `Thesis ${id}`, status, checksHolding: 2, checksTotal: 5 }) as unknown as ThesisSummary
  const sources = sourcesOf(withinDays(alerts, TODAY), TODAY, [thesis('t1', 'watching'), thesis('t2', 'watching'), thesis('t3', 'tested')], [panel])
  assert.deepEqual(sources.map((s) => s.key), ['panel:p1', 'thesis:t1', 'thesis:t2'], 'unread first, a quiet watched thesis kept, an unwatched one left out')
  const [p, t1, t2] = sources
  assert.equal(p.total, 3)
  assert.equal(p.unread, 1)
  assert.equal(p.lastSevenDays, 2)
  assert.deepEqual(p.panel, { needed: 3, of: 4, weeklyCap: 3, quietDays: 3, holdDays: 2, status: 'watching' })
  assert.equal(t1.name, 'Winners', 'the alert names its source')
  assert.equal(t1.thesis?.id, 't1')
  assert.equal(t2.total, 0)
  assert.equal(sourcesOf([], TODAY, null, null).length, 0)
})

test('filters combine with a chosen source and the reader’s read marks', () => {
  const read = new Set(['b', 'd', 'e', 'a'])
  assert.deepEqual(applyFilter(alerts, 'unread', null, read).map((a) => a.id), ['c'])
  assert.deepEqual(applyFilter(alerts, 'thesis', null, read).map((a) => a.id), ['c'])
  assert.deepEqual(applyFilter(alerts, 'all', sourceKey('panel', 'p1'), read).map((a) => a.id), ['a', 'b', 'd', 'e'])
  assert.deepEqual(applyFilter(alerts, 'thesis', sourceKey('panel', 'p1'), read), [])
})
