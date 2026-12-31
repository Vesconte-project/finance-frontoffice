import assert from 'node:assert/strict'
import test from 'node:test'
import { readIndexBeside } from '../lib/instruments/beside-reader'
import { AnswerError } from '../lib/instruments/contract'
import { directionWords, endLabels, joinedStretches, listWords, luckShare, rangePlace, stepsApart, yearsOf, type Link, type Stretch } from '../lib/instruments/links'

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports -- a plain module of the stub, and answers broken on purpose */
const { instrumentMarketsFixture } = require('../../e2e/fixtures/instrument-markets.mjs') as { instrumentMarketsFixture: (path: string) => { body: unknown } | null }
const ID = 'index:qa-prices'
const read = (change: (answer: any) => void = () => {}) => { const answer = structuredClone(instrumentMarketsFixture(`/v1/instruments/${ID}/exposure`)!.body) as any; change(answer); return { answer, came: readIndexBeside(answer, ID) } }
const link = (value: number, more: Partial<Link> = {}): Link => ({ value, low: value - 0.1, high: value + 0.1, right: 95, luck: 4, compared: 4, rows: 520, cases: 500, ...more })
const stretch = (value: number, firstYear: number): Stretch => ({ link: link(value), acrossZero: false, firstYear, lastYear: firstYear + 9, from: `${firstYear}-01-02`, to: `${firstYear + 9}-12-30`, standIn: false })

test('the answer is read as it was sent: the weeks, each side of 0, the earlier stretches and what stands in', () => {
  const { answer, came } = read(), { found, money } = came, bonds = found!.factors[0], sent = answer.others[0]
  assert.equal(money, null)
  assert.deepEqual(found!.windows.map(({ key }) => key), ['1Y', '3Y', '10Y'])
  assert.deepEqual(found!.moves['3Y'].moves, { worst: answer.moves[1].worst, best: answer.moves[1].best })
  assert.deepEqual(bonds.windows['3Y'], { link: sent.windows[1].link, acrossZero: true, moves: { worst: sent.windows[1].worst, best: sent.windows[1].best } })
  assert.deepEqual(bonds.earlier.map(({ firstYear, link: { value }, standIn }) => [firstYear, value, standIn]), [[2007, -0.36, false], [1997, -0.19, true], [1987, 0.38, true], [1977, 0.31, true], [1967, 0.32, true]])
  assert.deepEqual(bonds.standIn, { name: 'Qa government bonds', before: 2007, basis: '10-year, worked out from its yield' })
})

test('neither the weeks nor the link through the years is asked for, and each way of counting what stands in has words', () => {
  assert.ok(!JSON.stringify(read().answer).includes('"through"') && read().answer.others.every((one: any) => !('weeks' in one)))
  const basisOf = (basis: string, line: string | null) => read((a) => { Object.assign(a.others[0].standIn, { basis, line }) }).came.found!.factors[0].standIn!.basis
  assert.deepEqual([basisOf('without_dividends', null), basisOf('with_dividends', null), basisOf('from_yield', '20y')], ['without dividends', 'with dividends', '20-year, worked out from its yield'])
})

test('an answer that is not what the contract says is refused', () => {
  const wrong: ((answer: any) => void)[] = [
    (a) => { delete a.others[0].windows[0].worst }, (a) => { a.others[0].windows[0].best.low = 90 }, (a) => { a.others[0].windows[0].acrossZero = 'no' }, (a) => { a.moves[0].best = null }, (a) => { a.moves[0].key = '5Y' }, (a) => { delete a.moves[0].weeks },
    (a) => { a.others[0].standIn = null }, (a) => { a.others[1].standIn = a.others[0].standIn }, (a) => { a.others[0].standIn.basis = 'guess' }, (a) => { a.others[0].earlier[0].link = null }, (a) => { a.others[0].earlier[0].lastYear = 1990 }, (a) => { delete a.others[0].earlier[0].standIn },
    (a) => { a.others[0].windows[0].link.low = 0.99 }, (a) => { a.instrument.id = 'index:other' },
  ]
  for (const change of wrong) assert.throws(() => read(change), AnswerError, String(change))
  assert.equal(read((a) => { a.others = []; a.moves = [] }).came.found, null)
})

test('the word is of the side the backend names, and luck has the steps of the exact figures', () => {
  assert.deepEqual([true, false, null].map((acrossZero) => directionWords({ link: link(-0.2), acrossZero })), ['No clear direction', 'Opposite', null])
  assert.equal(directionWords({ link: link(0.2), acrossZero: false }), 'Together')
  assert.deepEqual([0.1, 1, 5.4, 15.2, 99.4, null].map((luck) => luckShare(link(0.2, { luck }))), ['Under 1%', '1%', '5.4%', '15%', 'Over 99%', 'Not measured'])
  assert.deepEqual([[1987, 1996], [1997, 2006], [2020, 2020]].map(([firstYear, lastYear]) => yearsOf({ firstYear, lastYear })), ['1987–96', '1997–2006', '2020'])
})

test('the list says how many it counts, and one alone is no list', () => {
  assert.deepEqual(listWords([link(0.2), link(0.3, { right: 94 })]), { luck: 'share of lists of 4 unrelated others with a link at least this far from 0.', ranges: 'All 4 ranges hold their links in 94% to 95% of lists like this one.' })
  assert.equal(listWords([link(0.2, { compared: 2 })])!.ranges, 'Both ranges hold their links in 95% of lists like this one.')
  assert.equal(listWords([link(0.2, { compared: 1 })])!.ranges, 'The range holds the link in 95% of cases like this one.')
  assert.equal(listWords([link(0.2, { low: null, high: null, right: null, luck: null, compared: null })]), null)
})

test('dots that nearly coincide do not cover each other', () => {
  assert.deepEqual(stepsApart([-0.36, -0.19, 0.38, 0.31, 0.32], 0.062), [0, 0, 0, 0, 1])
  assert.deepEqual(stepsApart([0.3, 0.31, 0.32, 0.33], 0.1), [0, 1, -1, 2])
  for (const apart of [0.062, 0.125]) {
    const values = Array.from({ length: 40 }, (_, index) => Math.sin(index * 7.3) * 0.5), steps = stepsApart(values, apart)
    values.forEach((value, a) => values.forEach((other, b) => { if (a < b && Math.abs(value - other) < apart) assert.notEqual(steps[a], steps[b]) }))
  }
})

test('no line runs through a stretch that is missing, nor from the fund to what stood in for it', () => {
  const lines = (...all: Stretch[]) => joinedStretches(all).map(({ from, to }) => [from, to]), stood = (value: number, year: number) => ({ ...stretch(value, year), standIn: true })
  assert.deepEqual(lines(stretch(0.3, 2007), stretch(-0.1, 1997), stretch(0.5, 1987)), [[-0.1, 0.3], [-0.1, 0.5]])
  assert.deepEqual(lines(stretch(0.3, 2007), stretch(-0.1, 1987), stretch(0.5, 1977)), [[-0.1, 0.5]])
  assert.deepEqual(lines(stretch(-0.36, 2007), stood(-0.19, 1997), stood(0.38, 1987), stood(0.32, 1967)), [[-0.19, 0.38]])
})

test('the words of the lowest and the highest stand where nothing is under them', () => {
  const places = (...values: number[]) => endLabels(values.map((value, index) => stretch(value, 2007 - index * 10))).map(({ stretch: { link: { value } }, end, under }) => [value, end, under])
  assert.deepEqual(places(-0.36, 0.1, 0.38), [[-0.36, 'low', false], [0.38, 'high', false]])
  assert.deepEqual(places(0.93, 0.88), [[0.88, 'low', false], [0.93, 'high', true]])
  assert.deepEqual(places(-0.9, 0.9), [[-0.9, 'low', true], [0.9, 'high', true]])
  assert.deepEqual([places(0.2), places(0.7), places(-0.9), places()], [[[0.2, 'high', false]], [[0.7, 'low', false]], [[-0.9, 'high', false]], []])
  assert.deepEqual([[-0.6, -0.3], [-0.95, -0.9], [0.9, 0.95]].map(([low, high]) => rangePlace({ value: low, low, high, right: 95 })), ['both', 'after', 'before'])
})
