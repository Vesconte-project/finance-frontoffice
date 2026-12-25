import assert from 'node:assert/strict'
import { test } from 'node:test'
import { APPLE_YEARS } from '../components/marketing/home-study/apple-accounts'
import { NAMES, SHARES, points } from '../components/marketing/home-study/front/c/shares'

test('the four shares of every year of Apple make a hundred, each within a point of what was filed', () => {
  assert.equal(SHARES.length, APPLE_YEARS.length)
  for (const [order, { year, parts, whole }] of SHARES.entries()) {
    assert.equal(whole.length, NAMES.length)
    assert.equal(whole.reduce((sum, share) => sum + share), 100, `${year}`)
    whole.forEach((share, part) => assert.ok(Number.isInteger(share) && Math.abs(share - parts[part]) < 1, `${year}, ${NAMES[part]}`))
    const { fiscalYear, sales, netIncome } = APPLE_YEARS[order]
    assert.equal(year, fiscalYear)
    assert.equal(parts[3], (100 * netIncome) / sales)
  }
})

test('a missing point goes to the largest remainder', () => {
  assert.deepEqual(points([1, 1, 1]), [34, 33, 33])
  assert.deepEqual(points([50.4, 29.7, 19.9]), [50, 30, 20])
  assert.deepEqual(points([25, 25, 50]), [25, 25, 50])
})
