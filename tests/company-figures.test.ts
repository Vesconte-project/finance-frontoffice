import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogueOf } from '../lib/companies/catalogue'
import { axisLabels, cloudsOf, seatCloud, seatNear, type SizedCloud } from '../lib/companies/cloud'
import { figureOf, placesByValue } from '../lib/companies/company'
import { parseCompanyFigures, type FigureKey, type FigureValue } from '../lib/companies/contract'
import { readRepoFile } from './copy-scan'

const ANSWER = parseCompanyFigures(JSON.parse(readRepoFile('tests/fixtures/company-figures.json')))!
const CATALOGUE = catalogueOf(ANSWER)
const said = (symbol: string, key: FigureKey) => figureOf(CATALOGUE, CATALOGUE.find(symbol), key)

test('a page finds its company by the code of any of its listings', () => {
  assert.equal(CATALOGUE.find('QA03')?.symbol, 'QA03')
  assert.equal(CATALOGUE.find('QA13')?.symbol, 'QA03')
  assert.deepEqual(said('QA13', 'netMargin'), said('QA03', 'netMargin'))
})

test('without a row for the company every figure is not available now, with its period', () => {
  assert.equal(CATALOGUE.find('NOROW'), null)
  assert.deepEqual(CATALOGUE.keys.map((key) => said('NOROW', key).says), CATALOGUE.keys.map(() => ['Not available now']))
  assert.deepEqual(said('NOROW', 'netMargin'), { value: null, written: null, says: ['Not available now'], from: ['Last four quarters'] })
})

test('a value says how many it is higher than, and equal ones are counted apart', () => {
  assert.deepEqual(said('QA01', 'dividendYield').says, ['Higher than 5 of 7'])
  assert.deepEqual(said('QA01', 'marketCap').says, ['Higher than all 9'])
  // Three pay no dividend: none of the three is higher than another.
  for (const symbol of ['QA02', 'QA05', 'QA07']) assert.deepEqual(said(symbol, 'dividendYield').says, ['Higher than none of 7', 'Same as 2'])
})

test('a value carries the time it speaks for and its source, and a market cap its unit', () => {
  assert.equal(said('QA03', 'revenueGrowth').written, '−11.8%')
  assert.deepEqual(said('QA01', 'dividendYield').from, ['12 months to Dec 23, 2026', 'Yahoo Finance'])
  assert.deepEqual(said('QA01', 'netMargin').from, ['Four quarters to Sep 30, 2026', 'Company filings'])
  assert.deepEqual(said('QA01', 'priceToSales').from, ['Four quarters to Sep 30, 2026', 'Company filings and Yahoo Finance'])
  assert.deepEqual(said('QA01', 'marketCap').from, ['US dollars, Dec 23, 2026', 'Yahoo Finance'])
})

test('without a day or a source the value still says its period', () => {
  const company = CATALOGUE.find('QA01')!
  const undated = (key: FigureKey, value: Partial<FigureValue>) =>
    figureOf(CATALOGUE, { ...company, values: { ...company.values, [key]: { ...company.values[key]!, ...value } } }, key).from
  assert.deepEqual(undated('netMargin', { periodEnd: null, asOf: null, source: null }), ['Last four quarters'])
  assert.deepEqual(undated('marketCap', { asOf: null }), ['In US dollars', 'Yahoo Finance'])
})

test('a missing value says why, never a dash or a zero', () => {
  assert.deepEqual(said('QA05', 'priceToEarnings'), { value: null, written: null, says: ['P/E needs a profit'], from: ['Last 12 months'] })
  assert.deepEqual(said('QA05', 'earningsGrowth').says, ['Growth can’t be measured from an earlier loss'])
  assert.deepEqual(said('QA08', 'netMargin').says, ['Net margin is out of date'])
})

test('the arrow keys go from the smallest value to the largest, past those without one', () => {
  assert.deepEqual(placesByValue([3, null, 1, 2, 1]), [2, 4, 3, 0])
})

/** About 640 values, many of them zero. */
const VALUES = Array.from({ length: 640 }, (_, index) => (index % 9 === 0 ? null : index % 3 === 0 ? 0 : ((index * 7919) % 640) / 9000))
const YIELD = { ...ANSWER.figures.find(({ key }) => key === 'dividendYield')!, low: 0, high: 0.05 }

test('the page’s company sits on the line at its value, or in the middle of its group', () => {
  const margin = { ...ANSWER.figures.find(({ key }) => key === 'netMargin')!, low: 0, high: 0.08 }
  const company = VALUES.findIndex((value) => value !== null && value > 0.03 && value < 0.04)
  const { seats, line } = seatCloud(margin, VALUES, 165, 54, 1.6, null, company)
  const [x, y] = seats.get(company)!
  assert.equal(y, 27)
  assert.ok(Math.abs(x - (line[0] + 2 + (VALUES[company]! / 0.08) * (line[1] - line[0] - 4))) < 1e-6)

  const zero = VALUES.lastIndexOf(0)
  const group = [...seatCloud(YIELD, VALUES, 165, 54, 1.6, null, zero).seats].filter(([index]) => VALUES[index] === 0)
  const [zeroX, zeroY] = group.find(([index]) => index === zero)![1]
  assert.equal(zeroY, 27)
  assert.ok(Math.abs(zeroX - group.reduce((sum, [, [x]]) => sum + x, 0) / group.length) < 1)
})

test('clouds worked out a step at a time are the ones worked out at once', () => {
  const values = { dividendYield: VALUES, netMargin: VALUES.map((value) => (value === null ? null : value * 4 - 0.1)) }
  const figures = [YIELD, { ...ANSWER.figures.find(({ key }) => key === 'netMargin')!, low: -0.1, high: 0.2 }]
  const keys = figures.map(({ key }) => key)
  const work = cloudsOf(figures, values, 5).together(keys, 165, 54)
  let [steps, step] = [0, work.next()]
  for (; !step.done; step = work.next()) steps += 1
  assert.ok(steps >= keys.length)
  const atOnce = cloudsOf(figures, values, 5)
  // A function is the same only as itself.
  const drawn = (cloud: SizedCloud) => ({ ...cloud, xOf: null })
  for (const key of keys) assert.deepEqual(drawn(step.value.get(key)!), drawn(atOnce.cloud(key, 165, 54, keys)))
})

test('a point reads the nearest company, and none beyond its reach', () => {
  const seats = new Map([[4, [10, 10]], [7, [16, 10]]] as [number, [number, number]][])
  assert.equal(seatNear({ seats }, 12, 10, 9), 4)
  assert.equal(seatNear({ seats }, 14, 10, 9), 7)
  assert.equal(seatNear({ seats }, 40, 10, 9), null)
  // Among some companies only, and one of them without the figure.
  assert.equal(seatNear({ seats }, 12, 10, 9, [7, 8]), 7)
  assert.equal(seatNear({ seats }, 12, 10, 9, []), null)
})

test('labels of a narrow scale keep more air where they can, and zero its place', () => {
  for (const { key } of ANSWER.figures) {
    const { ticks } = seatCloud(ANSWER.figures.find((figure) => figure.key === key)!, CATALOGUE.valuesOf(key), 161, 54, 1.6)
    const labels = axisLabels(ticks, 161, 6.4, [10, 7, 4])
    if (ticks.some(({ zero }) => zero)) assert.ok(labels.some(({ text }) => text === '0%'), key)
    const boxes = labels.map(({ left, text }) => [left, left + text.length * 6.4] as const).sort((a, b) => a[0] - b[0])
    boxes.slice(1).forEach(([from], index) => assert.ok(from - boxes[index]![1] >= 3.9, key))
  }
})
