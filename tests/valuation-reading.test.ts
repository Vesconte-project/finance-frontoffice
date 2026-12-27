import assert from 'node:assert/strict'
import test from 'node:test'
import { formatMultiple, highestPoint, lineGeometry, multipleReading, timePositions, timeTicks } from '../lib/valuation-reading'

test('a multiple is one reported value per day, oldest first, latest revision winning', () => {
  const reading = multipleReading([
    { value: 30, observationDate: '2026-09-02', knownAt: '2026-09-02T20:00:00Z' },
    { value: 31, observationDate: '2026-09-02', knownAt: '2026-09-03T08:00:00Z' },
    { value: 29, observationDate: '2026-09-01', knownAt: '2026-09-01T20:00:00Z' },
    { value: null, observationDate: '2026-08-31', knownAt: '2026-09-03T20:00:00Z' },
    { value: 28, observationDate: 'bad', knownAt: null },
  ], '2026-09-03')
  assert.deepEqual(reading.points, [{ date: '2026-09-01', value: 29 }, { date: '2026-09-02', value: 31 }])
  assert.deepEqual(reading.now, { state: 'value', point: { date: '2026-09-02', value: 31 } })
})

test('the highest point is a reported observation; ties keep the latest', () => {
  const points = [{ date: '2026-01-01', value: 20 }, { date: '2026-02-01', value: 25 }, { date: '2026-03-01', value: 25 }, { date: '2026-04-01', value: 22 }]
  assert.deepEqual(highestPoint(points), { index: 2, point: points[2] })
  assert.equal(highestPoint([]), null)
})

test('time places observations by date, and names years or months without crowding', () => {
  assert.deepEqual(timePositions(['2026-01-01', '2026-01-11', '2026-01-31']), [0, 1 / 3, 1])
  const months = timeTicks(['2026-06-29', '2026-09-04'], 8)
  assert.deepEqual(months.map((tick) => tick.label), ['Jul', 'Aug', 'Sep'])
  const years = timeTicks(['2016-03-01', '2026-03-01'], 5)
  assert.ok(years.length <= 5)
  assert.equal(years.at(-1)!.label, '2026')
  assert.ok(years.every((tick) => tick.position >= 0 && tick.position <= 1))
  assert.equal(timeTicks(['2026-01-01'], 4).length, 0)
  const january = timeTicks(['2025-11-15', '2026-02-10'], 8)
  assert.ok(january.some((tick) => tick.label === 'Jan 2026'), 'a new year is named on its January')
})

test('the line stays inside its box and multiples are written plainly', () => {
  const box = { width: 640, height: 260 }
  const geometry = lineGeometry([{ date: '2026-01-01', value: 20 }, { date: '2026-02-01', value: 30 }, { date: '2026-03-01', value: 25 }], box)
  assert.ok(geometry.xs.every((x) => x >= 0 && x <= box.width))
  assert.ok(geometry.ys.every((y) => y >= 34 - 1e-9 && y <= box.height - 30 + 1e-9))
  assert.ok(geometry.ys[1] < geometry.ys[2] && geometry.ys[2] < geometry.ys[0], 'higher values sit higher')
  const flat = lineGeometry([{ date: '2026-01-01', value: 20 }, { date: '2026-02-01', value: 20 }], box)
  assert.ok(flat.ys.every((y) => Number.isFinite(y)))
  assert.equal(formatMultiple(27.04), '27×')
  assert.equal(formatMultiple(6.48), '6.48×')
  assert.equal(formatMultiple(-12.3), '−12.3×')
})

const observed = (observationDate: string, value: number | null, emptyReason?: string, knownAt = observationDate) =>
  ({ value, observationDate, knownAt, dataQualityFlags: emptyReason ? { emptyReason } : {} })
const past = [observed('2026-08-31', 28), observed('2026-09-01', 30)]
const pastPoints = [{ date: '2026-08-31', value: 28 }, { date: '2026-09-01', value: 30 }]

test('a newest day without a value has no value of now, says why, and keeps the past', () => {
  assert.deepEqual(multipleReading([...past, observed('2026-09-02', null, 'not_in_reply')], '2026-09-02'), {
    points: pastPoints, now: { state: 'unavailable', reason: 'Our source gives no figure now' },
  })
  // The newest revision of the newest day decides, whichever comes first.
  const revised = [observed('2026-09-02', null, 'replies_disagree', '2026-09-03'), observed('2026-09-02', 31), ...past]
  assert.deepEqual(multipleReading(revised, '2026-09-03'), { points: pastPoints, now: { state: 'unavailable', reason: 'Our sources do not agree on this figure' } })
  // Without a reason there is still no value of now, and nothing is made up for it.
  for (const flags of [undefined, null, {}, 'text', { emptyReason: 4 }]) {
    assert.deepEqual(multipleReading([...past, { value: null, observationDate: '2026-09-02', knownAt: null, dataQualityFlags: flags }], '2026-09-02').now, { state: 'unavailable', reason: null })
  }
  assert.deepEqual(multipleReading([observed('2026-09-02', null, 'a_code_added_later')], '2026-09-02'), { points: [], now: { state: 'unavailable', reason: 'The figure could not be verified' } })
})

test('a newest day more than thirty days old does not speak for now, and the past stays', () => {
  assert.equal(multipleReading(past, '2026-10-01').now.state, 'value', 'thirty days')
  const late = { points: pastPoints, now: { state: 'unavailable', reason: 'No figure from our source for a month' } }
  assert.deepEqual(multipleReading(past, '2026-10-02'), late, 'thirty-one days')
  assert.deepEqual(multipleReading([...past, observed('2026-09-02', null, 'not_in_reply')], '2026-10-03'), {
    points: pastPoints, now: { state: 'unavailable', reason: 'No figure from our source for a month' },
  }, 'the silence is the later reason')
})

test('a multiple that was never observed is neither old nor empty', () => {
  assert.deepEqual(multipleReading([], '2026-09-02'), { points: [], now: { state: 'never' } })
})
