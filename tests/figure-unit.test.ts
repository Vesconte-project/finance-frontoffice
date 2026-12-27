import assert from 'node:assert/strict'
import test from 'node:test'
import { writeByUnit, writeDay } from '../lib/figure-unit'

const money = { amount: 'USD', price: 'GBp' }
const written = (unit: string | null, ...values: number[]) => values.map((value) => writeByUnit('any figure', value, unit, money))

test('the unit of a figure decides how it is written, whatever its size', () => {
  assert.deepEqual(written('fraction', 0, 0.004, 0.0132, 0.4, 1.5, 2, 2.01, 12.345, -0.015), ['0.00%', '0.40%', '1.32%', '40.00%', '150.00%', '200.00%', '201.00%', '1,234.50%', '-1.50%'])
  assert.deepEqual(written('percent', 0, 0.004, 0.4, 1.32, 1.5, 2, 250, 1234.5, -1.5), ['0.00%', '0.00%', '0.40%', '1.32%', '1.50%', '2.00%', '250.00%', '1,234.50%', '-1.50%'])
  assert.deepEqual(written('multiple', 0.4, 31.5, 1200), ['0.40', '31.50', '1200.00'])
  assert.deepEqual(written('shares', 950, 12_500, 1.5e10), ['950', '12.50K', '15.00B'])
  assert.deepEqual(written('amount', 1.04, 999, 12_500, 6e9, -6e9), ['$1.04', '$999.00', '$12,500', '$6.00B', '-$6.00B'])
  // A price is in the unit its exchange quotes, an amount in the currency of its own row.
  assert.deepEqual(written('price', 7500), ['£75.00'])
})

test('a number whose unit is not known, or is a word nobody agreed on, is not written', () => {
  for (const unit of [null, '', 'ratio', 'Percent', '%']) assert.deepEqual(written(unit, 0, 0.4, 40), [null, null, null])
  assert.equal(writeByUnit('dividend_yield', 0.4, null, money), null)
})

test('a dividend of the last year is words at zero and never rounds to zero, in each unit', () => {
  const yields = (unit: string, ...values: number[]) => values.map((value) => writeByUnit('Dividend Yield', value, unit, money))
  assert.deepEqual(yields('fraction', 0, 0.00004, 0.0132), ['No dividend in the last year', '<0.01%', '1.32%'])
  assert.deepEqual(yields('percent', 0, 0.004, 1.32), ['No dividend in the last year', '<0.01%', '1.32%'])
  assert.deepEqual([0, 0.004].map((value) => writeByUnit('dividend_rate', value, 'amount', money)), ['No dividend in the last year', '<$0.01'])
})

test('a text is a day or nothing', () => {
  assert.deepEqual(['2026-06-11', '2026-06-11T00:00:00+00:00', '{"day": "2026-06-11"}', '2026', '-', '', null].map(writeDay), ['Jun 11, 2026', 'Jun 11, 2026', null, null, null, null, null])
})
