import assert from 'node:assert/strict'
import test from 'node:test'
import { buildTechnicalSummary, gaugeVotes } from '../lib/technicalSignals'
import type { OhlcPoint } from '../lib/ohlc-data'

function bars(count: number): OhlcPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const close = 100 + Math.sin(index / 5) * 6 + index * 0.1
    const day = new Date(Date.UTC(2026, 0, 1) + index * 86_400_000).toISOString().slice(0, 10)
    return { date: day, open: close - 0.4, high: close + 1, low: close - 1, close, volume: 1_000 + index, price_basis: 'adjusted' }
  })
}

test('an indicator the bars cannot give does not vote: it is counted as not calculated, never neutral', () => {
  const short = buildTechnicalSummary(bars(86), '1D')
  const summary = short.gauges.summary
  const rows = [...short.oscillatorRows, ...short.movingAverageRows]
  assert.equal(rows.filter((row) => !row.calculated).length, summary.counts.notCalculated)
  // 100-, 150- and 200-day averages need more than 86 sessions.
  for (const name of ['EMA (200)', 'SMA (200)', 'EMA (150)', 'SMA (100)']) {
    assert.equal(short.movingAverageRows.find((row) => row.name === name)?.calculated, false)
  }
  const { voted, all } = gaugeVotes(summary)
  assert.equal(all, rows.length)
  assert.equal(voted, rows.filter((row) => row.calculated).length)
  assert.ok(voted < all)
  // A row without a value never votes, whatever action it carries.
  assert.ok(rows.every((row) => row.value !== null || !row.calculated))
})

test('a long history lets every indicator vote', () => {
  const long = buildTechnicalSummary(bars(900), '1D')
  assert.equal(long.gauges.summary.counts.notCalculated, 0)
  const { voted, all } = gaugeVotes(long.gauges.summary)
  assert.equal(voted, all)
})

test('a verdict from no votes sits at the middle', () => {
  const none = buildTechnicalSummary(bars(3), '1D')
  const { voted, all } = gaugeVotes(none.gauges.summary)
  assert.ok(voted < all)
  if (voted === 0) assert.equal(none.gauges.summary.position, 50)
})
