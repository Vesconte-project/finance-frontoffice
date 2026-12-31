import assert from 'node:assert/strict'
import test from 'node:test'
import { breakdownNote, breakdownOf, lacksPremium, PREMIUM, withPremium } from '../lib/instruments/extra-yield'
import { formatInstrumentValue } from '../lib/instruments/format'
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
    // As a reader sees them: each with two decimals, and the two add up to the whole with two.
    assert.equal(rest.points[at].value.toFixed(2), (Number(premium[at].value.toFixed(2)) + 0).toFixed(2))
    assert.equal((explained.points[at].value + rest.points[at].value).toFixed(2), value.toFixed(2), date)
  })
  assert.ok(rest.points.some(({ value }) => value < 0), 'a part under zero stays under zero')
})

test('the parts of a month add up to the extra yield over the chart, as they are shown', () => {
  const { series: [explained, rest], unit } = partsOf((answer) => { const last = answer.series[0].points.at(-1); last.value = 1.084729713; answer.value.value = 1.084729713; answer.measures[0].points.at(-1).value = -0.0722947245 })!
  const written = [explained, rest].map(({ points }) => formatInstrumentValue(points.at(-1)!.value, unit))
  assert.deepEqual([...written, formatInstrumentValue(1.084729713, unit)], ['1.15 pts', '−0.07 pts', '1.08 pts'])
})

test('a premium without the newest month is drawn from a line of its own, up to the last month of both', () => {
  const id = 'credit:qa-bonds-behind', read = (line?: string) => readMarketStudy(structuredClone(instrumentMarketsFixture(`/v1/instruments/${id}/study`, new URLSearchParams(line ? { line } : {}))!.body), id, { kind: 'credit', money: 'USD' })!
  const study = read(), whole = withPremium(study, read(PREMIUM))
  assert.deepEqual([lacksPremium(study), breakdownOf(study), lacksPremium(whole)], [true, null, false])
  const { month, gaps, series: [{ points }] } = breakdownOf(whole)!
  assert.deepEqual([month, points.length, gaps], ['2026-10', 646, []])
  // One that is a reading of the answer is asked for no more.
  assert.equal(lacksPremium(readMarketStudy(sent(), BONDS, { kind: 'credit', money: 'USD' })!), false)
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
  assert.doesNotMatch(breakdownNote({ month: '2026-11' }), /\balone\b|\bonly\b/, 'the model can weigh more than defaults')
  assert.doesNotMatch(breakdownNote({ month: '2026-11' }), /fear|appetite|sentiment|early/i)
  assert.match(breakdownNote({ month: '2026-11', early: '2026-11' }), /The extra yield in Nov 2026 is an early estimate\.$/)
  assert.doesNotMatch(breakdownNote({ month: '2026-10', early: '2026-11' }), /early/)
})
