import assert from 'node:assert/strict'
import test from 'node:test'
import { AVERAGE_PERIODS, buildTechnicalReadings, hasAverages, historyStart, missingCause, technicalBars, technicalHistory, usualRange } from '../lib/technical-readings'
import type { OhlcPoint } from '../lib/ohlc-data'

const DAY = 86_400_000

function bars(count: number, close = (index: number) => 100 + Math.sin(index / 5) * 6 + index * 0.1): OhlcPoint[] {
  return Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.UTC(2026, 0, 1) + index * DAY).toISOString().slice(0, 10),
    open: close(index), high: close(index) + 1 + (index % 3) * 0.3, low: close(index) - 1 - (index % 4) * 0.2, close: close(index), volume: 1_000 + index, price_basis: 'adjusted' as const,
  }))
}

const near = (actual: number | null, expected: number) => assert.ok(actual !== null && Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`)

test('each reading is the value its name says', () => {
  // Expected values come from the textbook definitions, worked out apart from this code.
  const readings = buildTechnicalReadings(bars(300), '1D')
  const at = (period: number) => readings.averages.find((row) => row.period === period)!
  near(readings.rsi14, 44.46428079945515)
  near(readings.adx14, 33.724017162244195)
  near(readings.stochastic14, 17.948583265481233)
  near(readings.middle26, 128.22935242417776)
  near(readings.change10, -5.353539881242426)
  near(readings.macd, 1.2759845047421834)
  near(readings.macdAverage9, 1.8637633627216197)
  near(readings.cci20, -61.679544227842065)
  near(readings.hull9, 129.6657632907444)
  near(readings.volumeWeighted20, 131.62389306830278)
  // Day 300 has the lowest RSI of its 14, day 280 one between the ends.
  near(readings.stochasticRsi14, 0)
  near(buildTechnicalReadings(bars(280), '1D').stochasticRsi14, 69.54296205587892)
  near(at(50).simple, 128.5991362344279)
  near(at(200).simple, 120.17165989295994)
  near(at(50).exponential ?? null, 128.5327628127288)
  for (const value of [readings.rsi14, readings.stochastic14, readings.stochasticRsi14, readings.adx14]) assert.ok(value !== null && value >= 0 && value <= 100)
})

test('the readings are values only: numbers or nothing, never a word', () => {
  const values = (['1D', '1W', '1M'] as const).flatMap((timeframe) => {
    const { averages, ...rest } = buildTechnicalReadings(bars(900), timeframe)
    return [...averages.flatMap((row) => Object.values(row)), ...Object.values(rest)]
  })
  assert.ok(values.every((value) => value === null || typeof value === 'number'))
})

test('a reading the bars cannot give is missing, never a middle or an end of its scale', () => {
  const short = buildTechnicalReadings(bars(86), '1D')
  assert.deepEqual(short.averages.filter((row) => row.simple === null).map((row) => row.period), [100, 150, 200])
  assert.equal(buildTechnicalReadings(bars(3), '1D').rsi14, null)
  // A price that never moved has no gains, no losses, no direction and no range to sit in. Its averages can be a rounding away from it.
  for (const price of [10, 0.0312, 78.4, 4886.01]) {
    const { rsi14, stochastic14, stochasticRsi14, adx14, cci20 } = buildTechnicalReadings(bars(60, () => price).map((bar) => ({ ...bar, high: price, low: price })), '1D')
    assert.deepEqual([rsi14, stochastic14, stochasticRsi14, adx14, cci20], [null, null, null, null, null], `${price}`)
  }
  // One that stopped keeps its RSI, which then has no range of its own.
  const stopped = buildTechnicalReadings(bars(120, (index) => 100 + Math.sin(Math.min(index, 90) / 5) * 6), '1D')
  assert.ok(stopped.rsi14 !== null && stopped.stochasticRsi14 === null)
})

test('the directional index is 0 only for a price that moved without a direction', () => {
  // Each day reaches as far as the day before, both ways.
  assert.equal(buildTechnicalReadings(bars(60, () => 10).map((bar) => ({ ...bar, high: 11, low: 9 })), '1D').adx14, 0)
  // Still for 40 days, then moving: the index starts with the moves.
  const late = technicalHistory(bars(100, (index) => 100 + Math.max(0, index - 40)).map((bar) => ({ ...bar, high: bar.close, low: bar.close })), '1D').adx14
  assert.deepEqual([late.findIndex((value) => value !== null), late.at(-1)], [41 + 13, 100])
})

test('a missing reading says why: too few bars, no volume, or a close that did not change', () => {
  const keys = ['close', 'volumeWeighted20', 'hull9', 'middle26', 'rsi14', 'stochastic14', 'stochasticRsi14', 'adx14', 'change10', 'macd', 'macdAverage9', 'cci20'] as const
  for (let count = 1; count <= 40; count += 1) {
    const history = technicalHistory(bars(count), '1D')
    // Too few bars exactly where a price that moves, with its volume, has no value.
    for (const key of keys) assert.equal(missingCause(history, key) === 'bars', history[key].at(-1) === null, `${key}, ${count} bars`)
  }
  const still = technicalHistory(bars(60, () => 10).map((bar) => ({ ...bar, high: 10, low: 10 })), '1D')
  for (const key of ['rsi14', 'stochastic14', 'stochasticRsi14', 'adx14', 'cci20'] as const) assert.equal(missingCause(still, key), 'still', key)
  const quiet = technicalHistory(bars(60).map((bar, index) => ({ ...bar, volume: index === 54 ? null : bar.volume })), '1D')
  assert.deepEqual([quiet.volumeWeighted20.at(-1), missingCause(quiet, 'volumeWeighted20')], [null, 'volume'])
  // A close that rises every day has an RSI of 100 every day: the reading is missing and none of these is the reason.
  const rising = technicalHistory(bars(60, (index) => 100 + index), '1D')
  assert.deepEqual([rising.stochasticRsi14.at(-1), missingCause(rising, 'stochasticRsi14')], [null, null])
})

test('a close at the end of its day never passes the end of the scale', () => {
  // The page rounds a close to four decimals and leaves the high and the low as they came.
  const cheap = (high: boolean) => bars(60, (index) => 0.02 + index * 0.00003 * (high ? 1 : -1)).map((bar) => ({ ...bar, high: bar.close + (high ? 0 : 0.001), low: bar.close - (high ? 0.001 : 0), close: Number(bar.close.toFixed(4)) }))
  for (const rows of [cheap(true), cheap(false)]) for (const timeframe of ['1D', '1W'] as const) {
    const values = technicalHistory(rows, timeframe).stochastic14.filter((value) => value !== null)
    assert.ok(values.every((value) => value >= 0 && value <= 100), `${timeframe}: ${Math.min(...values)} to ${Math.max(...values)}`)
  }
})

test('an exponential average waits until it does not depend on where the bars start', () => {
  const at = (count: number, period: number) => buildTechnicalReadings(bars(count), '1D').averages.find((row) => row.period === period)!
  assert.equal(at(150, 100).exponential, null)
  assert.ok(typeof at(252, 100).exponential === 'number' && typeof at(150, 100).simple === 'number')
})

test('days offer no exponential average that a year of prices can never give', () => {
  const year = buildTechnicalReadings(bars(252), '1D').averages
  assert.deepEqual(year.filter((row) => !('exponential' in row)).map((row) => row.period), [150, 200])
  assert.ok(year.every((row) => row.simple !== null && row.exponential !== null))
  for (const timeframe of ['1W', '1M'] as const) assert.ok(buildTechnicalReadings(bars(9_000), timeframe).averages.every((row) => typeof row.exponential === 'number'), timeframe)
})

test('the board needs three averages', () => {
  assert.ok(!hasAverages(buildTechnicalReadings(bars(29), '1D')))
  assert.ok(hasAverages(buildTechnicalReadings(bars(30), '1D')))
})

test('the averages beside the price keep 50 and 200 days, 20 and 40 weeks, 10 and 20 months', () => {
  for (const [timeframe, periods] of [['1D', [50, 200]], ['1W', [20, 40]], ['1M', [10, 20]]] as const) {
    for (const period of periods) assert.ok(AVERAGE_PERIODS[timeframe].includes(period), `${timeframe} ${period}`)
  }
})

test('days are read from daily bars only: the complete history arrives as weekly bars', () => {
  const daily = bars(10)
  const weekly = [{ ...daily[0], date: '2025-12-15' }, { ...daily[0], date: '2025-12-29' }, { ...daily[7], date: '2026-01-05' }]
  const complete = { rows: weekly, resolution: 'weekly' as const }
  const year = { rows: daily, resolution: 'daily' as const }
  assert.equal(technicalBars('1D', complete, year).rows, daily)
  assert.deepEqual(technicalBars('1D', complete, { rows: [], resolution: null }).rows, [])
  assert.equal(technicalBars('1D', { rows: daily, resolution: 'daily' }, { rows: [], resolution: null }).rows, daily)
  // Weeks and months end on the daily year, so the last day is the last close and not a week's first day.
  const months = technicalBars('1M', complete, year)
  assert.deepEqual(months.rows.map((bar) => bar.date), ['2025-12-15', '2025-12-29', ...daily.map((bar) => bar.date)])
  assert.equal(technicalBars('1W', complete, { rows: [], resolution: null }).rows, weekly)
})

test('the page knows whether its bars start in the middle of the history', () => {
  const span = (from: string, to: string) => ({ rows: bars(2_000).map((bar, index) => ({ ...bar, date: new Date(Date.UTC(2022, 0, 1) + index * DAY).toISOString().slice(0, 10) })).filter((bar) => bar.date >= from && bar.date <= to), resolution: 'daily' as const })
  const since = (from: string) => ({ ...span(from, '2026-12-18'), resolution: 'weekly' as const })
  const midway = (complete: Parameters<typeof technicalBars>[1], year: Parameters<typeof technicalBars>[2]) => (['1D', '1W', '1M'] as const).map((timeframe) => technicalBars(timeframe, complete, year).midway)
  const full = span('2025-12-22', '2026-12-18'), stale = span('2025-12-22', '2026-12-01'), listed = span('2026-08-03', '2026-12-18')
  // Days always start a year back; weeks and months only until the complete history is here.
  assert.deepEqual(midway(since('2022-01-03'), full), [true, false, false])
  assert.deepEqual(midway(null, full), [true, true, true])
  // Prices that stopped three weeks ago span under a year, and the company is as old as before.
  assert.deepEqual(midway(since('2022-01-03'), stale), [true, false, false])
  assert.deepEqual(midway(null, stale), [true, true, true])
  // One that came back this month after years away.
  assert.deepEqual(midway(since('2022-01-03'), span('2026-11-30', '2026-12-18')), [true, false, false])
  // A company listed in August, before and after its complete history, whose first week is dated by its Monday.
  assert.deepEqual([midway(null, listed), midway(since('2026-08-01'), listed)], [[false, false, false], [false, false, false]])
  // One listed eleven and a half months ago: the complete history says so.
  assert.deepEqual(midway(since('2026-01-05'), span('2026-01-07', '2026-12-18')), [false, false, false])
  assert.deepEqual(midway(null, { rows: [], resolution: null }), [false, false, false])
})

/** Days 60, 150 and 240 of `bars(300)`. Expected values come from the closed forms of the definitions, worked out apart from this code. */
const PAST_DAYS = [60, 150, 240] as const
const PAST = {
  rsi14: [51.220701909597665, 30.256846468334814, 32.03105682153034],
  stochastic14: [57.09130472259656, 11.446429858425772, 8.44640796376829],
  stochasticRsi14: [100, 2.9054556999432615, 0],
  adx14: [26.80132569888623, 34.439101438046706, 31.786497533073046],
  change10: [1.0446891573336075, -6.553624474404387, -9.020258053834851],
  macd: [-1.0546659858531058, -1.1737593206086814, -0.1677249034412398],
  macdAverage9: [-0.961795725770783, -0.20825536102733747, 0.9444705508361431],
  cci20: [-12.286854534652877, -100.61123962477143, -158.47170314685286],
  hull9: [101.95468727704633, 108.26087020735997, 119.14539272074232],
  volumeWeighted20: [103.32578484484037, 114.50430698314162, 125.37554480846707],
  middle26: [104.6222210503872, 114.3219584424561, 122.56958796462911],
} as const

test('each history holds the value its name says on past days too', () => {
  const history = technicalHistory(bars(300), '1D')
  for (const [key, expected] of Object.entries(PAST)) PAST_DAYS.forEach((day, index) => near(history[key as keyof typeof PAST][day], expected[index]))
  const at = (period: number) => history.averages.find((row) => row.period === period)!
  PAST_DAYS.forEach((day, index) => {
    near(at(50).simple[day], [102.70976898533587, 112.58773175467894, 122.44006083075587][index])
    near(at(20).exponential![day], [102.38794218141821, 112.2822593185173, 123.40498676172356][index])
  })
})

test('a past day reads what the page would have shown on that day, and nothing later', () => {
  for (const timeframe of ['1D', '1W', '1M'] as const) {
    const rows = bars(1_500), { dates, averages, ...history } = technicalHistory(rows, timeframe)
    for (const back of [1, 7, 20]) {
      const index = dates.length - 1 - back
      // The last day that belongs to that bar.
      const next = timeframe === '1D' ? rows.length - back : rows.findIndex((row) => row.date >= (timeframe === '1W' ? dates[index + 1] : `${dates[index + 1]}-01`))
      const then = buildTechnicalReadings(rows.slice(0, next), timeframe)
      for (const [key, series] of Object.entries(history)) assert.ok(Object.is(series[index], then[key as keyof typeof history]), `${timeframe} ${key}, ${back} back`)
      averages.forEach((row, line) => assert.deepEqual([row.simple[index], row.exponential?.[index]], [then.averages[line].simple, then.averages[line].exponential], `${timeframe} ${row.period}, ${back} back`))
    }
  }
})

/** A price that turns, runs and rests, by weekday: `count` sessions up to Dec 18, 2026. */
function sessions(count: number, turn: number): OhlcPoint[] {
  const rows: OhlcPoint[] = []
  for (let time = Date.UTC(2026, 11, 18), index = count - 1; index >= 0; time -= DAY) {
    if ([0, 6].includes(new Date(time).getUTCDay())) continue
    const close = 100 + 18 * Math.sin((index + turn) / 41) + 7 * Math.sin((index + turn) / 11) + 2.5 * Math.sin(index * 1.7) + index * 0.02
    rows.unshift({ date: new Date(time).toISOString().slice(0, 10), open: close, high: close + 1 + (index % 5) * 0.3, low: close - 1 - (index % 3) * 0.4, close, volume: 1_000 + index, price_basis: 'adjusted' as const })
    index -= 1
  }
  return rows
}

test('a year of prices draws the history that a longer one draws, or leaves the day out', () => {
  // The furthest a day may be from the reading with all the prices before it, in points of 100 or in the price's currency.
  const furthest = { rsi14: 3, stochasticRsi14: 6, adx14: 3, macd: 0.3, macdAverage9: 0.3 } as const
  for (const turn of [0, 30, 60, 90, 120, 150, 180, 210]) {
    const all = sessions(1_200, turn), year = all.filter((row) => row.date >= '2025-12-18')
    const long = technicalHistory(all, '1D'), short = technicalHistory(year, '1D', true), skipped = all.length - year.length
    for (const [key, limit] of Object.entries(furthest)) {
      const series = short[key as keyof typeof furthest], whole = long[key as keyof typeof furthest]
      const known = series.flatMap((value, day) => (value === null ? [] : [Math.abs(value - whole[day + skipped]!)]))
      assert.ok(Math.max(...known) <= limit, `${key}, ${turn}: ${Math.max(...known)}`)
      // The section still has most of the year to draw, and today's value.
      assert.ok(known.length > year.length * 0.6 && series.at(-1) !== null, `${key}: ${known.length} of ${year.length} days`)
    }
    // What reads a fixed number of days is right from its first one.
    assert.equal(short.stochastic14.findIndex((value) => value !== null), 13)
  }
})

test('a company listed this year keeps every reading: nothing comes before its first price', () => {
  const { rsi14, adx14, macd } = technicalHistory(sessions(200, 0), '1D')
  assert.deepEqual([rsi14, adx14, macd].map((series) => series.findIndex((value) => value !== null)), [14, 27, 25])
})

test('the usual range is where a reading stood on 8 days in 10', () => {
  const { rsi14 } = technicalHistory(bars(300), '1D'), known = rsi14.filter((value) => value !== null)
  const range = usualRange(rsi14)!
  near(range.low, 30.73420056516936)
  near(range.high, 79.97397597179753)
  const within = known.filter((value) => value >= range.low && value <= range.high).length / known.length
  assert.ok(within > 0.78 && within < 0.82, `${within}`)
  // Too few values to leave a tenth out at each end.
  assert.equal(usualRange(rsi14.slice(0, 50)), null)
})

test('a history is drawn over the past year of days, 5 years of weeks and 10 years of months', () => {
  const rows = bars(5_000)
  for (const [timeframe, first] of [['1D', '2038-09-09'], ['1W', '2034-09-11'], ['1M', '2029-09']] as const) {
    const history = technicalHistory(rows, timeframe)
    assert.equal(history.dates[historyStart(history, timeframe)], first, timeframe)
  }
  assert.equal(historyStart(technicalHistory(bars(30), '1D'), '1D'), 0)
})

test('the week the daily year starts in counts once, whole', () => {
  // Mon Jan 5 to Fri Jan 16, 2026; the daily year starts on Wed Jan 7.
  const day = (date: string, close: number, volume: number) => ({ date, open: close, high: close + 1, low: close - 1, close, volume, price_basis: 'adjusted' as const })
  const daily = [day('2026-01-05', 10, 100), day('2026-01-06', 20, 200), day('2026-01-07', 12, 300), day('2026-01-08', 13, 400), day('2026-01-09', 14, 500), day('2026-01-12', 15, 600), day('2026-01-16', 16, 700)]
  const weekly = [{ ...daily[4], date: '2026-01-05', open: 10, high: 21, low: 9, volume: 1_500 }, { ...daily[6], date: '2026-01-12', open: 15, high: 17, low: 14, volume: 1_300 }]
  const { rows } = technicalBars('1W', { rows: weekly, resolution: 'weekly' }, { rows: daily.slice(2), resolution: 'daily' })
  assert.equal(rows.reduce((sum, row) => sum + row.volume!, 0), 2_800)
  const history = technicalHistory(rows, '1W')
  assert.deepEqual([history.dates, history.close], [['2026-01-05', '2026-01-12'], [14, 16]])
})
