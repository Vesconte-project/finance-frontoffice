import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeOver, rangeOver, STATISTIC_CHANGE, trendOver } from '../lib/instruments/examples/derive'
import { EURO, FUND, HOLDINGS, INFLATION, OIL, ONE_LINE_GAP, PAIRS } from '../lib/instruments/examples/shell'
import { disagreements, type ExamplePage } from './instrument-agreement'

const PAGES: Record<string, ExamplePage> = {
  euro: EURO,
  oil: OIL,
  inflation: INFLATION,
  fund: { ...FUND, main: 'price', shares: [HOLDINGS] },
  oneLineGap: { ...INFLATION, ...ONE_LINE_GAP },
}

for (const [name, page] of Object.entries(PAGES)) {
  test(`${name}: band and chart agree`, () => {
    assert.deepEqual(disagreements(page), [])
  })
}

test('a number typed by hand is caught, wherever it stands', () => {
  const band = structuredClone(EURO) as ExamplePage
  band.identity.value!.value = 1.069
  assert.ok(disagreements(band).length >= 1)
  const year = EURO.ranges.map((range) => (range.key === '1Y' ? { ...range, changes: range.changes.map((change) => ({ ...change, value: -4.3 })) } : range))
  assert.match(disagreements({ ...EURO, ranges: year }).join(), /1Y writes/)
})

test('the euro against the dollar moves the same in the list of pairs', () => {
  assert.equal(PAIRS.find((row) => row.key === 'usd')!.value, EURO.ranges.find((range) => range.key === '1Y')!.changes[0].value)
})

test('the helpers measure a period from its first date, and say when there is nothing to measure', () => {
  const months = [['2025-10', 2], ['2025-11', 2.5], ['2025-12', 3], ['2026-02', 2.8], ['2026-11', 2.4]].map(([date, value]) => ({ date: String(date), value: Number(value) }))
  assert.deepEqual(changeOver(months, '1Y', STATISTIC_CHANGE), { value: -0.1, unit: 'points', tone: 'neutral', decimals: 1, period: 'in 1 year' })
  assert.equal(changeOver(months, '1M', STATISTIC_CHANGE), null)
  assert.deepEqual(rangeOver(months, '1Y', { kind: 'percent' }), { low: 2.4, high: 3, position: 0, unit: { kind: 'percent' } })
  const { mini } = trendOver(months, '1Y', STATISTIC_CHANGE)
  assert.equal(mini.length, 13)
  assert.deepEqual(mini.slice(0, 4), [2.5, 3, null, 2.8])
})
