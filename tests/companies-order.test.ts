import assert from 'node:assert/strict'
import test from 'node:test'
import { FIGURE_KEYS, parseCompanyFigures, valueOf, type Company, type FigureKey } from '../lib/companies/contract'
import { neighbours, orderCompanies, shareOf, spreadsOf, standing, type Rule } from '../lib/companies/order'
import { readRepoFile } from './copy-scan'

const EXAMPLE = parseCompanyFigures(JSON.parse(readRepoFile('tests/fixtures/company-figures.json')))!

/** Companies made up by a seed, with many equal values, zeros, losses and gaps. */
function invented(count: number, seed: number): Company[] {
  let state = seed
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647
  return Array.from({ length: count }, (_, index) => ({
    symbol: `Q${index}`, otherSymbols: [], name: `Company ${String(index).padStart(4, '0')}`, sector: null, exchange: null, exchangeMic: null,
    values: Object.fromEntries(FIGURE_KEYS.map((key) => {
      const missing = next() < 0.12
      const value = Math.round((next() - 0.3) * 40) / 40
      return [key, { value: missing ? null : next() < 0.2 ? 0 : value, asOf: null, periodEnd: null, source: null, reason: missing ? 'unavailable' : null }]
    })),
  }))
}

/**
 * The same order worked out another way: each company against every other one, in whole numbers
 * only, so equal averages are equal and nothing is rounded.
 */
function byComparingEveryPair(companies: readonly Company[], rules: readonly Rule[]) {
  const having = (key: FigureKey) => companies.filter((company) => valueOf(company, key) !== null)
  const others = rules.map((rule) => BigInt(having(rule.key).length - 1))
  const all = others.reduce((product, one) => product * one, BigInt(1))
  const scored = companies.filter((company) => rules.every((rule) => valueOf(company, rule.key) !== null)).map((company) => {
    let score = BigInt(0)
    rules.forEach((rule, index) => {
      const mine = valueOf(company, rule.key)!
      let halves = 0
      for (const other of having(rule.key)) {
        if (other === company) continue
        const theirs = valueOf(other, rule.key)!
        if (theirs === mine) halves += 1
        else if (rule.direction === 'high' ? theirs < mine : theirs > mine) halves += 2
      }
      score += BigInt(rule.weight) * BigInt(halves) * (all / others[index]!)
    })
    return { symbol: company.symbol, name: company.name, score }
  })
  return scored
    .map((one) => ({ ...one, position: 1 + scored.filter((other) => other.score > one.score).length }))
    .sort((a, b) => a.position - b.position || (a.name < b.name ? -1 : 1))
    .map(({ symbol, position }) => `${position} ${symbol}`)
}

const order = (companies: readonly Company[], rules: readonly Rule[]) => orderCompanies(companies, spreadsOf(companies, FIGURE_KEYS), rules)
const written = (rows: ReturnType<typeof order>['rows']) => rows.map(({ position, company }) => `${position} ${company.symbol}`)

test('the order is the one a second calculation finds, for 40 mixes of figures, directions and weights', () => {
  const companies = invented(260, 11)
  let state = 97
  const upTo = (most: number) => (state = (state * 48271) % 2147483647) % most
  let rows = 0
  for (let mix = 0; mix < 40; mix += 1) {
    const keys = [...FIGURE_KEYS].sort(() => upTo(3) - 1).slice(0, 1 + (mix % 5))
    const rules = keys.map((key): Rule => ({ key, direction: upTo(2) ? 'high' : 'low', weight: 1 + upTo(100) }))
    const mine = order(companies, rules)
    assert.deepEqual(written(mine.rows), byComparingEveryPair(companies, rules), JSON.stringify(rules))
    mine.rows.forEach((row, index) => {
      const { near, decimals } = neighbours(mine.rows, index)
      assert.ok(near.every((other) => other.average.toFixed(decimals) !== row.average.toFixed(decimals)), `${row.position} looks like its neighbour`)
    })
    assert.equal(mine.rows.length + mine.missing.length, companies.length)
    rows += mine.rows.length
  }
  assert.ok(rows > 4000)
  for (const key of FIGURE_KEYS) {
    for (const direction of ['high', 'low'] as const) {
      const rules = [{ key, direction, weight: 1 }]
      assert.deepEqual(written(order(EXAMPLE.companies, rules).rows), byComparingEveryPair(EXAMPLE.companies, rules))
    }
  }
})

test('the number counts the companies behind and half of the equal ones, in the direction asked', () => {
  const spread = [-0.1, 0, 0, 0, 0.2]
  assert.deepEqual(standing(spread, 0, 'high'), { others: 4, behind: 1, same: 2, number: 50 })
  assert.deepEqual(standing(spread, 0.2, 'high'), { others: 4, behind: 4, same: 0, number: 100 })
  assert.deepEqual(standing(spread, 0.2, 'low'), { others: 4, behind: 0, same: 0, number: 0 })
  assert.deepEqual(standing(spread, -0.1, 'low'), { others: 4, behind: 4, same: 0, number: 100 })
  assert.equal(standing([3], 3, 'high').number, 50)
})

test('a missing figure is never zero: the company leaves the order and is listed A to Z', () => {
  const rules: Rule[] = [{ key: 'priceToEarnings', direction: 'low', weight: 1 }]
  const { rows, missing } = order(EXAMPLE.companies, rules)
  assert.equal(rows.length, 6)
  assert.deepEqual(missing.map((company) => company.symbol), EXAMPLE.companies.filter((company) => valueOf(company, 'priceToEarnings') === null).map((company) => company.symbol))
  assert.equal(rows[0]!.company.symbol, 'QA03')
})

test('equal averages share a position and stay A to Z; the next one counts all of them', () => {
  const { rows } = order(EXAMPLE.companies, [{ key: 'dividendYield', direction: 'low', weight: 1 }])
  const zeros = rows.filter((row) => valueOf(row.company, 'dividendYield') === 0)
  assert.ok(zeros.length > 1)
  assert.ok(zeros.every((row) => row.position === 1))
  assert.deepEqual(zeros.map((row) => row.company.name), zeros.map((row) => row.company.name).sort())
  assert.equal(rows[zeros.length]!.position, zeros.length + 1)
})

test('only the proportion of the weights counts', () => {
  const rules = (first: number, second: number): Rule[] => [
    { key: 'netMargin', direction: 'high', weight: first },
    { key: 'revenueGrowth', direction: 'high', weight: second },
  ]
  const companies = invented(120, 5)
  assert.deepEqual(written(order(companies, rules(3, 1)).rows), written(order(companies, rules(60, 20)).rows))
  assert.equal(shareOf(rules(3, 1)[0]!, rules(3, 1)), 75)
})

test('the neighbours are the nearest different positions, with decimals enough to tell them apart', () => {
  const row = (position: number, average: number) => ({ company: EXAMPLE.companies[0]!, position, average })
  const rows = [row(1, 90), row(2, 80.04), row(2, 80.04), row(4, 80.01), row(5, 70)]
  assert.deepEqual(neighbours(rows, 1), { near: [rows[0], rows[3]], decimals: 2 })
  assert.deepEqual(neighbours(rows, 2), { near: [rows[0], rows[3]], decimals: 2 })
  assert.deepEqual(neighbours(rows, 0), { near: [rows[1]], decimals: 1 })
  assert.deepEqual(neighbours(rows, 4), { near: [rows[3]], decimals: 1 })
  assert.deepEqual(neighbours([row(1, 50)], 0), { near: [], decimals: 1 })
  const close = [row(334, 34.913714), row(335, 34.913703)]
  assert.deepEqual(neighbours(close, 0), { near: [close[1]], decimals: 5 })
  const closest = [row(1, 42.000000002), row(2, 42)]
  assert.deepEqual(neighbours(closest, 1), { near: [closest[0]], decimals: 9 }, 'as close as two different positions can be')
})
