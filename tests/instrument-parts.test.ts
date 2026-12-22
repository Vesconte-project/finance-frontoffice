import assert from 'node:assert/strict'
import test from 'node:test'
import { bandKey, bandLabelSpot, checkedParts, fallOf, indexAt, litThrough, openShares, orderedShades, partShades, restLast, riverLayout, signedStep, splitSpans, spreadLabels, squarify, stackShares, tileLabel, unexplained, waterfallSpans } from '../lib/instruments/parts'

const near = (a: number, b: number, message?: string) => assert.ok(Math.abs(a - b) < 1e-6, message ?? `${a} is not ${b}`)

test('treemap tiles keep exact areas, stay inside the box and never overlap', () => {
  const box = { x: 10, y: 20, width: 600, height: 400 }, values = [40, 25, 12, 9, 6, 4, 3, 1]
  const tiles = squarify(values, box)
  tiles.forEach((tile, index) => {
    near(tile.width * tile.height, (values[index] / 100) * 240000)
    assert.ok(tile.x >= 10 - 1e-6 && tile.y >= 20 - 1e-6 && tile.x + tile.width <= 610 + 1e-6 && tile.y + tile.height <= 420 + 1e-6)
    for (const other of tiles.slice(index + 1)) {
      const wide = Math.min(tile.x + tile.width, other.x + other.width) - Math.max(tile.x, other.x)
      const tall = Math.min(tile.y + tile.height, other.y + other.height) - Math.max(tile.y, other.y)
      assert.ok(wide < 1e-6 || tall < 1e-6)
    }
  })
  assert.deepEqual(squarify([0], box), [{ x: 10, y: 20, width: 0, height: 0 }])
})

test('a tile writes its name, else its code, else nothing, and a figure only where it fits', () => {
  assert.equal(tileLabel('Qa Devices', 'QADV', 200, 80).text, 'name')
  assert.equal(tileLabel('Qa Semiconductor Works', 'QASW', 60, 80).text, 'code')
  assert.equal(tileLabel('Qa Devices', 'QADV', 20, 80).text, null)
  assert.equal(tileLabel('Qa Devices', 'QADV', 55, 60, 4).figure, true)
  assert.equal(tileLabel('Qa Devices', 'QADV', 55, 60, 6).figure, false)
})

test('return steps: full at the strong value, none for a value written as zero', () => {
  assert.deepEqual([12, 10, 9.9, 4, 3, 0.04, -0.04, -3, -4, -10].map((value) => signedStep(value, 10)), [4, 4, 3, 2, 1, 0, 0, -1, -2, -4])
})

test('labels keep their order, their distance and the edges', () => {
  const labels = [{ at: 50, width: 80 }, { at: 60, width: 80 }, { at: 395, width: 60 }]
  const centres = spreadLabels(labels, 0, 400, 10)
  assert.ok(centres[1] - centres[0] >= 90 && centres[0] >= 40 && centres[2] <= 370)
})

test('a gap between the parts and the total is rounding, or a named part', () => {
  assert.equal(unexplained([7.4, -2.1, 2.3, -1.3], 6.3, 1), 0)
  assert.equal(unexplained([1.6, 1.7], 3.4, 1), 0)
  near(unexplained([1.6, 1.7], 4.2, 1), 0.9)
  assert.equal(checkedParts([{ value: 1.6 }, { value: 1.7 }], 3.3, 'percent').length, 2)
  const gap = checkedParts([{ value: 1.6 }, { value: 1.7 }], 4.2, 'percent').at(-1)!
  near(gap.value, 0.9)
  assert.equal('kind' in gap && gap.kind, 'unknown')
})

test('split parts stack away from zero; waterfall steps start where the last one ended', () => {
  assert.deepEqual(splitSpans([5, -2, 3, -1]), { spans: [{ from: 0, to: 5 }, { from: -2, to: 0 }, { from: 5, to: 8 }, { from: -3, to: -2 }], low: -3, high: 8 })
  const fall = waterfallSpans([2, -5, 4], null, 1)
  assert.deepEqual(fall, { spans: [{ from: 0, to: 2 }, { from: 2, to: -3 }, { from: -3, to: 1 }], low: -3, high: 2 })
  const levels = waterfallSpans([-1, 0.5], 10, 9.5)
  assert.deepEqual([levels.low, levels.high], [9, 10])
})

const flows = [{ path: ['f', 'a', 'x'], value: 60 }, { path: ['f', 'b', 'x'], value: 10 }, { path: ['f', 'b', 'y'], value: 30 }]
const nodes = [{ key: 'f', stage: '1', value: 100 }, { key: 'a', stage: '2', value: 60 }, { key: 'b', stage: '2', value: 40 }, { key: 'x', stage: '3', value: 70 }, { key: 'y', stage: '3', value: 30 }]

test('river: one scale, bands that fill their nodes, everything inside the box', () => {
  const { boxes, bands, scale } = riverLayout(['1', '2', '3'], nodes, flows, { x: 0, y: 0, width: 500, height: 300 })
  for (const node of nodes) {
    const box = boxes.get(node.key)!
    near(box.height, node.value * scale)
    assert.ok(box.y >= -1e-6 && box.y + box.height <= 300 + 1e-6)
    for (const side of ['from', 'to'] as const) {
      const touching = bands.filter((band) => band[side] === node.key)
      if (touching.length) near(touching.reduce((sum, band) => sum + band.thick, 0), box.height)
    }
  }
})

test('river: a choice lights whole paths, not every band of the nodes it meets', () => {
  const lit = litThrough(flows, 'y')
  assert.deepEqual([...lit.nodes], [['f', 30], ['b', 30], ['y', 30]])
  assert.equal(lit.bands.get(bandKey('f', 'b')), 30)
  assert.equal(lit.bands.has(bandKey('b', 'x')), false)
})

test('shares stack down from 100, and what they leave short is found', () => {
  assert.deepEqual(stackShares([{ shares: [60, null, 30] }], 3).map((part) => part[0]), [{ from: 40, to: 100 }, { from: 40, to: 40 }, { from: 10, to: 40 }])
  assert.deepEqual(openShares([{ shares: [60, 30] }, { shares: [60, 40] }]), [10, 0])
  assert.equal(openShares([{ shares: [60, 39.9] }]), null)
})

test('a band carries its name only where it is thick enough for long enough', () => {
  const xs = [0, 50, 100, 150]
  const edges = [{ top: 0, bottom: 10 }, { top: 0, bottom: 30 }, { top: 0, bottom: 40 }, { top: 0, bottom: 40 }]
  assert.deepEqual(bandLabelSpot(xs, edges, 100, 20), { x: 100, y: 15 })
  assert.equal(bandLabelSpot(xs, edges, 150, 20), null)
})

test('the date in force is the last one not after the date asked for', () => {
  const dates = ['2025-12-31', '2026-03-31', '2026-06-30']
  assert.deepEqual(['2020-01-01', '2026-04-15', '2026-06-30', '2027-01-01'].map((date) => indexAt(dates, date)), [0, 1, 2, 2])
})

test('ten named parts take ten shades; the rest and the unknown keep their own', () => {
  assert.equal(new Set(partShades(Array.from({ length: 10 }, () => ({})))).size, 10)
  assert.deepEqual(partShades([{}, { kind: 'rest' }, {}, { kind: 'unknown' }]), ['0', 'rest', '1', 'unknown'])
})

test('a full fall undoes a full gain, so no key asks for a fall of everything', () => {
  assert.equal(fallOf(8), 8)
  assert.equal(fallOf(30), 30)
  assert.equal(fallOf(100), 50)
  for (const strong of [50, 100, 200, 1000]) assert.ok(fallOf(strong) < 100)
  assert.equal(signedStep(-49, 100), -3)
  assert.equal(signedStep(-50, 100), -4)
  assert.equal(signedStep(99, 100), 3)
})

test('the rest is read last, and ordered parts run from light to strong', () => {
  assert.deepEqual(restLast<{ key: string; kind?: 'rest' }>([{ key: 'rest', kind: 'rest' }, { key: 'a' }, { key: 'b' }]).map((item) => item.key), ['a', 'b', 'rest'])
  assert.deepEqual(orderedShades(4), ['s0', 's2', 's4', 's6'])
  assert.deepEqual(orderedShades(2), ['s0', 's6'])
  for (const count of [3, 5, 6, 7]) assert.equal(new Set(orderedShades(count)).size, count)
})
