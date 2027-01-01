import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeTone, formatAxisValue, formatInstrumentChange, formatInstrumentValue, formatSignedInstrumentValue } from '../lib/instruments/format'
import { formatInstrumentDate } from '../lib/instruments/format'
import { gapAt, gapsOf, heightAt, manyGaps, manyTimes, NAMED_GAPS, runsOf, stopAt, stopsOf, thin, timed, timeOf, timeTicks } from '../lib/instruments/series'

test('a line of two figures of a year has the two years under it, and no month', () => {
  const [from, to] = ['2024', '2025'].map(timeOf)
  assert.deepEqual(timeTicks(from, to, 8, true).map(({ label }) => label), ['2024', '2025'])
  assert.ok(timeTicks(from, to, 8).length > 2)
})

test('a gap breaks the line and stays a place to stop on', () => {
  const points = timed(['2025-08', '2025-09', '2025-11'].map((date, value) => ({ date, value })), 0)
  const gaps = [{ from: '2025-10', to: '2025-10', reason: 'Not published' }]
  assert.deepEqual(runsOf(points, gaps).map((run) => run.length), [2, 1])
  assert.deepEqual(stopsOf([points], gaps, 0).map((stop) => stop.gap?.reason ?? stop.date), ['2025-08', '2025-09', 'Not published', '2025-11'])
  // All of it is that place, also where the next value is nearer.
  const read = (day: string) => stopAt(stopsOf([points], gaps, 0), gaps, 0, timeOf(day))
  assert.deepEqual([read('2025-09-05'), read('2025-10-02'), read('2025-10-30'), read('2025-11-01')], [1, 2, 2, 3])
})

test('a gap that names a series breaks only that line', () => {
  const points = timed(['2025-08', '2025-09', '2025-11'].map((date, value) => ({ date, value })), 0)
  const gaps = [{ from: '2025-10', to: '2025-10', reason: 'Not published', series: 'core' }]
  assert.equal(runsOf(points, gapsOf(gaps, 'core')).length, 2)
  assert.equal(runsOf(points, gapsOf(gaps, 'headline')).length, 1)
  assert.equal(gapAt(gaps, timeOf('2025-10-31')), gaps[0])
  assert.equal(gapAt(gaps, timeOf('2025-11-01')), null)
})

test('many stretches without a figure are counted by the period, and a few are not', () => {
  const month = (at: number) => `${2016 + Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}`
  const of = (missing: readonly number[], reason = 'Not published') => missing.map((at) => ({ from: month(at), to: month(at), reason }))
  const line = (missing: readonly number[]) => timed(Array.from({ length: 24 }, (_, at) => at).filter((at) => !missing.includes(at)).map((at) => ({ date: month(at), value: at })), 0)
  const said = (missing: readonly number[], gaps: Parameters<typeof manyGaps>[0] = of(missing), from = timeOf('2016-01')) => manyGaps(gaps, line(missing), from, timeOf('2017-12'))
  const many = [2, 4, 6, 8, 10]
  assert.equal(many.length, NAMED_GAPS + 1)
  assert.equal(said(many), '5 of 24 months not published')
  assert.equal(said(many.slice(1)), null)
  // Seven months in a row, each sent by itself, are one stretch.
  assert.equal(said([2, 3, 4, 5, 6, 7, 8]), null)
  assert.equal(said([...many, 11, 12]), '7 of 24 months not published')
  assert.equal(said(many, of(many, 'No prices')), '5 of 24 months: no prices')
  assert.equal(said(many, [...of(many.slice(1)), ...of([2], 'No prices')]), '5 of 24 months without a figure: not published or no prices')
  // Only what is drawn counts: a stretch that began before is cut there.
  const long = [{ from: '2015-01', to: '2016-03', reason: 'Not published' }, ...of([4, 6, 8, 10])]
  assert.equal(said([0, 1, 2, 4, 6, 8, 10], long), '7 of 24 months not published')
  const years = [2001, 2003, 2005, 2007, 2009].map((year) => ({ from: `${year}`, to: `${year}`, reason: 'Not published' }))
  assert.equal(manyGaps(years, timed(['2000', '2010'].map((date) => ({ date, value: 1 })), 0), 0, timeOf('2010')), '5 of 11 years not published')
  const days = [3, 6, 10, 14, 20].map((at) => ({ from: `2026-01-${String(at).padStart(2, '0')}`, to: `2026-01-${String(at + 1).padStart(2, '0')}`, reason: 'No prices' }))
  assert.equal(manyGaps(days, timed([{ date: '2026-01-01', value: 1 }, { date: '2026-01-30', value: 1 }], 0), 0, timeOf('2026-01-30')), '5 stretches of days: no prices')
})

test('a line with one day a week counts its weeks, also where a holiday moves the day', () => {
  const day = (week: number) => new Date(Date.UTC(2025, 0, 7) + (week * 7 - (week === 9 ? 1 : 0)) * 86_400_000).toISOString().slice(0, 10)
  const without = [3, 4, 12, 20, 28, 36], points = timed(Array.from({ length: 52 }, (_, week) => week).filter((week) => !without.includes(week)).map((week) => ({ date: day(week), value: week })), 0)
  const gaps = [[3, 4], [12, 12], [20, 20], [28, 28], [36, 36]].map(([first, last], at) => ({ from: day(first), to: day(last), reason: at ? 'Not published' : 'Held back' }))
  assert.equal(manyGaps(gaps.slice(1).concat({ from: day(44), to: day(44), reason: 'Not published' }), points, points[0].time, points[points.length - 1].time), '5 of 52 weeks not published')
  assert.equal(manyGaps(gaps, points, points[0].time, points[points.length - 1].time), '6 of 52 weeks without a figure: held back or not published')
})

test('a week begins on Monday', () => {
  // Reports on a Monday and on the Sunday six days after it are of one week, and the next Monday is of another.
  const monday = (week: number, after = 0) => new Date(Date.UTC(2025, 0, 6) + (week * 7 + after) * 86_400_000).toISOString().slice(0, 10)
  const without = [2, 5, 8, 11, 14], points = timed(Array.from({ length: 20 }, (_, week) => week).filter((week) => !without.includes(week)).map((week) => ({ date: monday(week), value: week })), 0)
  const gaps = without.map((week) => ({ from: monday(week), to: monday(week, 6), reason: 'Not published' }))
  assert.equal(manyGaps(gaps, points, points[0].time, points[points.length - 1].time), '5 of 20 weeks not published')
})

test('a stretch without a figure that began before what is drawn is read where the drawing begins', () => {
  const points = timed(['2025-01', '2025-09', '2025-10'].map((date, value) => ({ date, value })), timeOf('2025-04')), gaps = [{ from: '2025-02', to: '2025-08', reason: 'Not published' }], from = timeOf('2025-04')
  const stops = stopsOf([points], gaps, from)
  assert.deepEqual(stops.map(({ time, gap }) => [time, gap?.reason ?? null]), [[from, 'Not published'], [timeOf('2025-09'), null], [timeOf('2025-10'), null]])
  assert.equal(stopAt(stops, gaps, from, timeOf('2025-08-30')), 0)
  // One that ended before is no place to stop on.
  assert.equal(stopsOf([points], [{ from: '2025-02', to: '2025-03', reason: 'Not published' }], from).length, 2)
})

test('thinning keeps the one day below zero', () => {
  const points = Array.from({ length: 1000 }, (_, index) => ({ time: index, date: String(index), value: index === 437 ? -35 : 20 }))
  const kept = thin(points, (time) => Math.floor(time / 100))
  assert.ok(kept.length <= 40)
  assert.ok(kept.some((point) => point.value === -35))
})

test('days and months sit on one time scale', () => {
  assert.equal(timeOf('2026-11'), timeOf('2026-11-01'))
})

test('a yield moves in points and a minus stands before the currency', () => {
  assert.equal(formatInstrumentChange({ value: 0.4, unit: 'points' }), '+0.40 pts')
  assert.equal(formatInstrumentChange({ value: -4.26, unit: 'percent' }), '\u22124.3%')
  assert.equal(formatInstrumentValue(-35.2, { kind: 'money', currency: 'USD' }), '\u2212$35.20')
  assert.equal(formatInstrumentValue(1.0431, { kind: 'rate', currency: 'USD' }), '1.0431 USD')
  assert.equal(formatAxisValue(100, { kind: 'money', currency: 'USD' }), '$100')
  assert.equal(formatAxisValue(1_400, { kind: 'money', currency: 'SEK' }), '1,400 kr')
  assert.equal(formatAxisValue(1.5, { kind: 'money', currency: 'USD' }), '$1.50')
  // A low price is written with its own decimals, down to the last one that counts.
  assert.deepEqual([0.025, 0.05, 0.125, 0.25, 1.25, 12].map((value) => formatAxisValue(value, { kind: 'percent' })), ['0.025%', '0.05%', '0.125%', '0.25%', '1.25%', '12%'])
  assert.deepEqual([0.0325, 0.03, 0, -0.001, 100].map((value) => formatAxisValue(value, { kind: 'money', currency: 'USD', decimals: 4 })), ['$0.0325', '$0.03', '$0', '−$0.001', '$100'])
})

test('digits are grouped, a rate keeps four decimals and a statistic its one', () => {
  const usd = { kind: 'money', currency: 'USD' } as const
  assert.equal(formatInstrumentValue(97123.45, usd), '$97,123.45')
  assert.equal(formatInstrumentValue(-2650.1, usd, true), '\u2212$2,650.10')
  assert.equal(formatInstrumentValue(70.13, usd), '$70.13')
  assert.equal(formatInstrumentValue(1234567, { kind: 'money', currency: 'JPY' }), '\u00a51,234,567')
  assert.equal(formatInstrumentValue(97123.45, { kind: 'money', currency: 'CHF' }), '97,123.45 CHF')
  assert.equal(formatInstrumentValue(1.0412, { kind: 'rate', currency: 'USD' }, true), '1.0412')
  assert.equal(formatInstrumentChange({ value: -0.1, unit: 'points', decimals: 1 }), '\u22120.1 pts')
})

test('a large amount keeps four digits that count and a thousands mark', () => {
  const yen = { kind: 'money-compact', currency: 'JPY' } as const, dollars = { kind: 'money-compact', currency: 'USD' } as const
  assert.deepEqual([1207.89e12, 766.54e12, 61.4e12].map((value) => formatInstrumentValue(value, yen)), ['¥1,208T', '¥766.5T', '¥61.4T'])
  assert.deepEqual([1.234e9, 12.345e9, 100e9, -6.48e12].map((value) => formatInstrumentValue(value, dollars)), ['$1.23B', '$12.35B', '$100B', '\u2212$6.48T'])
})

test('a part too small to round to a figure is not written as none', () => {
  const part = { kind: 'percent', part: true } as const
  assert.deepEqual([0.04, 0.05, 0, -0.04, 12.34].map((value) => formatInstrumentValue(value, part)), ['<0.1%', '0.1%', '0.0%', '>\u22120.1%', '12.3%'])
  assert.equal(formatInstrumentValue(0.004, { ...part, decimals: 2 }), '<0.01%')
  assert.equal(formatInstrumentValue(0.4, { ...part, decimals: 0 }), '<1%')
  assert.equal(formatInstrumentValue(0.04, { kind: 'percent' }), '0.0%')
})

test('a change sent with four decimals is written with the digits a reader needs', () => {
  const written = (value: number) => formatInstrumentChange({ value, unit: 'percent' })
  assert.deepEqual([4.9463, 0.4321, -0.0149].map(written), ['+4.9%', '+0.43%', '\u22120.01%'])
  // One that would be written "1.00%" has the one decimal of any other of that size.
  assert.deepEqual([0.9949, 0.9951, -0.9999, 1.0001].map(written), ['+0.99%', '+1.0%', '\u22121.0%', '+1.0%'])
  assert.deepEqual([0.0049, -0.0049].map(written), ['0.00%', '0.00%'])
})

test('a change is coloured by what is written: one written as zero has no direction', () => {
  const tone = (value: number) => changeTone(formatInstrumentChange({ value, unit: 'percent' }), 'price')
  assert.deepEqual([0.0039, -0.0049, 0, 0.0051, -0.0051, 12, -12].map(tone), [undefined, undefined, undefined, 'up', 'down', 'up', 'down'])
  // A place that writes one decimal colours by that one.
  assert.equal(changeTone(formatSignedInstrumentValue(-0.04, { kind: 'percent' }), 'price'), undefined)
  assert.equal(changeTone('+3.0%', 'neutral'), undefined)
})

test('a day stands on the line that is drawn: at its own point, between its neighbours, and nowhere else', () => {
  const points = timed([{ date: '1987-05-04', value: 100 }, { date: '1987-10-16', value: 200 }, { date: '1988-02-01', value: 50 }, { date: '1988-06-01', value: 60 }], 0)
  const runs = runsOf(points, [{ from: '1988-02-02', to: '1988-05-31', reason: 'None' }]), at = (date: string, on?: (value: number) => number) => heightAt(runs, timeOf(date), on)
  assert.deepEqual([at('1987-05-04'), at('1987-10-16'), at('1988-02-01'), at('1988-06-01')], [100, 200, 50, 60])
  // 108 days between the two, a quarter of them gone.
  assert.equal(at('1987-11-12'), 200 - 150 / 4)
  assert.ok(Math.abs(at('1987-11-12', Math.log)! - (Math.log(200) + Math.log(50 / 200) / 4)) < 1e-12, 'on the scale of the line')
  assert.deepEqual([at('1987-05-03'), at('1988-04-01'), at('1988-06-02')], [null, null, null])
  assert.equal(heightAt([], 0), null)
})

test('half a year is written, placed on the axis and kept whole in a gap', () => {
  assert.deepEqual(['2025-S2', '2026-S1'].map(formatInstrumentDate), ['H2 2025', 'H1 2026'])
  assert.equal(timeOf('2025-S2'), Date.UTC(2025, 6, 1))
  const gaps = [{ from: '2025-S1', to: '2025-S1', reason: 'Not published' }]
  assert.equal(gapAt(gaps, timeOf('2025-06-30')), gaps[0])
  assert.equal(gapAt(gaps, timeOf('2025-07-01')), null)
})

test('a scale of even percents is for a line that is ten times its lowest or more, and never for one at zero or under', () => {
  const of = (...lines: number[][]) => manyTimes(lines.map((values) => values.map((value, time) => ({ date: '', time, value }))))
  assert.deepEqual([of([1, 10]), of([1, 9.99]), of([10, 1]), of([5, 5])], [true, false, true, false])
  assert.deepEqual([of([0, 100]), of([-1, 100]), of([0.01, 100])], [false, false, true])
  // Of all the lines together.
  assert.deepEqual([of([1, 2], [5, 12]), of([1, 2], [-3, 12])], [true, false])
  assert.equal(of(), false)
})
