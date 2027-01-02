import assert from 'node:assert/strict'
import test from 'node:test'
import { fundParts, pages } from './listing-pages.mjs'

/*
 * The newest row of a figure decides what a page shows. Without a value there, the page says why, and
 * neither an older row nor another field takes its place. A dividend of exactly zero is a value, in words.
 */

/** Values of past weeks, the newest `from` days ago, as [days ago, value]. */
const past = (from, value = 20) => Array.from({ length: 12 }, (_, week) => [from + week * 7, value + week])
/** The text of some tabs, without the name that a missing mark says to a screen reader. */
const unnamed = (page) => page.replace(/\|[^|]+: (?=\|Not available now)/g, '')
const read = async (names, over) => (await pages(names, over)).map(unnamed)
const valuation = async (multiples, over) => (await read(['valuation'], { ticker: 'QAV', listing: 'USD', market: 'USD', accounts: 'USD', price: 100, dividend: [1, 'USD'], multiples, ...over }))[0]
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

/** The same, of each part. */
const plain = (parts) => Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, unnamed(part)]))

/** The unit that finance-feature-store gives each figure of its source. A figure that is not here has none: nobody has checked it. */
const UNITS = {
  dividend_yield: 'fraction', payout_ratio: 'fraction', dividend_rate: 'amount', trailing_annual_dividend_rate: 'amount',
  total_assets: 'amount', beta_3y: 'multiple',
}
/**
 * What the page of a fund says whose reported rows are `rows`, with another field for each in its profile.
 * Without `units`, no row says its unit: an answer from before they did.
 */
const fund = async (rows, profile = {}, units = true) => plain(await fundParts({
  ticker: 'QAF', listing: 'USD', market: 'USD', accounts: 'USD', price: 100, dividend: [1, 'USD'], assetType: 'etf',
  more: (summary) => ({
    ...summary,
    latestFundamentals: rows.map(([metric, metricLabel, valueNumber, emptyReason = null]) => ({
      ticker: 'QAF', metric, metricLabel, valueNumber, valueDisplay: valueNumber === null ? null : String(valueNumber), unit: (units && UNITS[metric]) || null, currency: 'USD', periodEnd: '2026-12-01', asOf: '2026-12-01', emptyReason,
    })),
    profile: { ...summary.profile, totalAssets: null, dividendRate: null, profile: [], distributions: [], ...profile },
  }),
}))

test('a fund figure without a value on its newest row says why, and no other field takes its place', async () => {
  const { pays: page } = await fund(
    [['dividend_yield', 'Dividend Yield', null, 'replies_disagree'], ['payout_ratio', 'Payout Ratio', null, 'not_in_reply'], ['dividend_rate', 'Dividend Rate', null]],
    { dividendYield: 1.5, dividendRate: 2, payoutRatio: 40, distributions: [{ key: 'dividend_yield', label: 'Dividend Yield', value: 0.015, unit: 'fraction' }] },
  )
  assert.match(page, /\|Dividend Yield\|Not available now\|Our sources do not agree on this figure\|/)
  assert.match(page, /\|Payout Ratio\|Not available now\|Our source gives no figure now\|/)
  assert.doesNotMatch(page, /1\.50?%|\$2\.00|40\.00%/)
})

test('a fund dividend of exactly zero is words, and a very small one is a number', async () => {
  const both = [['dividend_yield', 'Dividend Yield', 0], ['dividend_rate', 'Dividend Rate', 0]]
  const sent = (value) => ({ dividendYield: value * 100, dividendRate: value, payoutRatio: value * 100, distributions: [
    { key: 'dividend_rate', label: 'Dividend Rate', value, unit: 'amount' }, { key: 'dividend_yield', label: 'Dividend Yield', value, unit: 'fraction' },
    { key: 'payout_ratio', label: 'Payout Ratio', value: value * 100, unit: 'percent' },
  ] })
  assert.match((await fund(both, sent(0))).pays, /\|Dividend Yield\|No dividend in the last year\|Dividend Rate\|No dividend in the last year\|Payout Ratio\|0\.00%\|/)
  const small = await fund([['dividend_yield', 'Dividend Yield', 0.00004], ['dividend_rate', 'Dividend Rate', 0.004]], sent(0.00004))
  assert.match(small.pays, /\|Dividend Yield\|<0\.01%\|Dividend Rate\|<\$0\.01\|Payout Ratio\|0\.00%\|/)
  // Without rows, the profile alone says the same.
  const { pays: bare } = await fund([], { dividendYield: 0, dividendRate: 0 })
  assert.match(bare, /\|Dividend Yield\|No dividend in the last year\|/)
  assert.match(bare, /\|Dividend Rate\|No dividend in the last year\|/)
})

test('a zero in the trailing rate of the source is a number, and says nothing against the dividend beside it', async () => {
  const trailing = [['trailing_annual_dividend_yield', 'Trailing Annual Dividend Yield', 0], ['trailing_annual_dividend_rate', 'Trailing Annual Dividend Rate', 0]]
  const { pays: page } = await fund([['dividend_yield', 'Dividend Yield', 0.0132], ['dividend_rate', 'Dividend Rate', 5.2], ...trailing])
  assert.match(page, /\|Dividend Yield\|1\.32%\|Dividend Rate\|\$5\.20\|/)
  assert.match(page, /\|Trailing Annual Dividend Rate\|\$0\.00\|/)
  assert.doesNotMatch(page, /No dividend|Trailing Annual Dividend Yield/)
})

/**
 * A fund in the shape that finance-feature-store sends. The yield, the payout and the returns are fractions here.
 * Without `units` it is an answer from before the rows said their unit, with a return or a yield of more than 200% as it was stored then.
 */
function sentFund({ dividendYield, payout, year, day }, units = true) {
  const unit = (word) => (units ? word : null), stored = (fraction) => (units || Math.abs(fraction) <= 2 ? fraction * 100 : fraction)
  const row = (key, label, value, word) => ({ key, label, value, unit: unit(word) })
  return fund([
    ['dividend_yield', 'Dividend Yield', dividendYield],
    ['payout_ratio', 'Payout Ratio', payout], ['dividend_rate', 'Dividend Rate', 1.04], ['total_assets', 'Total Assets', 5e11], ['beta_3y', 'Beta 3Y', 1.0234],
    // Nobody knows the unit of these two.
    ['trailing_annual_dividend_yield', 'Trailing Annual Dividend Yield', dividendYield], ['ytd_return', 'Ytd Return', 0.07],
  ], {
    dividendRate: 1.04, dividendYield: stored(dividendYield), payoutRatio: payout * 100, totalAssets: 5e11, sharesOutstanding: 1.5e9, beta: 1.0234, trailingPe: 27.456,
    returns: { return1d: stored(day), return1y: stored(year) }, price: { dayHigh: 510.5, distanceFrom52wHighPct: -0.8, distanceFrom52wLowPct: 251.25 },
    snapshot: [row('total_assets', 'Total Assets', 5e11, 'amount'), row('day_high', 'Day High', 510.5, 'price')],
    profile: [
      row('sector', 'Sector', 'Technology', null), row('trailing_pe', 'Trailing P/E', 27.456, 'multiple'), row('total_assets', 'Total Assets', 5e11, 'amount'),
      row('shares_outstanding', 'Shares Outstanding', 1.5e9, 'shares'), row('beta', 'Beta', 1.0234, 'multiple'),
    ],
    distributions: [
      row('dividend_rate', 'Dividend Rate', 1.04, 'amount'), row('dividend_yield', 'Dividend Yield', dividendYield, 'fraction'),
      row('payout_ratio', 'Payout Ratio', payout * 100, 'percent'),
    ],
    risk: [
      row('return_1d', 'Return 1D', stored(day), 'percent'), row('return_1y', 'Return 1Y', stored(year), 'percent'),
      row('distance_from_52w_high', 'Distance From 52W High', -0.8, 'percent'), row('distance_from_52w_low', 'Distance From 52W Low', 251.25, 'percent'),
    ],
  }, units)
}

/** What a page says beside a label. */
const beside = (page, label) => page.split('|').flatMap((part, index, parts) => (part === label ? [parts[index + 1]] : []))

for (const [dividendYield, payout, written, paid] of [[0.0132, 0.4, '1.32%', '40.00%'], [0.004, 0.012, '0.40%', '1.20%'], [0.12, 2.5, '12.00%', '250.00%'], [0.05, 1.5, '5.00%', '150.00%']]) {
  test(`a fund writes a yield of ${written} and a payout of ${paid}, before and after its rows say their unit`, async () => {
    for (const units of [true, false]) {
      const { facts, pays, risk } = await sentFund({ dividendYield, payout, year: 0.1, day: 0.01 }, units)
      assert.deepEqual([beside(pays, 'Dividend Yield'), beside(pays, 'Payout Ratio'), beside(pays, 'Dividend Rate')], [[written], [paid], ['$1.04']], `units: ${units}`)
      // One beta, by the name of its row, or by the field when no row says its unit.
      assert.deepEqual([beside(risk, 'Beta 3Y'), beside(risk, 'Beta')], units ? [['1.02'], []] : [[], ['1.02']])
      assert.doesNotMatch(facts + pays + risk, /Trailing Annual Dividend Yield|Ytd/)
      // Its size is said once, though its profile and its rows both give it.
      assert.deepEqual(['Sector', 'Trailing P/E', 'Total Assets', 'Shares Outstanding', 'Beta'].map((label) => beside(facts, label)), [['Technology'], ['27.46'], ['$500.00B'], ['1.50B'], ['1.02']])
      assert.deepEqual(['Distance From 52W High', 'Distance From 52W Low'].map((label) => beside(risk, label)), [['-0.80%'], ['251.25%']])
    }
  })
}

test('a rise of 250% in a year and a fall of 1.5% in a day are both right, and without a unit neither is written', async () => {
  const moves = { dividendYield: 0.0132, payout: 0.4, year: 2.5, day: -0.015 }
  const { risk } = await sentFund(moves)
  assert.deepEqual([beside(risk, 'Return 1Y'), beside(risk, 'Return 1D')], [['250.00%'], ['-1.50%']])
  for (const page of Object.values(await sentFund(moves, false))) assert.doesNotMatch(page, /Return 1|2\.50|-1\.5|Trailing Annual|Ytd/)
})

test('a yield above 200% is right when its row says its unit, and in an answer from before it is the one known limit', async () => {
  const yields = async (units) => beside((await sentFund({ dividendYield: 2.5, payout: 0.4, year: 0.1, day: 0.01 }, units)).pays, 'Dividend Yield')
  assert.deepEqual(await yields(true), ['250.00%'])
  // Stored as 2.5, and nothing in the answer says so (`NAMED_FIGURES` in lib/finance.ts).
  assert.deepEqual(await yields(false), ['2.50%'])
})

test('a number whose unit is not known is no figure, a text that is no day neither', async () => {
  const { pays: page } = await fund([['ytd_return', 'Yield To Date', 0.07], ['dividend_yield', 'Dividend Yield', 0.0132]])
  assert.doesNotMatch(page, /Yield To Date|0\.07|7\.00/)
  const words = async (valueDisplay) => plain(await fundParts({
    ticker: 'QAF', listing: 'USD', market: 'USD', accounts: 'USD', price: 100, dividend: [1, 'USD'],
    more: (summary) => ({ ...summary, latestFundamentals: [['ex_dividend_date', 'Ex Dividend Date'], ['payout_ratio_provenance', 'Payout Ratio Provenance']].map(([metric, metricLabel]) => ({
      ticker: 'QAF', metric, metricLabel, valueNumber: null, valueDisplay, unit: null, currency: null, periodEnd: null, asOf: null, emptyReason: null,
    })) }),
  })).pays
  assert.deepEqual(beside(await words('2026-06-11'), 'Ex Dividend Date'), ['Jun 11, 2026'])
  assert.doesNotMatch(await words('{"validation_status": "rejected"}'), /validation|Provenance|Ex Dividend/)
})
