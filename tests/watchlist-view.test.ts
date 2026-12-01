import assert from 'node:assert/strict'
import test from 'node:test'
import { axisScore, ordinal, placeText, rankOf, sortCompanies, summarizeDimension, type ViewCompany } from '../components/dashboard/watchlist-view'

type Scores = Partial<Record<'value' | 'potential' | 'health' | 'income' | 'momentum', number | null>>

function company(ticker: string, scores: Scores, state: ViewCompany['state'] = 'scored'): ViewCompany {
  const keys = ['value', 'potential', 'health', 'income', 'momentum'] as const
  return {
    ticker,
    name: null,
    state,
    scorecard: state === 'scored' || state === 'building'
      ? { asOf: '2026-11-27', axes: keys.map((key) => ({ key, score: scores[key] ?? null, available: typeof scores[key] === 'number' })) }
      : null,
  }
}

const list = [
  company('QAS', { value: 38, potential: 81, income: null }),
  company('QAM', { value: 64, potential: 57, income: 46 }),
  company('QAL', { value: 72, potential: 49, income: 77 }),
  company('QANEW', {}, 'building'),
  company('QAK', { value: 83, potential: 34, income: 62 }),
  company('QAFAIL', {}, 'unavailable'),
]

test('a missing or unscored dimension is null, never 0', () => {
  assert.equal(axisScore(list[0], 'income'), null)
  assert.equal(axisScore(list[3], 'value'), null)
  assert.equal(axisScore(list[0], 'value'), 38)
})

test('sorting puts the highest score first and companies without one last, in list order', () => {
  assert.deepEqual(sortCompanies(list, 'value').map((item) => item.ticker), ['QAK', 'QAL', 'QAM', 'QAS', 'QANEW', 'QAFAIL'])
  assert.deepEqual(sortCompanies(list, 'income').map((item) => item.ticker), ['QAL', 'QAK', 'QAM', 'QAS', 'QANEW', 'QAFAIL'])
  assert.deepEqual(sortCompanies(list, 'list').map((item) => item.ticker), list.map((item) => item.ticker))
})

test('a dimension summary counts the whole list and names its lowest and highest', () => {
  const value = summarizeDimension(list, 'value')
  assert.equal(value.total, 6)
  assert.equal(value.points.length, 4)
  assert.deepEqual(value.high, { ticker: 'QAK', score: 83 })
  assert.deepEqual(value.low, { ticker: 'QAS', score: 38 })
  assert.equal(value.median, 68)
  const income = summarizeDimension(list, 'income')
  assert.equal(income.points.length, 3)
  assert.equal(income.median, 62)
  const health = summarizeDimension(list, 'health')
  assert.equal(health.points.length, 0)
  assert.equal(health.low, null)
  assert.equal(health.median, null)
})

test('equal scores share a place and a company without a score has none', () => {
  const tied = [company('A', { value: 70 }), company('B', { value: 70 }), company('C', { value: 50 })]
  const summary = summarizeDimension(tied, 'value')
  assert.equal(rankOf(summary, 'A'), 1)
  assert.equal(rankOf(summary, 'B'), 1)
  assert.equal(rankOf(summary, 'C'), 3)
  assert.equal(rankOf(summarizeDimension(list, 'income'), 'QAS'), null)
  assert.deepEqual(summarizeDimension(tied, 'value').high, { ticker: 'A', score: 70 })
})

test('ordinals', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '112th'])
})

test('a place reads against the companies scored on that dimension', () => {
  const income = summarizeDimension(list, 'income')
  assert.equal(placeText(income, 'QAL'), '1st of 3')
  assert.equal(placeText(income, 'QAM'), '3rd of 3')
  // No score on the dimension: no place, never last.
  assert.equal(placeText(income, 'QAS'), null)
  assert.equal(placeText(income, 'QANEW'), null)
})
