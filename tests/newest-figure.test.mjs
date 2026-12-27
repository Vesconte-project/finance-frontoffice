import assert from 'node:assert/strict'
import test from 'node:test'
import { pages } from './listing-pages.mjs'

/*
 * The newest row of a figure decides what a page shows. Without a value there, the page says why, and
 * neither an older row nor another field takes its place. A dividend of exactly zero is a value, in words.
 */

/** Values of past weeks, the newest `from` days ago, as [days ago, value]. */
const past = (from, value = 20) => Array.from({ length: 12 }, (_, week) => [from + week * 7, value + week])
/** The text of some tabs, without the name that a missing mark says to a screen reader. */
const read = async (names, over) => (await pages(names, over)).map((page) => page.replace(/\|[^|]+: (?=\|Not available now)/g, ''))
const valuation = async (multiples, over) => (await read(['valuation/'], { ticker: 'QAV', listing: 'USD', market: 'USD', accounts: 'USD', price: 100, dividend: [1, 'USD'], multiples, ...over }))[0]
/** The row of one multiple in the list of the four. */
const rowOf = (page, label) => page.slice(page.indexOf(`|${label}|`, page.indexOf('|All four|'))).split('|').slice(1, 5)

test('a multiple without a value on its newest day says why, and keeps its past chart', async () => {
  const page = await valuation({ trailing_pe: [[1, null, 'not_in_reply'], ...past(8)], price_to_sales: past(1, 5) })
  assert.match(page, /\|P\/E today\|Not available now\|Our source gives no figure now\|/)
  assert.deepEqual(rowOf(page, 'P/E'), ['P/E', 'Price to earnings', 'Not available now', 'Our source gives no figure now'])
  // The last value is under the chart, with its own day, and is nowhere else.
  assert.equal(page.match(/\|Last value \|20× · [A-Z][a-z]{2} \d+, \d{4}\|/g)?.length, 1)
  assert.doesNotMatch(page, /\|20×\|/)
  assert.deepEqual(rowOf(page, 'P/S').slice(0, 3), ['P/S', 'Price to sales', '5×'])
})

test('a last value more than thirty days old is not one of today', async () => {
  const page = await valuation({ trailing_pe: past(31), price_to_sales: past(30, 5) })
  assert.match(page, /\|P\/E today\|Not available now\|No figure from our source for a month\|/)
  assert.deepEqual(rowOf(page, 'P/E').slice(2), ['Not available now', 'No figure from our source for a month'])
  assert.match(page, /\|Last value \|20× · [A-Z]/)
  assert.deepEqual(rowOf(page, 'P/S')[2], '5×')
})

test('a multiple without a value and without a past chart says so, and only one never observed is being built', async () => {
  const none = await valuation({ trailing_pe: [[1, null, 'missing_input']] })
  assert.match(none, /\|P\/E today\|Not available now\|A figure it needs is missing\|/)
  assert.match(none, /We have no P\/E from earlier days\./)
  assert.deepEqual(rowOf(none, 'P/S')[2], 'Being built')
  assert.match(await valuation({ trailing_pe: [[1, null], [8, 20]] }), /The only earlier P\/E we have is 20×, from [A-Z]/)
})

test('a paused listing keeps the multiples of its last session, however long the pause', async () => {
  const pausedSince = (daysAgo) => (summary) => ({ ...summary, suspended_at: `${new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10)}T12:00:00Z` })
  const paused = await valuation({ trailing_pe: past(91) }, { state: 'suspended', more: pausedSince(90) })
  assert.match(paused, /\|20×\|P\/E at the last session · /)
  assert.doesNotMatch(paused, /Not available now/)
  const silent = await valuation({ trailing_pe: past(130) }, { state: 'suspended', more: pausedSince(90) })
  assert.match(silent, /\|P\/E at the last session\|Not available now\|No figure from our source for a month\|/)
  assert.doesNotMatch(silent, /today/)
})

/** The Fundamentals and Business tabs of a fund whose reported rows are `rows`, with another field for each in its profile. */
const fund = (rows, profile = {}) => read(['fundamentals/', 'business/'], {
  ticker: 'QAF', listing: 'USD', market: 'USD', accounts: 'USD', price: 100, dividend: [1, 'USD'], assetType: 'etf',
  more: (summary) => ({
    ...summary,
    latestFundamentals: rows.map(([metric, metricLabel, valueNumber, emptyReason = null]) => ({
      ticker: 'QAF', metric, metricLabel, valueNumber, valueDisplay: valueNumber === null ? null : String(valueNumber), unit: null, currency: 'USD', periodEnd: '2026-12-01', asOf: '2026-12-01', emptyReason,
    })),
    profile: { ...summary.profile, profile: [], ...profile },
  }),
})

test('a fund figure without a value on its newest row says why, and no other field takes its place', async () => {
  const [page] = await fund(
    [['dividend_yield', 'Dividend Yield', null, 'replies_disagree'], ['payout_ratio', 'Payout Ratio', null, 'not_in_reply'], ['dividend_rate', 'Dividend Rate', null]],
    { dividendYield: 1.5, dividendRate: 2, payoutRatio: 40, distributions: [{ label: 'Dividend Yield', value: 1.5 }] },
  )
  assert.match(page, /\|Dividend Yield\|Not available now\|Our sources do not agree on this figure\|/)
  assert.match(page, /\|Payout Ratio\|Not available now\|Our source gives no figure now\|/)
  assert.doesNotMatch(page, /1\.50?%|\$2\.00|40\.00%/)
})

test('a fund dividend of exactly zero is words on every tab, and a very small one is a number', async () => {
  const both = [['dividend_yield', 'Dividend Yield', 0], ['dividend_rate', 'Dividend Rate', 0]]
  const sent = (value) => ({ dividendYield: value, dividendRate: value, distributions: [{ label: 'Dividend Rate', value }, { label: 'Dividend Yield', value }, { label: 'Payout Ratio', value }] })
  for (const page of await fund(both, sent(0))) {
    assert.match(page, /\|Dividend Yield\|No dividend in the last year\|/)
    assert.match(page, /\|Dividend Rate\|No dividend in the last year\|/)
    assert.match(page, /\|Payout Ratio\|0\.00%\|/)
  }
  const small = await fund([['dividend_yield', 'Dividend Yield', 0.00004], ['dividend_rate', 'Dividend Rate', 0.004]], sent(0.004))
  assert.match(small[0], /\|Dividend Yield\|<0\.01%\|Dividend Rate\|<0\.01\|/)
  assert.match(small[1], /\|Dividend Rate\|<\$0\.01\|Dividend Yield\|<0\.01%\|Payout Ratio\|0\.00%\|/)
  // Without rows, the profile alone says the same.
  const [bare] = await fund([], { dividendYield: 0, dividendRate: 0 })
  assert.match(bare, /\|Dividend yield\|No dividend in the last year\|/)
  assert.match(bare, /\|Dividend rate\|No dividend in the last year\|/)
})

test('a zero in the trailing figures of the source is a number, and says nothing against the dividend beside it', async () => {
  const trailing = [['trailing_annual_dividend_yield', 'Trailing Annual Dividend Yield', 0], ['trailing_annual_dividend_rate', 'Trailing Annual Dividend Rate', 0]]
  const [page] = await fund([['dividend_yield', 'Dividend Yield', 0.0132], ['dividend_rate', 'Dividend Rate', 5.2], ...trailing])
  assert.match(page, /\|Dividend Yield\|1\.32%\|Dividend Rate\|5\.2\|/)
  assert.match(page, /\|Trailing Annual Dividend Yield\|0%\|Trailing Annual Dividend Rate\|0\|/)
  assert.doesNotMatch(page, /No dividend/)
})
