import assert from 'node:assert/strict'
import test from 'node:test'
import { breakdownNote, breakdownOf } from '../lib/instruments/extra-yield'
import { readMarketStudy } from '../lib/instruments/market-reader'
const { instrumentMarketsFixture } = require('../../e2e/fixtures/instrument-markets.mjs') as { instrumentMarketsFixture: (path: string, search?: URLSearchParams) => { body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- a plain module of the stub

/* The extra yield of company bonds in two parts, on a backend's answers: only months that both lines have, and never a line over months left out unsaid. */

type Point = { date: string; value: number }
type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const BONDS = 'credit:qa-bonds'
const sent = (id = BONDS): Json => structuredClone(instrumentMarketsFixture(`/v1/instruments/${id}/study`)!.body)
const partsOf = (change: (answer: Json) => void = () => {}, id = BONDS) => { const answer = sent(id); change(answer); return breakdownOf(readMarketStudy(answer, id, { kind: 'credit', money: 'USD' })!) }
/** The answer without some months of one line, or of both; `said`: with the hole the backend names for them. */
const without = (dates: string[], lines: ('spread' | 'premium')[], said: boolean) => (answer: Json) => {
  for (const line of lines) {
    const own = line === 'spread' ? answer.series[0] : answer.measures[0], all: Point[] = own.points
    own.points = all.filter(({ date }) => !dates.includes(date))
    if (said) own.holes = [{ from: own.points.findLast(({ date }: Point) => date < dates[0]).date, to: own.points.find(({ date }: Point) => date > dates.at(-1)!).date }]
  }
}
const GONE = ['1990-03-01', '1990-04-01']

test('each month is the part expected defaults explain and the part they do not, and the two add up to the extra yield', () => {
  const { series: [explained, rest], gaps, month } = partsOf()!, { series: [{ points: spread }], measures: [{ points: premium }] } = sent()
  assert.deepEqual([explained.label, rest.label, month, gaps], ['Explained by defaults', 'Not explained by defaults', '2026-11', []])
  assert.equal(explained.points.length, 647)
  spread.forEach(({ date, value }: Point, at: number) => {
    assert.deepEqual([explained.points[at].date, rest.points[at].date], [date.slice(0, 7), date.slice(0, 7)])
    assert.equal(rest.points[at].value, premium[at].value)
    assert.ok(Math.abs(explained.points[at].value + rest.points[at].value - value) < 1e-6, date)
  })
  assert.ok(rest.points.some(({ value }) => value < 0), 'a part under zero stays under zero')
})

test('a month that one line has not is in neither part, and the stretch without it is said', () => {
  for (const lines of [['spread'], ['premium'], ['spread', 'premium']] as const) {
    const { series, gaps } = partsOf(without(GONE, [...lines], true))!
    for (const { points } of series) { assert.equal(points.length, 645); assert.ok(!points.some(({ date }) => ['1990-03', '1990-04'].includes(date))) }
    assert.deepEqual(gaps, [{ from: '1990-03', to: '1990-04', reason: 'Not published' }], lines.join())
  }
})

test('one that begins later or ends earlier leaves the months that both have, and its ranges start no sooner', () => {
  const { series: [{ points }], ranges, month } = partsOf((answer) => { answer.measures[0].points = answer.measures[0].points.filter(({ date }: Point) => date >= '2019-02-01' && date < '2026-10-01') })!
  assert.deepEqual([points[0].date, points.at(-1)!.date, month], ['2019-02', '2026-09', '2026-09'])
  assert.deepEqual(ranges.map(({ key, from }) => [key, from]), [['6M', '2026-05'], ['1Y', '2025-11'], ['5Y', '2021-11'], ['All', '2019-02']])
  assert.ok(partsOf()!.ranges.every(({ changes }) => changes.length === 0), 'a change of the whole is of neither part')
})

test('a line with months left out and no word of it has no picture', () => {
  for (const lines of [['spread'], ['premium'], ['spread', 'premium']] as const) assert.equal(partsOf(without(GONE, [...lines], false)), null, lines.join())
  assert.equal(partsOf(undefined, 'credit:qa-bonds-thinned'), null)
})

test('without the part that defaults do not explain, without a figure or with one month of both there is no picture', () => {
  assert.equal(partsOf((answer) => { answer.measures = [] }), null)
  assert.equal(partsOf((answer) => { answer.measures[0].points = answer.measures[0].points.slice(-1) }), null)
  assert.equal(partsOf((answer) => { Object.assign(answer, { value: null, change: null, unit: null, series: [], ranges: [], measures: [], missing: 'no_source' }); delete answer.levels }), null)
})

test('the note names whose split it is and in whose words, and an early estimate only of the month it is of', () => {
  assert.match(breakdownNote({ month: '2026-11' }), /Federal Reserve staff .*“excess bond premium”/)
  assert.doesNotMatch(breakdownNote({ month: '2026-11' }), /fear|appetite|sentiment|early/i)
  assert.match(breakdownNote({ month: '2026-11', early: '2026-11' }), /The extra yield in Nov 2026 is an early estimate\.$/)
  assert.doesNotMatch(breakdownNote({ month: '2026-10', early: '2026-11' }), /early/)
})
