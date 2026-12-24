import assert from 'node:assert/strict'
import test from 'node:test'
import { writeFigure, writeShare, writeTick } from '../lib/companies/format'

test('a figure is written with the decimals its size needs', () => {
  const margin = (value: number) => writeFigure('netMargin', value)
  assert.deepEqual([0, 0.0003, 0.00004, -0.00004, 0.254, 0.99949, 1.32, -1.04, -12.35].map(margin), [
    '0%', '0.03%', '<0.01%', '>−0.01%', '25.4%', '99.9%', '132%', '−104%', '−1,235%',
  ])
  assert.deepEqual([0, 0.004, 0.0004, 0.4, 1.42].map((value) => writeFigure('payoutRatio', value)), ['0%', '0.4%', '0.04%', '40%', '142%'])
  assert.deepEqual([21.3333, 132.4, 1043.2].map((value) => writeFigure('priceToEarnings', value)), ['21.3', '132', '1,043'])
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
