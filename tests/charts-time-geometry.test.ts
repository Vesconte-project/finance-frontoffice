import assert from 'node:assert/strict'
import test from 'node:test'
import { crossesBox, curveStretches, domainOf, everyNth, keepClear, marksApart, namesBeside, namesUnder, nearestOf, nearestPlace, niceTicks, pathOf, scaleOf, stepRuns, stackLane, stepInGrid, valuesBeside, strengthOf } from '../lib/instruments/charts-time-geometry'

const box = (left: number, top: number, key = '') => ({ key, left, top, right: left + 10, bottom: top + 10 })

test('a name covers no other mark and no other name, the first in the list wins', () => {
  const within = { left: 0, right: 200, top: 0, bottom: 200 }
  const mark = (key: string, x: number, y: number) => ({ key, label: key, x, y, reach: 5, wide: 40, r: 5 })
  const alone = namesBeside([mark('a', 100, 100)], [mark('a', 100, 100)], [], within)
  assert.equal(alone[0].left, 110)
  const blocked = [mark('a', 100, 100), mark('b', 125, 100)]
  assert.ok(namesBeside(blocked, blocked, [], within)[0].right <= 90, 'a dot on the right sends the name to the left')
  const crowd = Array.from({ length: 49 }, (_, at) => mark(`${at}`, 70 + (at % 7) * 10, 70 + Math.floor(at / 7) * 10))
  assert.ok(!namesBeside([crowd[24]], crowd, [], within).length, 'no room, no name')
})

test('a scale is straight, and an empty domain sits in the middle', () => {
  assert.equal(scaleOf(0, 10, 100, 200)(2.5), 125)
  assert.equal(scaleOf(0, 10, 200, 100)(10), 100)
  assert.equal(scaleOf(3, 3, 0, 80)(3), 40)
})

test('a domain ignores what is not a number and never collapses', () => {
  assert.deepEqual(domainOf([0, 10, Number.NaN], 0.1), [-1, 11])
  assert.deepEqual(domainOf([]), [0, 1])
  assert.deepEqual(domainOf([2, 2.5], 0, 1), [1.75, 2.75])
  assert.deepEqual(domainOf([2, 5], 0, 1), [2, 5])
  const [low, high] = domainOf([5, 5])
  assert.ok(low < 5 && high > 5)
})

test('ticks are round, inside the domain and never over the limit', () => {
  assert.deepEqual(niceTicks(0, 10, 5), [0, 2.5, 5, 7.5, 10])
  assert.deepEqual(niceTicks(-0.31, 0.31, 3), [-0.2, 0, 0.2])
  for (const [from, to] of [[0.001, 0.0042], [-7, 93], [12_345, 98_765]]) {
    const ticks = niceTicks(from, to, 5)
    assert.ok(ticks.length > 1 && ticks.length <= 5)
    assert.ok(ticks.every((tick) => tick >= from && tick <= to))
  }
  assert.deepEqual(niceTicks(4, 4, 5), [])
})

test('strength stops at the end of the scale', () => {
  assert.equal(strengthOf(-4, 8), 0.5)
  assert.equal(strengthOf(27, 8), 1)
  assert.equal(strengthOf(3, 0), 0)
})

test('the first label wins its place and none leaves the frame', () => {
  const kept = keepClear([box(0, 0, 'a'), box(5, 5, 'b'), box(20, 0, 'c'), box(95, 0, 'd')], [box(20, 5)], { left: 0, top: 0, right: 100, bottom: 100 })
  assert.deepEqual(kept.map((item) => item.key), ['a'])
})

test('a line passes through a label between two of its points, or misses it', () => {
  const label = { left: 10, right: 50, top: 10, bottom: 20 }, line = (...at: [number, number][]) => at.map(([x, y]) => ({ x, y }))
  for (const through of [line([0, 0], [60, 30]), line([0, 15], [60, 15]), line([30, 0], [30, 40]), line([20, 12]), line([0, 40], [45, 40], [45, 12])]) assert.ok(crossesBox(through, label), JSON.stringify(through))
  for (const past of [line([0, 0], [60, 5]), line([0, 15], [9, 15]), line([60, 0], [60, 40]), line([0, 18], [20, 40]), line([5, 5]), []]) assert.ok(!crossesBox(past, label), JSON.stringify(past))
})

test('a term without a value is crossed by a dashed stretch, never at the ends', () => {
  const [a, b, c] = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 3, y: 3 }]
  assert.deepEqual(curveStretches([null, a, b, null, c, null]).map((stretch) => [stretch.dashed, stretch.points.length]), [[false, 2], [true, 2], [false, 1]])
})

test('a line comes to an estimate dashed, and only a stretch without a value is said to be across one', () => {
  const [a, b, c, d] = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2, open: true }, { x: 3, y: 3, open: true }], across = (points: Parameters<typeof curveStretches>[0]) => curveStretches(points).map((stretch) => [stretch.dashed, stretch.across ?? false, stretch.points.map(({ x }) => x)])
  assert.deepEqual(across([a, b, c, d]), [[false, false, [0, 1]], [true, false, [1, 2]], [false, false, [2]], [true, false, [2, 3]], [false, false, [3]]])
  assert.deepEqual(across([a, null, c]), [[false, false, [0]], [true, true, [0, 2]], [false, false, [2]]])
  assert.deepEqual(across([c]), [[false, false, [2]]])
})

test('nothing joins a line to what was counted another way, also when the year of the change has no value', () => {
  const [a, b, c] = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 3, y: 3 }], places = (points: Parameters<typeof curveStretches>[0]) => curveStretches(points).map((stretch) => [stretch.dashed, stretch.points.map(({ x }) => x)])
  assert.deepEqual(places([a, b, { ...c, apart: true }]), [[false, [0, 1]], [false, [3]]])
  assert.deepEqual(places([a, b, { apart: true }, c]), [[false, [0, 1]], [false, [3]]])
  assert.deepEqual(places([a, b, { apart: true }, null, c]), [[false, [0, 1]], [false, [3]]])
  assert.deepEqual(places([a, b, null, { ...c, apart: true }]), [[false, [0, 1]], [false, [3]]])
})

test('a stepped path holds its value until the next date', () => {
  assert.equal(pathOf([{ x: 0, y: 5 }, { x: 10, y: 8 }], true), 'M0.0 5.0H10.0V8.0')
  assert.equal(pathOf([{ x: 0, y: 5 }, { x: 10, y: 8 }]), 'M0.0 5.0L10.0 8.0')
})

test('the nearest place answers only within reach', () => {
  const places = [{ x: 0, y: 0 }, { x: 30, y: 40 }]
  assert.equal(nearestPlace(places, 28, 38), 1)
  assert.equal(nearestPlace(places, 200, 200, 44), -1)
  assert.equal(nearestOf([1, 5, 30], 16), 1)
})

test('fewer columns keep the last day and an even step', () => {
  assert.deepEqual(everyNth([1, 2, 3, 4, 5, 6, 7], 3), [1, 4, 7])
  assert.deepEqual(everyNth([1, 2], 3), [1, 2])
})

test('events of a lane share rows, titles give way and no mark is lost', () => {
  const places = stackLane([{ key: 'a', x: 10, width: 80 }, { key: 'b', x: 20, width: 80 }, { key: 'c', x: 40, width: 80 }, { key: 'd', x: 290, width: 80 }], { mark: 14, gap: 6, rows: 2, end: 300 })
  assert.deepEqual(places.map((place) => place.key), ['a', 'b', 'c', 'd'])
  assert.equal(places[0].row !== places[1].row, true)
  assert.deepEqual([places[3].labelled, places[3].before], [true, true], 'a title that would pass the edge stands before its mark')
  assert.ok(places.every((place) => place.row >= 0 && place.row < 2))
})

test('a major event takes the title of a lesser one, never the other way', () => {
  const line = { mark: 14, gap: 6, rows: 1, end: 400 }
  const named = (events: Parameters<typeof stackLane>[0]) => stackLane(events, line).filter((place) => place.labelled).map((place) => place.key)
  assert.deepEqual(named([{ key: 'small', x: 10, width: 80 }, { key: 'rates', x: 40, width: 80, major: true }]), ['rates'])
  assert.deepEqual(named([{ key: 'small', x: 10, width: 80 }, { key: 'other', x: 40, width: 80 }]), ['other'], 'room that is free is used')
  assert.deepEqual(named([{ key: 'long', x: 200, width: 400 }]), [], 'and a title without room waits')
})

test('a title stands wherever its row has room, and not across today', () => {
  const line = { mark: 14, gap: 6, rows: 1, end: 400 }
  const placed = stackLane([{ key: 'first', x: 200, width: 150, major: true }, { key: 'second', x: 260, width: 90 }], line)
  assert.deepEqual(placed.map(({ labelled, before }) => [labelled, Boolean(before)]), [[true, true], [true, false]])
  const [past, coming] = stackLane([{ key: 'past', x: 180, width: 80 }, { key: 'coming', x: 220, width: 80 }], { ...line, line: 200 })
  assert.ok(past.labelled && past.before && coming.labelled && !coming.before)
  // No room before it: it is still named, across the line.
  assert.deepEqual(stackLane([{ key: 'past', x: 40, width: 80 }], { ...line, line: 60 }).map(({ labelled, before }) => [labelled, Boolean(before)]), [[true, false]])
})

test('arrow keys skip cells that do not exist and stop at the edge', () => {
  const exists = (r: number, c: number) => c >= r
  assert.deepEqual(stepInGrid({ r: 0, c: 1 }, 'ArrowDown', exists, 3, 3), { r: 1, c: 1 })
  assert.deepEqual(stepInGrid({ r: 1, c: 1 }, 'ArrowLeft', exists, 3, 3), { r: 1, c: 1 })
  assert.deepEqual(stepInGrid({ r: 2, c: 2 }, 'Home', exists, 3, 3), { r: 2, c: 2 })
  assert.equal(stepInGrid({ r: 0, c: 0 }, 'a', exists, 3, 3), null)
})

test('a value stands beside its mark, clear of lines, other marks and values, or is left out', () => {
  const within = { left: 0, right: 200, top: 0, bottom: 100 }, mark = { key: 'a', x: 50, y: 50, reach: 10, wide: 20 }, at = (lines: Parameters<typeof valuesBeside>[1], taken: Parameters<typeof valuesBeside>[2] = [], room = within) => valuesBeside([mark], lines, taken, room).map(({ left, top }) => [left, top])
  assert.deepEqual(at([]), [[62, 44]])
  // A line that goes down on the right leaves room above it, one that goes up below it.
  assert.deepEqual(at([[{ x: 50, y: 50 }, { x: 150, y: 90 }]]), [[62, 36]])
  assert.deepEqual(at([[{ x: 50, y: 50 }, { x: 150, y: 10 }]]), [[62, 52]])
  // With another mark on the right it goes to the left.
  assert.deepEqual(at([], [{ left: 70, right: 80, top: 0, bottom: 100 }]), [[18, 44]])
  assert.deepEqual(at([], [], { ...within, left: 40, right: 70 }), [])
  assert.equal(valuesBeside([mark, { ...mark, key: 'b' }], [], [], within).map(({ left }) => left).join(), '62,18')
})

test('two values never read as one', () => {
  const within = { left: 0, right: 200, top: 0, bottom: 100 }, of = (key: string, x: number) => ({ key, x, y: 50, reach: 5, wide: 20 })
  assert.deepEqual(valuesBeside([of('a', 50), of('b', 76)], [], [], within).map(({ left }) => left), [57, 83])
  // Any nearer they would run together, so the second is left to the reading.
  assert.deepEqual(valuesBeside([of('a', 50), of('b', 73)], [], [], within).map(({ key }) => key), ['a'])
})

test('the first name and the last are always there, and so is the last before one that stands apart', () => {
  const names = Array.from({ length: 10 }, (_, index) => ({ key: index, x: 10 + index * 20, wide: 40 })), keys = (ends: number[], width = 200) => namesUnder(names, ends, 0, width).map(({ key }) => key)
  assert.deepEqual(keys([9]), [0, 3, 6, 9])
  // The last one goes before one nearer the first.
  assert.deepEqual(namesUnder(names.slice(0, 9), [8], 0, 180).map(({ key }) => key), [0, 3, 8])
  assert.deepEqual(keys([9, 8]).filter((key) => key > 7), [9])
  assert.deepEqual(namesUnder(names.map((one) => ({ ...one, wide: 12 })), [9, 8], 0, 200).length, 10)
  const placed = namesUnder(names, [9], 0, 200)
  assert.deepEqual([placed[0].x, placed.at(-1)!.x], [20, 180])
})

test('a step runs to its own end, and one without a value leaves its years empty', () => {
  const step = (from: number, to: number, y: number | null) => ({ from, to, y })
  assert.deepEqual(stepRuns([step(0, 1, 5), step(1, 3, 6), step(3, 7, 7)]), [[{ x: 0, y: 5 }, { x: 1, y: 6 }, { x: 3, y: 7 }, { x: 7, y: 7 }]])
  assert.deepEqual(stepRuns([step(0, 1, 5), step(1, 3, null), step(3, 7, 7), step(7, 9, null)]), [[{ x: 0, y: 5 }, { x: 1, y: 5 }], [{ x: 3, y: 7 }, { x: 7, y: 7 }]])
  assert.deepEqual(stepRuns([step(0, 1, null)]), [])
})

test('marks that would run into each other are one, each meeting is in exactly one, and those with room keep their own', () => {
  assert.deepEqual(marksApart([0, 1, 2, 3, 3.5, 9, 12], 3), [[0, 1, 2], [3, 4], [5], [6]])
  assert.deepEqual([marksApart([], 3), marksApart([4, 8, 12], 3)], [[], [[0], [1], [2]]])
})
