import assert from 'node:assert/strict'
import test from 'node:test'
import { axisLabels, cloudsOf, dotRadius, seatCloud } from '../lib/companies/cloud'
import { parseCompanyFigures, valueOf, type Figure, type FigureKey } from '../lib/companies/contract'
import { lettersOf, seatsByLetter, seatsInColumns, seatsInLines } from '../lib/companies/field'
import { readRepoFile } from './copy-scan'

const EXAMPLE = parseCompanyFigures(JSON.parse(readRepoFile('tests/fixtures/company-figures.json')))!
const figure = (key: FigureKey, low: number, high: number): Figure => ({ ...EXAMPLE.figures.find((one) => one.key === key)!, low, high })

/** About 640 values around a middle, with a few far away, as a real figure has. */
function spread(middle: number, width: number): (number | null)[] {
  let state = 41
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647
  return Array.from({ length: 640 }, (_, index) => {
    if (index % 13 === 0) return null
    const normal = Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next())
    return middle + normal * width * (index % 31 === 0 ? 6 : 1)
  })
}

test('one dot for each company that has the figure, inside the drawing, and none for the others', () => {
  const values = spread(0.05, 0.08)
  const clouds = cloudsOf([figure('netMargin', -0.15, 0.3)], { netMargin: values })
  for (const [width, height] of [[160, 104], [148, 34], [840, 52], [420, 72]] as const) {
    const cloud = clouds.cloud('netMargin', width, height)
    assert.deepEqual([...cloud.seats.keys()].sort((a, b) => a - b), values.flatMap((value, index) => (value === null ? [] : [index])))
    assert.ok(cloud.moved <= 2, `${cloud.moved} dots moved at ${width}`)
    const radius = dotRadius(cloud.pitch)
    for (const [x, y] of cloud.seats.values()) {
      assert.ok(x >= radius - 1 && x <= width - radius + 1, `x ${x} at ${width}`)
      assert.ok(y >= 0 && y <= height, `y ${y} at ${height}`)
    }
  }
})

test('a size in use is worked out once, and those a resize left behind are forgotten', () => {
  const clouds = cloudsOf([figure('netMargin', -0.15, 0.3)], { netMargin: spread(0.05, 0.08) })
  const at = (width: number) => clouds.cloud('netMargin', width, 40).seats
  const [first, column] = [at(100), at(300)]
  for (let width = 101; width < 140; width += 1) {
    at(width)
    assert.equal(at(300), column, 'the size still drawn stays')
  }
  assert.notEqual(at(100), first, 'one that nobody asked for again is worked out anew')
})

test('dots do not cover each other, and stand at their value', () => {
  const values = spread(0.05, 0.08)
  const scale = figure('netMargin', -0.15, 0.3)
  const cloud = seatCloud(scale, values, 840, 52, 3)
  const inside = [...cloud.seats].filter(([index]) => values[index]! >= scale.low && values[index]! <= scale.high)
  const [from, to] = [cloud.line[0] + 2, cloud.line[1] - 2]
  let shifted = 0
  inside.forEach(([index, [x, y]], turn) => {
    if (Math.abs(x - (from + ((values[index]! - scale.low) / (scale.high - scale.low)) * (to - from))) > 1e-6) shifted += 1
    for (const [, [otherX, otherY]] of inside.slice(turn + 1)) assert.ok((x - otherX) ** 2 + (y - otherY) ** 2 >= 9 - 0.02)
  })
  assert.equal(shifted, cloud.moved)
})

test('strictly beyond an end stands apart; equal to it is on the scale', () => {
  const scale = figure('netMargin', -0.1, 0.25)
  const { seats, ticks, line } = seatCloud(scale, [-0.1, 0.25, 0.1], 200, 60, 3)
  assert.deepEqual(ticks.slice(0, 2).map((tick) => tick.label), ['−10%', '25%'])
  assert.equal(seats.get(0)![0], line[0] + 2)
  const beyond = seatCloud(scale, [-0.1001, 0.2501, 0.1], 200, 60, 3)
  assert.deepEqual(beyond.ticks.slice(0, 2).map((tick) => tick.label), ['under −10%', 'over 25%'])
  assert.ok(beyond.seats.get(0)![0] < beyond.line[0], 'past the break on the left')
  assert.ok(beyond.seats.get(1)![0] > beyond.line[1], 'past the break on the right')
})

test('exact zeros of yield and payout stand together, outside the scale', () => {
  const { seats, ticks, line } = seatCloud(figure('dividendYield', 0, 0.1), [0, 0, 0, 0.0001, 0.05], 200, 60, 3)
  assert.equal(ticks[0]!.label, '0%')
  for (const index of [0, 1, 2]) assert.ok(seats.get(index)![0] < line[0])
  assert.ok(seats.get(3)![0] > line[0], 'a very small yield is not a zero')
  const only = seatCloud(figure('payoutRatio', 0, 0.01), [0, 0, 0], 200, 60, 3)
  assert.equal(only.seats.size, 3)
})

test('beyond an end, the companies around the one with the ring stay in sight', () => {
  // The ring is 11 px wide with 2 px of ground around it (`CompanyFigures.module.css`).
  const ring = 11 / 2 + 2
  const values = [...Array.from({ length: 15 }, (_, index) => -0.3 - index / 100), 0, 0, 0, ...spread(0.05, 0.02)]
  const zeros = values.map((value) => (value === null ? null : Math.max(0, value)))
  for (const [scale, all, first, group] of [
    [figure('netMargin', -0.2, 0.3), values, 4, values.filter((value) => value !== null && value < -0.2).length],
    [figure('dividendYield', 0, 0.1), zeros, 16, zeros.filter((value) => value === 0).length],
  ] as const) {
    const clouds = cloudsOf([scale], { [scale.key]: all }, first)
    for (const [width, height] of [[160, 104], [330, 60], [420, 72]] as const) {
      const { seats, line, pitch } = clouds.cloud(scale.key, width, height)
      const [x, y] = seats.get(first)!
      const apart = [...seats].filter(([index, seat]) => index !== first && seat[0] < line[0])
      assert.equal(apart.length, group - 1)
      for (const [, seat] of apart) assert.ok(Math.hypot(seat[0] - x, seat[1] - y) >= ring + pitch / 2 - 0.01, `${scale.key} at ${width}`)
      assert.ok(x >= ring && y >= ring && y <= height - ring, 'the ring is whole inside the drawing')
    }
  }
})

test('market cap, P/E and price to sales take equal room for equal ratios', () => {
  const { seats } = seatCloud(figure('priceToEarnings', 10, 40), [10, 20, 40], 200, 60, 3)
  assert.ok(Math.abs(seats.get(1)![0] - seats.get(0)![0] - (seats.get(2)![0] - seats.get(1)![0])) < 1e-9)
})

test('zero is marked on every scale that has it, and no two labels touch', () => {
  for (const key of ['netMargin', 'revenueGrowth'] as const) {
    for (const width of [108, 126, 148, 160, 200, 420, 840]) {
      const scale = figure(key, key === 'netMargin' ? -0.25 : -0.12, 0.3)
      const { ticks } = seatCloud(scale, spread(0.05, 0.08), width, 52, 2)
      const letter = width < 150 ? 6.1 : 6.4
      const labels = axisLabels(ticks, width, letter)
      assert.ok(labels.some((label) => label.text === '0%'), `${key} at ${width}`)
      const boxes = labels.map((label) => [label.left, label.left + label.text.length * letter] as const).sort((a, b) => a[0] - b[0])
      boxes.slice(1).forEach((box, index) => assert.ok(box[0] > boxes[index]![1] + 3.9, `${key} at ${width}`))
      assert.ok(boxes[0]![0] >= -0.01 && boxes.at(-1)![1] <= width + 0.01)
    }
  }
})

test('every company of the example is a dot in each figure it has', () => {
  for (const one of EXAMPLE.figures) {
    const values = EXAMPLE.companies.map((company) => valueOf(company, one.key))
    assert.equal(seatCloud(one, values, 160, 104, 3).seats.size, values.filter((value) => value !== null).length, one.key)
  }
})

test('the field has one dot for each company in every arrangement', () => {
  const names = Array.from({ length: 640 }, (_, index) => `${'ABCDEFGHJKLMNOPQRSTVWY'[Math.floor(index / 30)]}ompany ${index}`)
  const order = names.map((_, index) => index).filter((index) => index % 3).reverse()
  const rest = names.map((_, index) => index).filter((index) => index % 3 === 0)
  assert.equal(lettersOf(['alpha', 'Alder', 'Birch']).join(''), 'AB')
  for (const seats of [seatsByLetter(names, 178), seatsInColumns(order, rest, 178), seatsInLines(order, rest, 350, 6), seatsInLines(order, [], 772, 7.5)]) {
    const dots = seats.dots.filter(Boolean)
    assert.ok(dots.length === names.length || dots.length === order.length)
    assert.equal(new Set(dots.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`)).size, dots.length, 'no two share a place')
    assert.ok(dots.every(([x, y, radius]) => x - radius >= 0 && x + radius <= 772 && y - radius >= -1 && y + radius <= seats.height + 1))
  }
})
