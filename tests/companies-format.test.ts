import assert from 'node:assert/strict'
import test from 'node:test'
import { writeFigure, writeOwn, writeShare, writeTick } from '../lib/companies/format'
import { formatMoney } from '../lib/currency'
import { dividendText, isYearsDividend } from '../lib/dividend'

test('a figure is written with the decimals its size needs', () => {
  const margin = (value: number) => writeFigure('netMargin', value)
  assert.deepEqual([0, 0.0003, 0.00004, -0.00004, 0.254, 0.99949, 1.32, -1.04, -12.35].map(margin), [
    '0%', '0.03%', '<0.01%', '>−0.01%', '25.4%', '99.9%', '132%', '−104%', '−1,235%',
  ])
  assert.deepEqual([0, 0.004, 0.0004, 0.4, 1.42].map((value) => writeFigure('payoutRatio', value)), ['0%', '0.4%', '0.04%', '40%', '142%'])
  assert.deepEqual([21.3333, 132.4, 1043.2].map((value) => writeFigure('priceToEarnings', value)), ['21.3', '132', '1,043'])
})

test('a half goes up as the number is written, not as the computer holds it', () => {
  assert.deepEqual([0.95, 1.05, 2.45, 8.15, 99.95, 100.5].map((value) => writeFigure('priceToSales', value)), ['1.0', '1.1', '2.5', '8.2', '100', '101'])
  assert.deepEqual([0.0285, -0.0285, 0.0115, 0.9995].map((value) => writeFigure('netMargin', value)), ['2.9%', '−2.9%', '1.2%', '100%'])
  assert.deepEqual([2.55e9, 1.15e12, 812.5e6].map((value) => writeFigure('marketCap', value)), ['$2.6B', '$1.2T', '$813M'])
  assert.deepEqual([0.285, 0.005].map((value) => writeFigure('payoutRatio', value)), ['29%', '1%'])
})

test('a company’s own dividend yield of exactly zero is words, and no other zero is', () => {
  assert.deepEqual([0, 0.00004, 0.004, 0.032].map((value) => writeOwn('dividendYield', value)), ['No dividend in the last year', '<0.01%', '0.4%', '3.2%'])
  assert.deepEqual([writeOwn('payoutRatio', 0), writeOwn('netMargin', 0), writeOwn('revenueGrowth', 0.05)], ['0%', '0%', '+5.0%'])
  // The middle of a crowd and a scale count companies that pay nothing: they stay numbers.
  assert.deepEqual([writeFigure('dividendYield', 0), writeTick('dividendYield', 0)], ['0%', '0%'])
})

test('a dividend that would be printed as zero is less than the smallest step of its place', () => {
  const places: [write: (value: number) => string | null, small: number, written: string][] = [
    [(value) => `${value.toFixed(2)}%`, 0.004, '<0.01%'],
    [(value) => `${(value * 100).toFixed(1)}%`, 0.0004, '<0.1%'],
    [(value) => formatMoney(value, 'USD'), 0.004, '<$0.01'],
    [(value) => formatMoney(value, 'GBp'), 0.004, '<£0.0001'],
    [(value) => formatMoney(value, 'JPY'), 0.4, '<¥1'],
  ]
  for (const [write, small, written] of places) {
    assert.equal(dividendText(small, write), written)
    assert.equal(dividendText(0, write), 'No dividend in the last year')
    assert.equal(dividendText(1.32, write), write(1.32))
  }
  // An amount that its place cannot write stays missing.
  assert.equal(dividendText(0.004, () => null), null)
})

test('only the rows of the last year’s dividend are judged, by key or label', () => {
  for (const name of ['dividend_rate', 'dividend_yield', 'Dividend Rate', 'Dividend yield']) assert.ok(isYearsDividend(name), name)
  for (const name of ['trailing_annual_dividend_rate', 'Trailing Annual Dividend Yield', 'Payout Ratio', 'Yield']) assert.ok(!isYearsDividend(name), name)
})

test('growth carries its sign', () => {
  assert.deepEqual([0.0638298, -0.1, 0, 123.45].map((value) => writeFigure('revenueGrowth', value)), ['+6.4%', '−10.0%', '0%', '+12,345%'])
  assert.equal(writeFigure('earningsGrowth', -0.298246), '−29.8%')
})

test('money goes from M to B to T, and never reads 1,000 of a unit', () => {
  assert.deepEqual([812e6, 999.6e6, 45.3e9, 999.4e9, 999.6e9, 4.5e12].map((value) => writeFigure('marketCap', value)), [
    '$812M', '$1.0B', '$45.3B', '$999B', '$1.0T', '$4.5T',
  ])
})

test('a scale shows no plus sign and no decimals it does not need', () => {
  assert.deepEqual([-0.2, 0, 0.025, 0.07, 0.3].map((value) => writeTick('revenueGrowth', value)), ['−20%', '0%', '2.5%', '7%', '30%'])
  assert.deepEqual([800e6, 2e9, 1.2e12].map((value) => writeTick('marketCap', value)), ['$800M', '$2B', '$1.2T'])
  assert.deepEqual([0.8, 12, 1000].map((value) => writeTick('priceToSales', value)), ['0.8', '12', '1,000'])
})

test('a share has a decimal only when it is not whole', () => {
  assert.deepEqual([50, 100 / 3, 28.999999999999996, 12.5].map(writeShare), ['50%', '33.3%', '29%', '12.5%'])
})
