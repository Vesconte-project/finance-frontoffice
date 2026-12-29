import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogueOf } from '../lib/companies/catalogue'
import { seatCloud, type Tick } from '../lib/companies/cloud'
import { FIGURE_KEYS, parseCompanyFigures, valueOf, type FigureKey } from '../lib/companies/contract'
import { writeFigure } from '../lib/companies/format'
import { middleOf } from '../lib/companies/order'
import { branchOf, leavesAt, shortScaleOf, stemsOf } from '../lib/watched/branch'
import { crowdHeight, isFlat, numberCharacter, ownDots, ownRadius } from '../lib/watched/columns'
import { stemLabels } from '../lib/watched/scale'

/** About 640 invented companies: round a middle, with some far away, some at zero and some without the figure. */
function answer() {
  let state = 977
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647
  const normal = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next())
  const make: Record<FigureKey, () => number> = {
    dividendYield: () => (next() < 0.3 ? 0 : 0.03 * Math.exp(normal() * 0.5)),
    earningsGrowth: () => 0.08 + normal() * 0.35,
    marketCap: () => 30e9 * Math.exp(normal() * 1.6),
    netMargin: () => 0.1 + normal() * 0.1,
    payoutRatio: () => (next() < 0.3 ? 0 : 0.4 * Math.exp(normal() * 0.6)),
    priceToEarnings: () => 22 * Math.exp(normal() * 0.7),
    priceToSales: () => 3 * Math.exp(normal() * 1),
    revenueGrowth: () => 0.06 + normal() * 0.15,
  }
  const shape: Record<FigureKey, [unit: string, period: string, low: number, high: number]> = {
    dividendYield: ['fraction', 'last-12-months', 0, 0.08],
    earningsGrowth: ['fraction', 'last-fiscal-year', -0.6, 0.8],
    marketCap: ['usd', 'latest', 2e9, 1e12],
    netMargin: ['fraction', 'last-four-quarters', -0.1, 0.3],
    payoutRatio: ['fraction', 'last-12-months', 0, 1.5],
    priceToEarnings: ['multiple', 'last-12-months', 6, 80],
    priceToSales: ['multiple', 'last-four-quarters', 0.4, 20],
    revenueGrowth: ['fraction', 'last-fiscal-year', -0.2, 0.4],
  }
  return parseCompanyFigures({
    version: '1',
    asOf: '2026-12-18',
    figures: FIGURE_KEYS.map((key) => {
      const [unit, period, low, high] = shape[key]
      return { key, unit, period, low, high }
    }),
    companies: Array.from({ length: 640 }, (_, index) => ({
      symbol: `Q${index}`,
      name: `Company ${String(index).padStart(3, '0')}`,
      values: Object.fromEntries(FIGURE_KEYS.map((key) => [key, next() < 0.06 ? { value: null, reason: 'unavailable' } : { value: make[key]() }])),
    })),
  })!
}
const companies = answer()
const catalogue = catalogueOf(companies)
const valuesOf = (key: FigureKey) => companies.companies.map((company) => valueOf(company, key))
/** The widths a column has from the narrowest phone to the widest screen, with one to five figures. */
const WIDTHS = [48, 62, 71, 84, 96, 111, 128, 150, 199, 240, 330, 520, 900, 1280]
const PLACES = [4, 61, 120, 188, 250, 333, 402, 470, 533, 601, 639]

test('the reader’s companies stand at their exact value, and no other dot under them', () => {
  for (const key of FIGURE_KEYS) {
    const values = valuesOf(key)
    const middle = middleOf(values.filter((value) => value !== null))
    for (const width of [111, 260, 520]) {
      const own = ownDots(PLACES, width, false)
      const pitch = 2.2
      const cloud = seatCloud(catalogue.figures.find((figure) => figure.key === key)!, values, width, 76, pitch, own)
      assert.equal(cloud.seats.size, values.filter((value) => value !== null).length)
      const isApart = (value: number) => {
        const { low, high, zerosApart } = catalogue.figures.find((figure) => figure.key === key)!
        return value < low || value > high || (zerosApart === true && value === 0)
      }
      for (const place of PLACES) {
        const value = values[place]!
        const seat = cloud.seats.get(place)
        if (value === null) {
          assert.equal(seat, undefined)
          continue
        }
        assert.ok(seat![0] >= own.room - 0.01 && seat![0] <= width - own.room + 0.01 && seat![1] >= 0 && seat![1] <= 76, `${key} inside at ${width}`)
        if (!isApart(value)) assert.ok(Math.abs(seat![0] - cloud.xOf(value)) < 1.5, `${key} at its value at ${width}`)
        const covering = [...cloud.seats].filter(([other, [x, y]]) =>
          other !== place && Math.hypot(x - seat![0], y - seat![1]) < own.room + (PLACES.includes(other) ? own.room : pitch / 2) - 0.1)
        assert.deepEqual(covering, [], `${key}: nothing covers ${place} at ${width}`)
      }
      const stem = cloud.xOf(middle)
      const covered = [...cloud.seats.values()].filter(([x, y]) => Math.hypot(x - stem, y - 38) < own.middle! - 0.1)
      assert.equal(covered.length, 0, `${key}: the ring of the middle value stands free at ${width}`)
    }
  }
})

test('on a long list every company still stands at its exact value, side by side while there is a height for each', () => {
  for (const length of [50, 120]) {
    const places = Array.from({ length }, (_, index) => (index * 37) % companies.companies.length)
    for (const [width, height] of [[56, 88], [104, 66], [160, 76], [240, 76]] as const) {
      const own = ownDots(places, width, false)
      const [standing, covered] = [[] as string[], [] as string[]]
      for (const { key, low, high, zerosApart } of catalogue.figures) {
        const { seats, xOf } = catalogue.clouds.cloud(key, width, height, [key], own)
        const before: (readonly [number, number])[] = []
        for (const place of places) {
          const value = valuesOf(key)[place]!
          if (value === null || value < low || value > high || (zerosApart && value === 0)) continue
          const [x, y] = seats.get(place)!
          const what = `${key}: ${place} of ${length} at ${width}`
          assert.ok(Math.abs(x - xOf(value)) < 0.01 && y >= own.room - 0.01 && y <= height - own.room + 0.01, what)
          standing.push(what)
          if (before.some((other) => Math.hypot(other[0] - x, other[1] - y) < 2 * own.room - 0.1)) covered.push(what)
          before.push([x, y])
        }
      }
      // Only the narrowest column of a phone with five figures is too full for the longest list.
      if (length === 120 && width === 56) assert.ok(covered.length < standing.length / 10, `${covered.length} of ${standing.length}`)
      else assert.deepEqual(covered, [])
    }
  }
})

test('a branch goes from the line to the company’s value: left is less, right is more', () => {
  for (const [at, side] of [[40, -1], [180, 1]] as const) {
    const { path } = branchOf({ stem: 100.5, at, y: 38.5, width: 240, text: 40, side })
    const [, start, end] = path.match(/^M100\.5 ([\d.]+)Q100\.5 38\.5 [\d.]+ 38\.5H([\d.]+)$/)!
    assert.equal(Number(start), 27.5)
    assert.equal(Number(end), at)
    assert.equal(Math.sign(Number(end) - 100.5), side)
  }
  // At the middle itself the line goes straight to the dot.
  assert.equal(branchOf({ stem: 100.5, at: 100.5, y: 38.5, width: 240, text: 40, side: 0 }).path, 'M100.5 36.5Q100.5 38.5 100.50 38.5H100.50')
  // The line ends where the branch leaves it, and the two overlap a little.
  assert.equal(leavesAt({ stem: 100.5, at: 180, y: 38.5 }), 29.5)
  assert.equal(leavesAt({ stem: 100.5, at: 99.5, y: 38.5 }), 37.5)
})

test('a number stays in its column at every width, over its dot or beside the line', () => {
  for (const key of FIGURE_KEYS) {
    const spread = catalogue.spreads[key]!
    const middle = middleOf(spread)
    const longest = catalogue.longest(key)
    for (const width of WIDTHS) {
      const shape = width < 130 ? 'phone' : 'desk'
      const { xOf } = catalogue.clouds.cloud(key, width, 76)
      const stem = Math.round(xOf(middle)) + 0.5
      for (let index = 0; index < spread.length; index += 9) {
        const value = spread[index]!
        const at = xOf(value)
        const text = writeFigure(key, value).length * numberCharacter(shape, width)
        const { left, crosses } = branchOf({ stem, at, y: 31, width, text, side: Math.sign(value - middle) as -1 | 0 | 1 })
        if (longest * numberCharacter(shape, width) <= width) assert.ok(left >= 0 && left + text <= width + 0.01, `${key} ${width}`)
        if (!crosses) assert.ok(left >= stem + 2 || left + text <= stem - 2)
        // With room on both sides of the line the number is on the side of its dot.
        const roomy = text + 12 < Math.min(stem, width - stem)
        if (roomy && value !== middle) assert.equal(Math.sign(left + text / 2 - stem), Math.sign(value - middle), `${key} ${width} ${value}`)
      }
    }
  }
})

test('the line goes on to the last company with a value, and stops at each one without', () => {
  assert.deepEqual(stemsOf(['value', 'value', 'missing', 'value', 'missing']), ['through', 'through', 'none', 'last', 'none'])
  assert.deepEqual(stemsOf(['value', 'nothing', 'missing', 'value']), ['through', 'through', 'none', 'last'])
  assert.deepEqual(stemsOf(['missing', 'missing']), ['none', 'none'])
  assert.deepEqual(stemsOf(['value', 'nothing']), ['last', 'none'])
  assert.deepEqual(stemsOf([]), [])
})

test('the short scale of a phone breaks where the company stands apart from it', () => {
  const xOf = (value: number) => value
  const at = (value: number, apart: { zeros: number; under: number; over: number }) => shortScaleOf({ apart, line: [14, 60], xOf }, value, 31, 72)
  const none = { zeros: 0, under: 0, over: 72 }
  assert.equal(at(30, none), 'M0.0 31H72.0')
  assert.equal(at(4, { ...none, under: 9 }), 'M0 31H9.0M14.0 31H72.0')
  assert.equal(at(30, { ...none, under: 9 }), 'M0.0 31H72.0')
  assert.equal(at(70, { ...none, over: 66 }), 'M0.0 31H60.0M66.0 31H72')
  assert.equal(at(30, { ...none, zeros: 9 }), 'M0 31H9.0M14.0 31H72.0')
})

const cloudAt = (key: FigureKey, width: number, height = 76) => catalogue.clouds.cloud(key, width, height, [key], ownDots(PLACES, width, false))

test('under a crowd the middle’s number is always there, and no two labels touch', () => {
  for (const key of FIGURE_KEYS) {
    const middle = middleOf(catalogue.spreads[key]!)
    for (const width of WIDTHS) {
      const { ticks, xOf } = cloudAt(key, width)
      const character = width < 130 ? 6.1 : 6.4
      const labels = stemLabels(ticks, { x: xOf(middle), text: writeFigure(key, middle) }, width, character)
      assert.equal(labels.filter((label) => label.middle).length, 1)
      assert.equal(labels.find((label) => label.middle)!.text, writeFigure(key, middle))
      const boxes = labels.filter(({ text }) => text).map(({ left, text }) => [left, left + text.length * character] as const).sort((a, b) => a[0] - b[0])
      boxes.forEach(([left, right], index) => {
        assert.ok(left >= -0.5 && right <= width + 0.5, `${key} inside ${width}`)
        if (index > 0) assert.ok(left >= boxes[index - 1]![1] + 3.9, `${key} apart at ${width}`)
      })
      for (const { left, mark } of labels) assert.ok(left + mark >= -0.5 && left + mark <= width + 0.5)
      if (ticks.some((tick) => /^0\D*$/.test(tick.label))) assert.ok(labels.some(({ text, middle: own }) => !own && (text === '' || /^0\D*$/.test(text))), `${key} marks zero at ${width}`)
    }
  }
})

test('zero and a middle beside it stand on both sides of the line', () => {
  const ticks: Tick[] = [{ x: 0, label: '−20%', side: -1, zero: false }, { x: 200, label: '40%', side: 1, zero: false }, { x: 66, label: '0%', side: 0, zero: true }]
  const labels = stemLabels(ticks, { x: 80, text: '4.1%' }, 200, 6.4)
  const zero = labels.find(({ text }) => text === '0%')!
  const middle = labels.find((label) => label.middle)!
  assert.ok(zero.left + 2 * 6.4 <= 80 && middle.left > 80)
  assert.deepEqual(labels.map(({ text }) => text), ['4.1%', '0%', '−20%', '40%'])
})

test('a column has its shape from the screen and how many figures stand beside it', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((figures) => isFlat('phone', figures)), [false, false, false, true, true])
  assert.ok(!isFlat('tablet', 5) && !isFlat('desk', 5))
  const many = { figures: 3, companies: 11, open: false }
  assert.deepEqual((['desk', 'tablet', 'phone'] as const).map((shape) => crowdHeight(shape, many)), [76, 76, 66])
  assert.equal(crowdHeight('phone', { ...many, figures: 4 }), 88)
  assert.equal(crowdHeight('desk', { ...many, companies: 2 }), 120)
  assert.equal(crowdHeight('desk', { ...many, companies: 2, open: true }), 76)
  assert.equal(crowdHeight('phone', { ...many, companies: 1 }), 120)
  // The ring is for the only company of the list, not for the only one with figures.
  assert.deepEqual([true, false].map((alone) => ownDots([4], 240, alone).room), [6.5, ownRadius(240, 1)])
  // A dot of the reader's grows with its column and never gets smaller in a wider one.
  WIDTHS.reduce((before, width) => {
    assert.ok(ownRadius(width, 30) >= before)
    return ownRadius(width, 30)
  }, 0)
})
