import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeOhlcPayload } from '../.test-build/lib/ohlc-data.js'
import { normalizeAdjustedHistory, readyAdjustedOverlays } from '../.test-build/lib/price-basis.js'
import { tickerHistoryFixture, tickerOhlcFixture, tickerSummaryFixture, tickerTechnicalSeriesFixture, tickerPricePageFixture } from '../e2e/fixtures/ticker-page.mjs'
import { collectPricePages } from '../.test-build/lib/full-history.js'

for (const resource of ['history', 'ohlc']) {
  test(`${resource} browser stub preserves 1991 across all backward weekly pages`, async () => {
    const pages = []
    const rows = await collectPricePages(async end => {
      const page = tickerPricePageFixture('QA30', resource, 0, end || undefined)
      pages.push(page)
      return page
    })
    const daily = tickerHistoryFixture('QA30', 0)
    assert.equal(pages.length, Math.ceil(Math.ceil(daily.length / 5) / 600))
    assert.equal(pages.at(-1).nextEnd, null)
    assert.equal(rows.length, Math.ceil(daily.length / 5))
    assert.equal(rows[0].date.slice(0, 4), '1991')
    assert.equal(rows[0].date, pages.at(-1).rows[0].date)
    // A bar has the day of its first session, and says the last one: the newest is the latest quoted.
    assert.ok(rows.every(({ date, firstDay, lastDay }) => date === firstDay && firstDay <= lastDay))
    assert.equal(rows.at(-1).lastDay, daily.at(-1).date)
    const sessions = daily.map(({ date }) => date)
    for (let i = 1; i < rows.length; i++) assert.equal(sessions.indexOf(rows[i].firstDay), sessions.indexOf(rows[i - 1].lastDay) + 1, 'no session is left out or in two weeks')
  })
}

for (const ticker of ['QAS', 'QAM', 'QAL']) {
  test(`${ticker} browser fixture satisfies the strict adjusted chart contract`, () => {
    const bars = tickerOhlcFixture(ticker, 3650)
    const result = normalizeOhlcPayload(bars, { coverageExpectsPrices: true })
    assert.equal(result.status, 'loaded')
    assert.equal(result.rows.length, bars.length)
    assert.ok(normalizeAdjustedHistory(tickerHistoryFixture(ticker, 3650)).length > 2500)
    assert.equal(tickerSummaryFixture(ticker).quote.price_basis, 'raw')
    assert.deepEqual(readyAdjustedOverlays(tickerTechnicalSeriesFixture(ticker), bars), [])
    assert.equal(readyAdjustedOverlays(tickerTechnicalSeriesFixture(ticker, { ready: true }), bars).length, 5)
  })
}

test('raw or unlabelled fixture bars are still refused by the production parser', () => {
  const bars = tickerOhlcFixture('QAS', 30)
  assert.throws(() => normalizeOhlcPayload(bars.map(bar => ({ ...bar, price_basis: 'raw' })), { coverageExpectsPrices: true }))
  assert.throws(() => normalizeOhlcPayload(bars.map(bar => { const row = { ...bar }; delete row.price_basis; return row }), { coverageExpectsPrices: true }))
})
