import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Connection } from '../lib/instruments/view'
import { changeFact, changeOver, rangeFact, STATISTIC_CHANGE, trendOver } from '../lib/qa/instruments/derive'
import { EURO, FUND, HOLDINGS, INFLATION, OIL, ONE_LINE_GAP, PAIRS, PORTUGAL } from '../lib/qa/instruments/shell'
import { disagreements, type ExamplePage } from './instrument-agreement'

const PAGES: Record<string, ExamplePage> = {
  euro: EURO,
  oil: OIL,
  inflation: INFLATION,
  portugal: { ...PORTUGAL, shares: [PORTUGAL.companies] },
  fund: { ...FUND, main: 'price', shares: [HOLDINGS] },
  oneLineGap: { ...INFLATION, ...ONE_LINE_GAP },
}

for (const [name, page] of Object.entries(PAGES)) {
  test(`${name}: band, facts, range marks, chart and connections agree`, () => {
    assert.deepEqual(disagreements(page), [])
  })
}

test('a number typed by hand is caught, wherever it stands', () => {
  const band = structuredClone(EURO) as ExamplePage
  band.identity.value!.value = 1.069
  assert.ok(disagreements(band).length >= 1)
  const facts = EURO.facts.map((fact) => (fact.label === 'In 1 year' ? { ...fact, value: { number: -4.3, unit: { kind: 'percent' as const }, signed: 'price' as const } } : fact))
  assert.match(disagreements({ ...EURO, facts }).join(), /In 1 year/)
  const mark = EURO.facts.map((fact) => (fact.range ? { ...fact, range: { ...fact.range, position: 0.29 } } : fact))
  assert.match(disagreements({ ...EURO, facts: mark }).join(), /the mark of/)
})

test('a connection moves on every page as it does on its own', () => {
  const own: Record<string, { period: string; value: number } | undefined> = Object.fromEntries([EURO, OIL, INFLATION, FUND].map((page) =>
    [page.identity.name, page.ranges.find((range) => range.key === '1Y')!.changes.find((change) => change.series !== 'return')]))
  for (const page of [EURO, OIL, INFLATION, PORTUGAL, FUND]) {
    const connections: readonly Connection[] = page.connections
    assert.ok(!connections.some((connection) => connection.name === page.identity.name), `${page.identity.name} is tied to itself`)
    for (const { name, change } of connections) if (own[name]) assert.equal(change?.value, own[name]?.value, `${name} on ${page.identity.name}`)
  }
  assert.equal(PAIRS.find((row) => row.key === 'usd')!.value, own.Euro!.value)
})

test('the helpers measure a period from its first date, and say when there is nothing to measure', () => {
  const months = [['2025-10', 2], ['2025-11', 2.5], ['2025-12', 3], ['2026-02', 2.8], ['2026-11', 2.4]].map(([date, value]) => ({ date: String(date), value: Number(value) }))
  assert.deepEqual(changeOver(months, '1Y', STATISTIC_CHANGE), { value: -0.1, unit: 'points', tone: 'neutral', decimals: 1, period: 'in 1 year' })
  assert.equal(changeOver(months, '1M', STATISTIC_CHANGE), null)
  assert.equal(changeFact(months, '1Y', STATISTIC_CHANGE).label, 'In 1 year')
  assert.deepEqual(rangeFact(months, '1Y', { kind: 'percent' }), {
    key: 'range-1Y', label: '1-year range', value: { number: 2.4, unit: { kind: 'percent' } }, range: { low: 2.4, high: 3, position: 0, unit: { kind: 'percent' } },
  })
  const { mini } = trendOver(months, '1Y', STATISTIC_CHANGE)
  assert.equal(mini.length, 13)
  assert.deepEqual(mini.slice(0, 4), [2.5, 3, null, 2.8])
})
