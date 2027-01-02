import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogueOf } from '../lib/companies/catalogue'
import { FIGURE_KEYS, MISSING_CODES, parseCompanyFigures, valueOf, type FigureKey } from '../lib/companies/contract'
import { FIGURE_WORDS, MISSING_WORD, figureSentence, figuresFrom, provenance, whyMissing } from '../lib/companies/figures'
import { readRepoFile } from './copy-scan'

/** The backend's own example of the answer: 12 invented companies and the eight figures. */
const EXAMPLE = readRepoFile('tests/fixtures/company-figures.json')
type Raw = {
  version: string
  figures: Record<string, unknown>[]
  companies: { symbol: string; values: Record<string, Record<string, unknown>> }[]
}
const raw = (): Raw => JSON.parse(EXAMPLE)
const parse = (payload: unknown) => {
  const parsed = parseCompanyFigures(payload)
  assert.ok(parsed)
  return parsed
}

test('the example is read whole: every figure, every company, every value and every reason', () => {
  const answer = parse(raw())
  assert.deepEqual(answer.figures.map((figure) => figure.key), [...FIGURE_KEYS])
  assert.equal(answer.companies.length, 12)
  assert.equal(answer.asOf, '2026-12-23')
  for (const [index, company] of answer.companies.entries()) {
    const source = raw().companies[index]!
    assert.equal(company.symbol, source.symbol)
    for (const key of FIGURE_KEYS) {
      assert.equal(valueOf(company, key), source.values[key]!.value)
      assert.equal(company.values[key]!.reason, source.values[key]!.reason)
    }
  }
  assert.deepEqual(answer.companies[2]!.otherSymbols, ['QA13'])
})

test('any one to eight figures: a figure that is not sent is not offered', () => {
  for (let count = 1; count <= 8; count += 1) {
    const payload = raw()
    payload.figures = payload.figures.slice(0, count)
    const answer = parse(payload)
    assert.equal(answer.figures.length, count)
    assert.deepEqual(Object.keys(answer.companies[0]!.values), FIGURE_KEYS.slice(0, count))
  }
  assert.equal(parseCompanyFigures({ ...raw(), figures: [] }), null)
})

test('a figure the page does not know, or whose unit or period is another, is left out', () => {
  const payload = raw()
  payload.figures.push({ ...payload.figures[0], key: 'liabilitiesToEquity' })
  payload.figures[2] = { ...payload.figures[2], unit: 'eur' }
  payload.figures[3] = { ...payload.figures[3], period: 'last-fiscal-year' }
  payload.figures[5] = { ...payload.figures[5], low: 0 }
  const answer = parse(payload)
  assert.deepEqual(answer.figures.map((figure) => figure.key), ['dividendYield', 'earningsGrowth', 'payoutRatio', 'priceToSales', 'revenueGrowth'])
})

test('a missing value stays missing: no key, no number or an unknown reason reads as not available now', () => {
  const payload = raw()
  const [company] = payload.companies
  delete company!.values.netMargin
  company!.values.marketCap = { ...company!.values.marketCap, value: 'a lot' }
  company!.values.priceToSales = { value: null, asOf: null, periodEnd: null, source: null, reason: 'not-a-reason-yet' }
  const read = parse(payload).companies[0]!
  for (const key of ['netMargin', 'marketCap', 'priceToSales'] as const) {
    assert.equal(read.values[key]!.reason, 'unavailable')
    assert.equal(valueOf(read, key), null)
  }
  assert.equal(valueOf(read, 'dividendYield'), 0.01875)
})

test('a number that comes with a reason not to use it is missing, with that reason', () => {
  const payload = raw()
  const [company] = payload.companies
  company!.values.netMargin = { value: 0.9, asOf: null, periodEnd: '2024-09-30', source: 'filings', reason: 'out-of-date' }
  company!.values.marketCap = { ...company!.values.marketCap, reason: 'not-a-reason-yet' }
  const read = parse(payload).companies[0]!
  assert.deepEqual(read.values.netMargin, { value: null, asOf: null, periodEnd: null, source: null, reason: 'out-of-date' })
  assert.deepEqual([valueOf(read, 'marketCap'), read.values.marketCap!.reason], [null, 'unavailable'])
})

test('an answer without companies, or that is no answer, is not read', () => {
  for (const payload of [null, 'figures', [], {}, { ...raw(), companies: [] }, { ...raw(), companies: undefined }, { ...raw(), asOf: null }]) {
    assert.equal(parseCompanyFigures(payload), null)
  }
})

test('every reason has its word in the row and its sentence in the open company', () => {
  const said = (key: FigureKey) => MISSING_CODES.map((code) => whyMissing(key, code))
  assert.deepEqual(Object.values(MISSING_WORD), [
    'Loss', 'Earlier loss', 'No sales', 'Reports half-yearly', 'Out of date', 'Currency unclear', 'Being checked', 'Not available now',
  ])
  assert.deepEqual(said('priceToEarnings'), [
    'P/E needs a profit',
    'Growth can’t be measured from an earlier loss',
    'P/E needs sales',
    'P/E needs four quarters. This company reports every six months',
    'P/E is out of date',
    'P/E: the currency is unclear',
    'P/E is being checked',
    'P/E is not available now',
  ])
  assert.equal(whyMissing('revenueGrowth', 'no-sales'), 'Revenue growth needs sales the year before')
  assert.equal(whyMissing('priceToSales', 'no-sales'), 'Price to sales needs sales')
})

test('a value says the time it speaks for and its source', () => {
  const [alder] = parse(raw()).companies
  const said = (key: FigureKey, period: Parameters<typeof provenance>[0]) => {
    const { when, who } = provenance(period, alder!.values[key]!)
    return `${when} · ${who}`
  }
  assert.equal(said('marketCap', 'latest'), 'Price of Dec 23, 2026 · Yahoo Finance')
  assert.equal(said('priceToEarnings', 'last-12-months'), 'Price of Dec 23, 2026 · Yahoo Finance')
  assert.equal(said('dividendYield', 'last-12-months'), '12 months to Dec 23, 2026 · Yahoo Finance')
  assert.equal(said('netMargin', 'last-four-quarters'), 'Four quarters to Sep 30, 2026 · Company filings')
  assert.equal(said('priceToSales', 'last-four-quarters'), 'Four quarters to Sep 30, 2026 · Company filings and Yahoo Finance')
  assert.equal(said('revenueGrowth', 'last-fiscal-year'), 'Fiscal year to Dec 31, 2025 · Company filings')
  const from = (source: unknown) => {
    const body = raw(); body.companies[0].values.marketCap.source = source
    return provenance('latest', parse(body).companies[0]!.values.marketCap!).who
  }
  assert.deepEqual([from('Another source'), from(['Another source', 'filings'])], ['Another source', 'Another source and Company filings'])
  assert.deepEqual([from(null), from([]), from(['filings', 7])], Array(3).fill('Source name not available now'))
  assert.deepEqual(provenance('latest', { value: null, asOf: '2026-12-11', periodEnd: null, source: null, reason: 'out-of-date' }), { when: null, day: null, who: null })
})

test('the sentence under the list names every source of its values, and none that gave no value', () => {
  const from = (source?: (value: Record<string, unknown>) => unknown) => {
    const body = raw()
    if (source) for (const { values } of body.companies) for (const value of Object.values(values)) if (value.value !== null) value.source = source(value)
    return figuresFrom(catalogueOf(parse(body)).sources)
  }
  assert.equal(from(), 'Figures from company filings and Yahoo Finance.')
  assert.equal(from(() => 'both'), 'Figures from company filings and Yahoo Finance.')
  assert.equal(from(() => 'filings'), 'Figures from company filings.')
  assert.equal(from(() => 'Another source'), 'Figures from Another source.')
  assert.equal(from(({ source }) => (source === 'yahoo' ? 'Another source' : source === 'both' ? ['Another source', 'filings'] : source)), 'Figures from Another source and company filings.')
  assert.equal(from(({ asOf, source }) => (asOf ? source : 'Another source')), 'Figures from Another source, company filings and Yahoo Finance.')
  // In the order of the words that are shown, not of their codes: company filings come before Data house.
  assert.equal(from(({ source }) => (source === 'yahoo' ? 'Data house' : source === 'both' ? ['Data house', 'filings'] : source)), 'Figures from company filings and Data house.')
  // A name can have a comma of its own.
  assert.equal(from(() => 'A bank, its prices'), 'Figures from A bank, its prices.')
  // A value whose source has no name is not said to be of the others.
  assert.equal(from(({ source }) => (source === 'yahoo' ? null : source)), 'Figures from company filings, Yahoo Finance and a source whose name is not available now.')
  assert.equal(from(() => null), 'Figures from a source whose name is not available now.')
  assert.equal(figuresFrom([]), null)
})

test('the words of a figure say how it is worked out, never which direction is better', () => {
  assert.equal(figureSentence('netMargin'), 'Net margin: profit ÷ sales, last four quarters')
  assert.equal(figureSentence('marketCap'), 'Market cap: share price × all shares, in US dollars')
  for (const words of Object.values(FIGURE_WORDS)) assert.doesNotMatch(Object.values(words).join(' '), /better|worse|good|bad|best|cheap|strong|healthy/i)
})
