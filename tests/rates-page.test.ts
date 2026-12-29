import assert from 'node:assert/strict'
import test from 'node:test'
import type { Answer } from '../lib/instruments/answer'
import { AnswerError, usualWords } from '../lib/instruments/contract'
import { formatInstrumentDate, formatInstrumentValue } from '../lib/instruments/format'
import { sourcesOf } from '../lib/instruments/indicator'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { fieldOpens, maturityOf, snapshotsOf } from '../lib/instruments/rates'
import { curveQuery, readBankMoves, readBankRates, readBankStudy, readCurveHistory, readCurveNow, readYieldStudy } from '../lib/instruments/rates-reader'
import { bankMoves, bankRates, bankStudy, curveHistory, curveNow, findBank, findCurve, yieldStudy } from '../lib/instruments/rates-source'
import { heldFrom, heldStops, readAt, runsOf, timed } from '../lib/instruments/series'
// The answers of the stub backend.
const { fromYearOf, impliedOn, instrumentRatesFixture, instrumentRatesRows, interestOn, yieldOn } = require('../../e2e/fixtures/instrument-rates.mjs') as { fromYearOf: (id: string, line: string) => number; impliedOn: (id: string, line: string, date: string) => number | null; instrumentRatesFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentRatesRows: () => Json[]; interestOn: (id: string, line: string, date: string) => number | null; yieldOn: (id: string, line: string, date: string) => number | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* Government bonds and central banks on a backend's answers: how they are read, which address has a page, what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const LAND = 'yields:qa-land', COAST = 'yields:qa-coast', OLDER = 'yields:qa-older', GAPS = 'yields:qa-gaps'
const sent = (id: string, line?: string): Json => structuredClone(instrumentRatesFixture(`/v1/instruments/${id}/study`, new URLSearchParams(line ? { line } : {}))!.body)
const valuesSent = (query: string): Json => structuredClone(instrumentRatesFixture('/v1/instruments/values', new URLSearchParams(query))!.body)
const curve = (id: string, line?: string) => readYieldStudy(sent(id, line), id)!
const bank = (slug: string) => readBankStudy(sent(`central-bank:${slug}`), `central-bank:${slug}`)!
const nowOf = (id: string) => { const { days } = curve(id); return readCurveNow(valuesSent(`instrument=${id}&${curveQuery(days)}`), days) }
const historyOf = (id: string, figure = 'yield') => readCurveHistory(valuesSent(`instrument=${id}&every=month&figures=${figure}`))
/** What came of a part that did not fail. */
const got = <T,>(answer: Answer<T>): T => (answer.state === 'ready' ? answer.data : assert.fail(answer.state))
const near = (one: number | null, other: number) => assert.ok(one !== null && Math.abs(one - other) < 1e-9, `${one} is not ${other}`)

test('a yield is said by its maturity, with the day it is of and its change in points', () => {
  const { name, line, value, change, view, lines } = curve(LAND, '2y')
  assert.deepEqual([name, line, value.lead, value.dateLabel, value.date, value.value], ['Qa Land government bond yields', 'Qa Land Treasury par yield', '2-year', 'Daily yield', '2026-12-22', yieldOn(LAND, '2y', '2026-12-22')])
  assert.deepEqual([change!.unit, change!.tone, change!.period], ['points', 'neutral', 'since Dec 21, 2026'])
  near(change!.value, Number((yieldOn(LAND, '2y', '2026-12-22')! - yieldOn(LAND, '2y', '2026-12-21')!).toFixed(2)))
  assert.deepEqual(view.ranges.map(({ key, changes }) => [key, changes[0].period]).at(-1), ['All', 'since Jan 2, 1985'])
  assert.deepEqual(maturityOf(lines).options.map((option) => option.value), ['2y', '5y', '10y', '30y'])
  assert.deepEqual(maturityOf(['3m', '10y']).options.map((option) => option.label), ['10-year'])
})

test('each reading says what it is, and the gap to another area has a chart of its own', () => {
  const land = curve(LAND), coast = curve(COAST)
  assert.deepEqual(land.view.measures.map(({ label, name }) => `${label}: ${name}`), [
    'After inflation: Yield above inflation, on bonds that follow prices', 'Inflation priced in: Yearly inflation at which both kinds of bond pay the same', 'Slope: 10-year yield less the 2-year',
    'Policy rate: Qa Reserve policy rate',
  ])
  assert.equal(curve(LAND, '2y').view.measures.find(({ key }) => key === 'slope')!.name, '2-year yield less the 3-month')
  assert.deepEqual(coast.view.measures.map(({ label, name }) => `${label}: ${name}`), [
    'Slope: 10-year yield less the 2-year', 'Policy rate: Qa Union deposit rate, its main rate since Sep 18, 2024', 'Less inflation: 10-year yield less inflation of the last 12 months',
  ])
  assert.equal(coast.view.measures[2].of, '2026-11')
  assert.ok(land.gap && land.gap.series.points[0].date >= '2004-09-06' && land.gap.ranges.at(-1)!.from === land.gap.series.points[0].date)
  assert.equal(coast.gap, null)
})

test('a maturity that was not published for years leaves a hole that says so', () => {
  const { view } = curve(LAND, '20y')
  assert.deepEqual(view.gaps, [{ from: '1987-01-01', to: '1993-10-05', reason: 'Not published' }])
  assert.equal(runsOf(timed(view.series[0].points, -Infinity), view.gaps!).length, 2)
})

test('only months with every day of theirs are read day by day, with the bank’s moves on their day', () => {
  const { months } = curve(LAND), december = months.at(-1)!
  assert.deepEqual([months[0].key, months.length, december.label], ['2026-01', 12, 'Dec 2026'])
  assert.equal(december.days[0], '2026-12-01')
  near(december.total['10y'], Number((yieldOn(LAND, '10y', '2026-12-22')! - yieldOn(LAND, '10y', '2026-11-30')!).toFixed(2)))
  near(december.changes['10y'][0], Number((yieldOn(LAND, '10y', '2026-12-01')! - yieldOn(LAND, '10y', '2026-11-30')!).toFixed(2)))
  assert.deepEqual(december.events, [{ key: '2026-12-10', date: '2026-12-10', kind: 'decision', name: 'Policy rate of 4.125% in force' }])
  // Held by the week alone, a line has no month to read by the day.
  const weekly = sent(LAND)
  weekly.series[0].points = weekly.series[0].points.filter((_: unknown, index: number) => index % 7 === 0)
  assert.deepEqual(readYieldStudy(weekly, LAND)!.months, [])
})

test('the curve today stands beside those of a week, a month and years ago', () => {
  const { kinds, pay, rows, fall, cushion } = nowOf(LAND), on = (line: string, date: string) => yieldOn(LAND, line, date)!
  assert.deepEqual(kinds.map(({ key, terms }) => [key, terms.map((term) => term.label).join(' ')]), [['nominal', '1M 3M 6M 1Y 2Y 3Y 5Y 7Y 10Y 20Y 30Y'], ['real', '5Y 7Y 10Y 20Y 30Y']])
  assert.deepEqual(kinds[0].past.map(({ label, date }) => [label, date]), [['A week ago', '2026-12-15'], ['A month ago', '2026-11-20'], ['A year ago', '2025-12-22'], ['5 years ago', '2021-12-22'], ['10 years ago', '2016-12-21']])
  assert.equal(kinds[0].now.values['10y'], on('10y', '2026-12-22'))
  const five = pay.find(({ key }) => key === '5y')!, row = rows.find(({ key }) => key === '5y')!
  near(five.week, Number((on('5y', '2026-12-22') - on('5y', '2026-12-15')).toFixed(2)))
  near(row.year, Number((on('5y', '2026-12-22') - on('5y', '2025-12-22')).toFixed(2)))
  near(row.day, Number((on('5y', '2026-12-22') - on('5y', '2026-12-21')).toFixed(2)))
  // Each column of the table is of its own time, and no two are alike.
  const by = (date: string) => Number((on('5y', '2026-12-22') - on('5y', date)).toFixed(2))
  assert.deepEqual(row, { key: '5y', name: '5 years', yield: on('5y', '2026-12-22'), day: by('2026-12-21'), month: by('2026-11-20'), year: by('2025-12-22') })
  assert.equal(new Set([row.day, five.week, row.month, row.year]).size, 4)
  // Nothing shorter than two years, and nothing repaid before the time held is over.
  assert.deepEqual([fall!['1'][0].term, cushion!['1'][0].term, cushion!['3'][0].term], ['2Y', '2Y', '5Y'])
  assert.ok(fall!['1'].every(({ value }) => value < 0))
})

test('where a yield is no bond’s own interest, nothing is said of prices', () => {
  const { kinds, pay, fall, cushion } = nowOf(COAST)
  assert.deepEqual([kinds.length, fall, cushion], [1, null, null])
  assert.ok(pay.every(({ week }) => week !== null))
})

test('the interest of a year is the backend’s, in the money of each curve', () => {
  for (const [id, money] of [[LAND, 'USD'], [COAST, 'EUR']] as const) {
    const now = nowOf(id), interest = got(now.interest), { pay } = now
    assert.equal(interest!.currency, money)
    assert.deepEqual(interest!.items.map(({ key, name, value }) => [key, name, value]), pay.map(({ key, name }) => [key, name, interestOn(id, key, '2026-12-22')]), id)
  }
  // Counted continuously, a yield is not its own interest.
  assert.notEqual(got(nowOf(COAST).interest)!.items.at(-1)!.value, yieldOn(COAST, '30y', '2026-12-22')! * 10)
})

test('interest that cannot be read did not load, costs nothing else, and is logged', () => {
  const { days } = curve(LAND), keep = console.error, said: string[] = []
  const reads = (change: (rows: Json[]) => void) => { const answer = valuesSent(`instrument=${LAND}&${curveQuery(days)}`); change(answer.rows.filter((row: Json) => row.figure === 'interest_on_1000')); return readCurveNow(answer, days) }
  console.error = (...text) => { said.push(text.join(' ')) }
  try {
    for (const change of [(rows: Json[]) => { rows[0].unit = { kind: 'percent', currency: null } }, (rows: Json[]) => { rows[0].unit.currency = 'EUR' }, (rows: Json[]) => { delete rows[1].unit }]) {
      const { interest, pay, fall } = reads(change)
      assert.deepEqual([interest, pay.length, fall !== null], [{ state: 'failed' }, 11, true])
    }
    assert.deepEqual([said.length, said.every((text) => text.startsWith('[rates]'))], [3, true])
    // One without a figure is a gap; a day without any has no block.
    assert.equal(got(reads((rows) => { rows[0].values[0] = null }).interest)!.items[0].value, null)
    assert.equal(got(reads((rows) => rows.forEach((row) => { row.values[0] = null })).interest), null)
  } finally { console.error = keep }
  assert.equal(said.length, 3)
})

const IMPLIED = (rows: Json[]) => rows.filter((row: Json) => row.figure === 'implied_1y')

test('the implied rates are the backend’s, a step for each stretch between two maturities', () => {
  for (const [id, labels] of [[LAND, '1 2 3 4–5 6–7 8–10'], [COAST, '1 2 3–5 6–7 8–10']] as const) {
    const { terms, now, past } = got(nowOf(id).implied)!
    assert.equal(terms.map(({ label }) => label).join(' '), labels, id)
    // Each begins where the one before it ends, and the last one ends with year 10.
    assert.deepEqual(terms.map(({ at, to }) => [at + 1, to]), terms.map(({ key }) => [fromYearOf(id, key), Number.parseInt(key)]))
    assert.deepEqual([terms[0].at, terms.at(-1)!.to], [0, 10])
    for (const { key } of terms) { assert.equal(now.values[key], impliedOn(id, key, '2026-12-22')); assert.equal(past.find((day) => day.key === '1Y')!.values[key], impliedOn(id, key, '2025-12-22')) }
    // The days offered are those of the curve itself.
    assert.deepEqual(past.map(({ key, label, date }) => [key, label, date]), nowOf(id).kinds[0].past.map(({ key, label, date }) => [key, label, date]))
    assert.ok([now, ...past].every((day) => day.why === undefined))
  }
  assert.deepEqual(got(nowOf(LAND).implied)!.terms.map(({ name }) => name).slice(2, 4), ['Year 3', 'Years 4 to 5'])
})

test('a day without implied rates says why, in plain words', () => {
  const { past } = got(nowOf(GAPS).implied)!, why = Object.fromEntries(past.map((day) => [day.key, day.why]))
  assert.deepEqual(why, { '1W': undefined, '1M': undefined, '1Y': undefined, '5Y': 'a maturity has no yield that day', '10Y': 'the yields of that day imply no possible rate' })
  const { days } = curve(LAND), keep = console.error, said: string[] = []
  const reads = (change: (rows: Json[]) => void) => { const answer = valuesSent(`instrument=${LAND}&${curveQuery(days)}`); change(IMPLIED(answer.rows)); return got(readCurveNow(answer, days).implied) }
  console.error = (...text) => { said.push(text.join(' ')) }
  try {
    const none = (reason: string | null) => (rows: Json[]) => rows.forEach((row) => { row.values[0] = null; row.newest = null; row.noNewest = reason; if (reason) row.noValue = row.values.map((_: unknown, place: number) => (place ? null : reason)) })
    assert.equal(reads(none('maturity_missing'))!.now.why, 'a maturity has no yield that day')
    assert.equal(reads(none(null))!.now.why, 'there are no yields of that day')
    assert.deepEqual(said, [])
    // The backend can have a reason before the page has words for it.
    assert.equal(reads(none('moon_phase'))!.now.why, 'the reason is not known')
    assert.deepEqual([said.length, /^\[rates\].*moon_phase/.test(said[0])], [1, true])
    // A rate that nothing gives ends the steps, and those before it stay.
    const cut = reads((rows) => rows.slice(4).forEach((row) => { row.values[0] = null; row.noValue = row.values.map((_: unknown, place: number) => (place ? null : 'no_such_rate')) }))!.now
    assert.deepEqual([Object.values(cut.values).map((value) => value === null), cut.why], [[false, false, false, false, true, true], 'the yields of that day imply no possible rate'])
  } finally { console.error = keep }
})

test('implied rates that cannot be read did not load and cost nothing else, and a backend without them has none', () => {
  const { days } = curve(LAND), keep = console.error, said: string[] = []
  const reads = (change: (rows: Json[]) => void) => { const answer = valuesSent(`instrument=${LAND}&${curveQuery(days)}`); change(answer.rows); return readCurveNow(answer, days) }
  console.error = (...text) => { said.push(text.join(' ')) }
  try {
    const breaks: ((rows: Json[]) => void)[] = [(rows) => { delete rows[0].fromYear }, (rows) => { rows[1].fromYear = 3 }, (rows) => { rows[3].fromYear = 5 }, (rows) => { rows[3].fromYear = 3 }, (rows) => { rows[0].noValue = 'maturity_missing' }, (rows) => { rows[0].noValue = ['maturity_missing'] }]
    for (const change of breaks) {
      const { implied, interest, pay } = reads((rows) => change(IMPLIED(rows)))
      assert.deepEqual([implied, interest.state, pay.length], [{ state: 'failed' }, 'ready', 11], String(change))
    }
    assert.deepEqual([said.length, said.every((text) => text.startsWith('[rates]'))], [breaks.length, true])
  } finally { console.error = keep }
  const without = valuesSent(`instrument=${LAND}&${curveQuery(days, ['interest_on_1000'])}`)
  assert.equal(got(readCurveNow(without, days).implied), null)
})

test('a day without a figure is no figure, never a zero', () => {
  const { days } = curve(LAND), answer = valuesSent(`instrument=${LAND}&${curveQuery(days)}`)
  answer.rows.find((row: Json) => row.figure === 'yield' && row.line === '20y').values[2] = null
  const { pay, rows, kinds } = readCurveNow(answer, days)
  assert.equal(answer.dates[2], '2026-12-15')
  assert.deepEqual([pay.find(({ key }) => key === '20y')!.week, kinds[0].past[0].values['20y']], [null, null])
  assert.notEqual(rows.find(({ key }) => key === '20y')!.day, null)
})

test('every month since the first is a curve, and the last one is the last close', () => {
  const history = historyOf(LAND), now = nowOf(LAND).kinds[0].now, curves = snapshotsOf(history, now)
  assert.deepEqual([history.months[0], history.months.length, curves.length, curves[0].date, curves.at(-1)!.date], ['1985-01', 504, 504, '1985-01', '2026-12-22'])
  assert.equal(curves.at(-2)!.values['10y'], yieldOn(LAND, '10y', '2026-11-30'))
  assert.equal(curves.find(({ date }) => date === '1990-06')!.values['20y'], null)
  // Bonds that follow prices start later, and so do their curves.
  assert.equal(historyOf(LAND, 'real_yield').months[0], '2003-01')
})

test('the field has a date each quarter, a blank where nothing was published, and the gap to the 10-year', () => {
  const { field } = historyOf(LAND), [level, gap] = field.measures, twenty = field.terms.findIndex(({ key }) => key === '20y'), at = field.dates.indexOf('1990-06')
  assert.deepEqual([field.terms[0].key, field.dates[0], field.dates.at(-2), field.dates.at(-1)], ['30y', '1985-03', '2026-09', '2026-12-22'])
  assert.deepEqual([level.rows[twenty][at], gap.rows[twenty][at]], [null, null])
  assert.ok(gap.rows[field.terms.findIndex(({ key }) => key === '10y')].every((value) => value === 0))
  near(gap.rows[0].at(-1)!, Number((level.rows[0].at(-1)! - level.rows[field.terms.findIndex(({ key }) => key === '10y')].at(-1)!).toFixed(2)))
  assert.deepEqual([fieldOpens(field.dates), fieldOpens(['2020-03', '2020-06'])], ['2007-06', '2020-06'])
})

test('a bank’s rate is in force since a day, keeps its decimals and is named as it is', () => {
  const { value, change, line, label, note, view } = bank('qa-reserve')
  assert.deepEqual([value.value, value.date, value.dateLabel, formatInstrumentValue(value.value!, value.unit)], [4.125, '2026-12-21', 'As of', '4.125%'])
  assert.deepEqual([change!.value, change!.period, line, label, note], [0.25, 'in force since Dec 10, 2026', 'Policy rate', 'Policy rate', null])
  assert.equal(view.series[0].draw, 'steps')
  const union = bank('qa-union')
  assert.deepEqual([union.label, union.note], ['Qa Union deposit rate', 'Its main rate since Sep 18, 2024.'])
  const named = (name: string, mainFrom: string | null) => { const answer = sent('central-bank:qa-union'); answer.rate = { name, mainFrom }; return readBankStudy(answer, 'central-bank:qa-union')! }
  assert.equal(named('ECB deposit facility rate', '2024-09-18').note, 'Its main rate since Sep 18, 2024. Until then that was the main refinancing rate.')
  assert.deepEqual([named('Policy rate of the central bank: Federal Reserve', null).line, named('Policy rate of the central bank: Federal Reserve', null).note], ['Policy rate, middle of its target range', 'The middle of the range it sets.'])
})

test('a rate reads as many decimals as it has, and never less than two', () => {
  const rate = { kind: 'percent', decimals: 2, most: 4 } as const
  assert.deepEqual([4.125, 9.8125, 2, 0.5].map((value) => formatInstrumentValue(value, rate)), ['4.125%', '9.8125%', '2.00%', '0.50%'])
  assert.equal(formatInstrumentValue(4.125, { kind: 'percent', decimals: 2 }), '4.13%')
})

test('rounds are told apart by where they went, and the newest says how the chapter opens', () => {
  const { cycles, newest } = bank('qa-reserve')
  assert.deepEqual([cycles.cuts.length, cycles.rises.length, newest], [4, 4, 'cuts'])
  const last = cycles.cuts.at(-1)!
  assert.deepEqual([last.label, last.current, last.path[0]], ['Sep 2024', true, { step: 0, value: -0.5 }])
  assert.deepEqual([bank('qa-still').newest, bank('qa-once').newest, bank('qa-once').change], [null, null, null])
})

test('world shares are counted from the first move of each round, by the names of the rounds', () => {
  const { cycles, sources, ...read } = bank('qa-reserve'), shares = got(read.shares), answer = sent('central-bank:qa-reserve')
  assert.deepEqual([shares!.name, shares!.currency, shares!.basis], ['Qa World', 'USD', 'without dividends'])
  assert.deepEqual([shares!.lines.cuts, shares!.lines.rises].map((lines) => lines.map(({ key, label, current }) => [key, label, current])), [cycles.cuts, cycles.rises].map((lines) => lines.map(({ key, label, current }) => [key, label, current])))
  const first = answer.cycles.turns.find(({ from }: Json) => from === '2001-01-04'), line = shares!.lines.cuts[0].path
  assert.deepEqual([line.length, line[0], line.at(-1)], [36, { step: 0, value: first.shares[0] }, { step: 36, value: first.shares[36] }])
  // The index had no close in October 2001: no line is drawn over that month.
  assert.deepEqual(line.slice(8, 10).map(({ step, opens }) => [step, opens]), [[8, undefined], [10, true]])
  assert.ok(sources.some(({ figures, ours }) => figures.includes('World shares') && ours.includes('World shares')))
})

test('a round older than the index has no line, and a bank without the index none at all', () => {
  const answer = sent('central-bank:qa-reserve')
  delete answer.cycles.turns.find(({ from }: Json) => from === '2004-06-30').shares
  const { cycles, ...read } = readBankStudy(answer, 'central-bank:qa-reserve')!, shares = got(read.shares)
  assert.deepEqual([shares!.lines.rises.map(({ key }) => key).includes('2004-06-30'), shares!.lines.rises.length, cycles.rises.length], [false, got(bank('qa-reserve').shares)!.lines.rises.length - 1, 4])
  assert.equal(got(bank('qa-union').shares), null)
})

test('shares that cannot be read, or are not one for each month, did not load and are logged', () => {
  const keep = console.error, said: string[] = [], of = (change: (cycles: Json) => void) => { const answer = sent('central-bank:qa-reserve'); change(answer.cycles); return readBankStudy(answer, 'central-bank:qa-reserve')! }
  console.error = (...text) => { said.push(text.join(' ')) }
  try {
    for (const change of [(cycles: Json) => { cycles.turns[2].shares.pop() }, (cycles: Json) => { cycles.turns[2].shares.push(1) }, (cycles: Json) => { cycles.shares.instrument = null }, (cycles: Json) => { cycles.turns[1].shares[0] = 'x' }]) {
      const { shares, cycles } = of(change)
      assert.deepEqual([shares, cycles.cuts.length], [{ state: 'failed' }, 4])
    }
    // A way of counting without words here is left unsaid, and the lines stay.
    const later = of((cycles) => { cycles.shares.basis = 'next_word' }).shares, lines = got(later)!
    assert.deepEqual([lines.basis, lines.lines.cuts.length], [null, 4])
  } finally { console.error = keep }
  assert.ok(said.length === 5 && said[4].includes('next_word'))
})

test('a reading by the quarter is dated by its quarter, and so is a quarter that nobody published', () => {
  const { view } = bank('qa-calm'), [inflation, less] = ['inflation_12m', 'less_inflation'].map((key) => view.measures.find((one) => one.key === key)!), own = sent('central-bank:qa-calm').measures.find(({ key }: Json) => key === 'less_inflation')
  assert.deepEqual([inflation.of, less.of, less.points.at(-1)], ['2026-Q3', '2026-Q3', { date: '2026-Q3', value: own.points.at(-1).value }])
  assert.deepEqual([inflation.gaps, less.gaps], [[{ from: '2025-Q4', to: '2025-Q4', reason: 'Not published' }], [{ from: '2025-Q4', to: '2025-Q4', reason: 'Not published' }]])
  assert.equal(formatInstrumentDate(inflation.of!), 'Q3 2026')
  // One that needs the quarter a year before says that one.
  const answer = sent('central-bank:qa-calm'), one = answer.measures.find(({ key }: Json) => key === 'inflation_12m')
  one.gaps = [{ date: '2025-10-01', without: ['2024-10-01'] }]
  assert.equal(readBankStudy(answer, 'central-bank:qa-calm')!.view.measures.find(({ key }) => key === 'inflation_12m')!.gaps![0].reason, 'Q4 2024 was not published')
  // A quarter starts in January, April, July or October.
  one.points.at(-1).date = '2026-08-01'
  assert.throws(() => readBankStudy(answer, 'central-bank:qa-calm'), AnswerError)
})

test('a reading with a rhythm that has no words is left out and logged, and the rest of the bank stands', () => {
  const keep = console.error, id = 'central-bank:qa-reserve'
  /** The bank with these readings by the week, and what was logged. */
  const by = (keys: readonly string[], change: (one: Json) => void = () => undefined) => {
    const answer = sent(id), said: string[] = []
    answer.measures = answer.measures.map((one: Json) => { if (keys.includes(one.key)) { one.every = 'week'; change(one) } return one })
    console.error = (...text) => { said.push(text.join(' ')) }
    try { return { study: readBankStudy(answer, id)!, said } } finally { console.error = keep }
  }
  const whole = bank('qa-reserve'), keysOf = ({ view }: { view: { measures: readonly { key: string }[] } }) => view.measures.map(({ key }) => key), named = (study: { sources: readonly { figures: readonly string[] }[] }) => study.sources.flatMap(({ figures }) => figures)
  const one = by(['less_inflation']), both = by(['inflation_12m', 'less_inflation'])
  assert.deepEqual(keysOf(one.study), keysOf(whole).filter((key) => key !== 'less_inflation'))
  assert.deepEqual(one.study.view.measures.find(({ key }) => key === 'inflation_12m'), whole.view.measures.find(({ key }) => key === 'inflation_12m'))
  assert.deepEqual(keysOf(both.study), keysOf(whole).filter((key) => !['inflation_12m', 'less_inflation'].includes(key)))
  assert.deepEqual([both.study.value, both.study.cycles, both.study.view.series], [whole.value, whole.cycles, whole.view.series])
  assert.deepEqual(both.said.map((text) => /^\[rates\] .*left out: (\w+ \w+)$/.exec(text)?.[1]), ['inflation_12m week', 'less_inflation week'])
  // What is not on the page has no source on it.
  assert.deepEqual([named(whole), named(one.study), named(both.study)].map((names) => [names.includes('Inflation'), names.includes('Less inflation')]), [[true, true], [true, false], [false, false]])
  // A month that is none is still refused, and so is a rhythm that is no word.
  for (const change of [(answer: Json) => { answer.place.date = '2026-11-15' }, (answer: Json) => { answer.points[0].date = 'soon' }, (answer: Json) => { answer.every = 3 }]) {
    const answer = sent(id)
    change(answer.measures.find(({ key }: Json) => key === 'inflation_12m'))
    assert.throws(() => readBankStudy(answer, id), AnswerError)
  }
})

test('a month without a rate breaks the line of a round, and rounds that start in one month are named by their day', () => {
  const answer = sent('central-bank:qa-reserve'), cuts = answer.cycles.turns.filter(({ kind }: Json) => kind === 'cuts')
  cuts[0].path = [-0.75, null, null, -1.5, -2]
  cuts[1].from = `${cuts[0].from.slice(0, 7)}-28`
  const { cycles } = readBankStudy(answer, 'central-bank:qa-reserve')!
  assert.deepEqual(cycles.cuts[0].path, [{ step: 0, value: -0.75 }, { step: 3, value: -1.5, opens: true }, { step: 4, value: -2 }])
  assert.deepEqual(cycles.cuts.map(({ label }) => label), ['Jan 4, 2001', 'Jan 28, 2001', 'Mar 2020', 'Sep 2024'])
})

test('a bank with few figures keeps its page: no reading, no round, a hole that says so', () => {
  const still = bank('qa-still')
  assert.deepEqual([still.view.measures.length, still.view.usualLabel, still.value.date], [0, undefined, '2026-10-19'])
  assert.deepEqual(still.view.gaps, [{ from: '2025-03-20', to: '2025-04-19', reason: 'Not published' }])
  assert.deepEqual(still.view.ranges.map(({ key }) => key), ['1W', '1M', '6M', '1Y', '5Y', 'All'])
})

/* ---------- A figure in force ---------- */

const steps = timed([{ date: '2020-01-01', value: 1 }, { date: '2023-05-10', value: 2 }, { date: '2024-01-31', value: 2 }], -Infinity)

test('a rate holds until the next one, however long, and a range opens on the one in force', () => {
  const day = (date: string) => Date.parse(date)
  assert.equal(readAt(steps, day('2023-05-09'), true)!.value, 1)
  assert.equal(readAt(steps, day('2023-05-09'), false), null)
  assert.deepEqual(heldFrom(steps, '2022-06-15').map(({ date, value }) => [date, value]), [['2022-06-15', 1], ['2023-05-10', 2], ['2024-01-31', 2]])
  assert.deepEqual(heldFrom(steps, '2020-01-01').length, 3)
  assert.deepEqual(heldFrom(steps, '2019-01-01').map(({ date }) => date)[0], '2020-01-01')
  // Not over a stretch that nobody published, nor after its last day.
  const gaps = [{ from: '2022-01-01', to: '2023-05-09', reason: 'Not published' }]
  assert.deepEqual([heldFrom(steps, '2022-06-15', gaps)[0].date, heldFrom(steps, '2021-06-15', gaps)[0].date], ['2023-05-10', '2021-06-15'])
  assert.deepEqual([heldFrom(steps, '2024-02-01'), readAt(steps, day('2024-02-01'), true)!.value, readAt(steps, day('2025-02-01'), true)], [[], 2, null])
})

test('it can be read between two moves, but on no day it is not known', () => {
  const months = heldStops(steps, []), days = heldStops(heldFrom(steps, '2024-01-01'), [])
  assert.deepEqual([months.length, months[1].date, months.at(-1)!.date], [51, '2020-02-01', '2024-01-31'])
  assert.deepEqual([days.length, days[1].date], [31, '2024-01-02'])
  const holed = heldStops(steps, [{ from: '2020-02-15', to: '2020-05-20', reason: 'Not published' }])
  assert.deepEqual(holed.slice(1, 4).map(({ date, gap }) => [date, gap?.reason ?? null]), [['2020-02-01', null], ['2020-02-15', 'Not published'], ['2020-06-01', null]])
})

/* ---------- Every bank ---------- */

const MOVES = 'kind=central-bank&every=month&from=2023-12-01'
test('the bank of the page is first, and each month says raised, held, cut or not published', () => {
  const { months, banks } = readBankMoves(valuesSent(MOVES), 'central-bank:qa-still'), [own, reserve] = banks
  assert.deepEqual(months.filter(({ label }) => label).map(({ key, label }) => [key, label]), [['2024-01', '2024'], ['2025-01', '2025'], ['2026-01', '2026']])
  assert.deepEqual([months.length, months[0].key, own.label, own.href, own.end], [36, '2024-01', 'Qa Still Bank', '/central-banks/qa-still', '3.65%'])
  const cell = (row: typeof own, key: string) => row.cells[months.findIndex((month) => month.key === key)]
  assert.deepEqual(cell(own, '2025-05'), { state: 'cut', strength: 0.35 + 0.15 * 0.65, note: 'By 0.15 pts, to 3.65%' })
  assert.deepEqual([cell(own, '2025-06'), cell(own, '2026-12')], [{ state: 'hold' }, { missing: 'Not published yet' }])
  assert.equal(cell(reserve, '2026-12')!.state, 'raise')
  assert.equal(reserve.end, '4.125%')
  assert.deepEqual([own.endOf, reserve.endOf], ['2026-10-19', undefined])
  assert.deepEqual(banks.map(({ note }) => note), [undefined, undefined, 'Qa Union Bank: Qa Union deposit rate, its main rate since Sep 18, 2024.', undefined])
  const once = banks.find(({ label }) => label === 'Qa Once Bank')!
  assert.deepEqual([cell(once, '2024-01'), cell(once, '2024-02'), cell(once, '2024-03')], [{ missing: 'Not published' }, { missing: 'Not published' }, { state: 'hold' }])
})

test('a late bank keeps its last rate with its day, and no change over a year', () => {
  const { rows } = readBankRates(valuesSent('kind=central-bank&dates=2026-12-25,2025-12-25'), 'central-bank:qa-reserve')
  assert.deepEqual(rows.map(({ name, rate, year, of }) => [name, rate, year, of]), [['Qa Reserve', 4.125, 0.5, null], ['Qa Union Bank', 2.25, 0.25, null], ['Qa Still Bank', 3.65, null, '2026-10-19'], ['Qa Once Bank', 1.5, 0, null]])
})

test('a date without a figure has no day of its own either', () => {
  const answer = valuesSent('kind=central-bank&dates=2026-12-25,2025-12-25'), still = answer.rows.find((row: Json) => row.instrument === 'central-bank:qa-still')
  still.days = [null, '2025-12-24']
  assert.equal(readBankRates(answer, 'central-bank:qa-still').rows[0].of, '2026-10-19')
})

test('usual ranges of different lengths say which reading has the shorter one', () => {
  const of = (...years: [string, number][]) => usualWords(years.map(([label, years]) => ({ label, years })))
  assert.equal(of(['Slope', 20], ['Policy rate', 20]), 'Usual range, 20 years')
  assert.equal(of(['Slope', 20], ['Inflation', 5]), 'Usual range, 20 years; Inflation, 5 years')
  assert.equal(of(['Inflation', 5], ['Slope', 20], ['Less inflation', 5], ['Policy rate', 1]), 'Usual range, 20 years; Inflation and Less inflation, 5 years; Policy rate, 1 year')
})

test('whose bonds they are comes from the title of the series, on every curve', () => {
  assert.deepEqual([curve(COAST).line, curve(LAND).line], ['Coast governments rated QQ', 'Qa Land Treasury par yield'])
  const narrow = { ...sent(LAND), title: 'Par yield of island governments rated A, 10y, compounded continuously' }
  assert.equal(readYieldStudy(narrow, LAND)!.line, 'Island governments rated A')
  delete narrow.title
  assert.throws(() => readYieldStudy(narrow, LAND), AnswerError)
  assert.equal(bank('qa-union').view.measures[0].name, '10-year government bonds: coast governments rated QQ')
  assert.equal(curve(LAND).gap!.note, 'Against coast governments rated QQ. Both yields are counted the same way, so this is not the difference of the two as published.')
})

test('each source says which of its figures are our calculation', () => {
  const of = (sources: readonly { words: string; ours: readonly string[] }[]) => sources.map(({ words, ours }) => [words.slice(8, 16), ours.join(', ')])
  assert.deepEqual(of(curve(LAND).sources), [['Qa Land ', 'Inflation priced in, Slope, Gap to the euro area'], ['Qa Coast', 'Gap to the euro area'], ['Qa Bank ', '']])
  assert.deepEqual(of(nowOf(LAND).sources), [['Qa Land ', 'Bond price change, Break-even yield rise, Interest, Implied 1-year rates']])
  assert.deepEqual(nowOf(LAND).sources[0].figures, ['Yields', 'After inflation', 'Bond price change', 'Break-even yield rise', 'Interest', 'Implied 1-year rates'])
  assert.deepEqual(sourcesOf([curve(LAND).sources, nowOf(LAND).sources])[0].ours, ['Inflation priced in', 'Slope', 'Gap to the euro area', 'Bond price change', 'Break-even yield rise', 'Interest', 'Implied 1-year rates'])
  const none = sent(LAND)
  none.sources[0].ours = null
  assert.deepEqual(readYieldStudy(none, LAND)!.sources[0].ours, [])
  none.sources[0].ours = 'slope'
  assert.throws(() => readYieldStudy(none, LAND), AnswerError)
})

test('a round says what its rate is only where that was so', () => {
  const answer = sent('central-bank:qa-reserve')
  assert.deepEqual(bank('qa-reserve').roundNotes, {})
  answer.rate.name = 'Policy rate of the central bank: Federal Reserve'
  // Months after the first move reach December 2008 from 2007 and not from 2004.
  assert.deepEqual(readBankStudy(answer, 'central-bank:qa-reserve')!.roundNotes, {
    '2007-09-19': 'From Dec 16, 2008, the middle of the range it sets.', '2016-12-15': 'The middle of the range it sets.', '2020-03-16': 'The middle of the range it sets.', '2022-03-17': 'The middle of the range it sets.', '2024-09-19': 'The middle of the range it sets.',
  })
  const { cycles, roundNotes, note } = bank('qa-union')
  assert.ok([...cycles.cuts, ...cycles.rises].every(({ key }) => roundNotes[key] === note))
})

test('an answer that breaks the contract is refused whole', () => {
  const studies: [string, string, (answer: Json) => void][] = [
    [LAND, 'value.says', (answer) => { answer.value.says = 'close' }], [LAND, 'instrument.id', (answer) => { answer.instrument.id = COAST }], [LAND, 'unit', (answer) => { answer.unit.kind = 'money' }],
    [LAND, 'line', (answer) => { delete answer.line }], [LAND, 'change', (answer) => { answer.change.unit = 'percent' }], [LAND, 'series', (answer) => { answer.series[0].points.reverse() }], [LAND, 'lines', (answer) => { delete answer.lines }],
    ['central-bank:qa-reserve', 'rate', (answer) => { delete answer.rate }], ['central-bank:qa-reserve', 'cycles.least', (answer) => { answer.cycles.least = 2 }], ['central-bank:qa-reserve', 'turns.kind', (answer) => { answer.cycles.turns[0].kind = 'holds' }],
  ]
  for (const [id, name, change] of studies) {
    const answer = sent(id)
    change(answer)
    assert.throws(() => (id === LAND ? readYieldStudy : readBankStudy)(answer, id), AnswerError, name)
  }
  const short = valuesSent(MOVES)
  short.rows[0].values.pop()
  assert.throws(() => readBankMoves(short, 'x'), AnswerError)
  const { days } = curve(LAND), other = valuesSent(`instrument=${LAND}&${curveQuery(days)}`)
  assert.throws(() => readCurveNow(other, { ...days, last: '2026-12-01' }), AnswerError)
})

test('a reading without words here is left out and logged; the chart stays', () => {
  const answer = sent(LAND), keep = console.error, said: string[] = []
  answer.measures.push({ ...answer.measures[0], key: 'next_thing' })
  console.error = (...text) => { said.push(text.join(' ')) }
  try { assert.equal(readYieldStudy(answer, LAND)!.view.measures.length, 4) } finally { console.error = keep }
  assert.deepEqual(said.map((text) => text.includes('next_thing')), [true])
})

/* ---------- Which addresses get the page ---------- */

const INDEX = '/v1/instruments/index'
const whole = (path: string, search: URLSearchParams): Sent => (path === INDEX ? { status: 200, body: { items: instrumentRatesRows() } } : instrumentRatesFixture(path, search) ?? { status: 404, body: {} })
async function withBackend(reply: (path: string, search: URLSearchParams) => Sent | Promise<Sent>, run: (asked: string[], said: string[]) => Promise<void>) {
  const keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, error: console.error }, asked: string[] = [], said: string[] = []
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  console.error = (...text) => { said.push(text.join(' ')) }
  globalThis.fetch = async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input)), path = decodeURIComponent(url.pathname)
    asked.push(path + decodeURIComponent(url.search))
    const answer = await reply(path, url.searchParams)
    return Response.json(answer.body, { status: answer.status, headers: answer.headers })
  }
  forgetListedFunds()
  try { await run(asked, said) } finally {
    globalThis.fetch = keep.fetch
    console.error = keep.error
    for (const [name, value] of [['BACKEND_BASE_URL', keep.base], ['CLERK_SECRET_KEY', keep.key], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', keep.open]] as const) if (value === undefined) delete process.env[name]; else process.env[name] = value
    forgetListedFunds()
  }
}

test('a curve and a bank the backend knows have their page; every other address has none', () => withBackend(whole, async (asked, said) => {
  assert.equal((await findCurve('qa-land'))!.study!.value.lead, '10-year')
  assert.equal((await findBank('qa-union'))!.name, 'Qa Union Bank')
  // One without a figure held of it is a page that waits, which another file draws.
  for (const slug of ['qa-empty', 'qa-nobody']) assert.equal(await findBank(slug), null, slug)
  asked.length = 0
  for (const slug of ['QA-LAND', '../index', 'qa:land']) assert.equal(await findCurve(slug), null, slug)
  assert.deepEqual([asked, said], [[], []])
}))

test('each block asks once for what it draws', () => withBackend(whole, async (asked) => {
  assert.equal((await yieldStudy(LAND, '2y')).state, 'ready')
  const now = await curveNow(LAND), months = await curveHistory(LAND, 'yield'), real = await curveHistory(COAST, 'real_yield')
  assert.ok(now.state === 'ready' && months.state === 'ready' && real.state === 'ready')
  assert.equal(real.data, null)
  assert.deepEqual(asked, [
    `/v1/instruments/${LAND}/study?line=2y`, `/v1/instruments/${LAND}/study`,
    `/v1/instruments/values?instrument=${LAND}&dates=2026-12-22,2026-12-21,2026-12-15,2026-11-20,2025-12-22,2021-12-22,2016-12-21&figures=yield,real_yield,price_if_up_0_5,price_if_up_1,price_if_up_2,rise_to_zero_1y,rise_to_zero_3y,interest_on_1000,implied_1y`,
    `/v1/instruments/values?instrument=${LAND}&every=month&figures=yield`, `/v1/instruments/values?instrument=${COAST}&every=month&figures=real_yield`,
  ])
  asked.length = 0
  await Promise.all([bankMoves('central-bank:qa-once'), bankRates('central-bank:qa-once')])
  assert.match(asked[0], /\/values\?kind=central-bank&every=month&from=\d{4}-\d{2}-01$/)
  assert.match(asked[1], /\/values\?kind=central-bank&dates=(\d{4})-\d{2}-\d{2},\d{4}-\d{2}-\d{2}$/)
}))

test('a backend that does not know the newest figures gives the rest of the curve all the same, with those it knows', async () => {
  await withBackend(whole, async (asked, said) => {
    const now = await curveNow(OLDER), values = asked.filter((path) => path.startsWith('/v1/instruments/values'))
    assert.ok(now.state === 'ready')
    assert.deepEqual([got(now.data.implied), got(now.data.interest), now.data.pay.length, now.data.fall !== null], [null, null, 11, true])
    assert.deepEqual(values.map((path) => ['interest_on_1000', 'implied_1y'].map((figure) => path.includes(figure))), [[true, true], [true, false], [false, false]])
    assert.deepEqual(said, [])
  })
  await withBackend((path, search) => (search.get('figures')?.includes('implied_1y') ? { status: 422, body: {} } : whole(path, search)), async () => {
    const now = await curveNow(LAND)
    assert.ok(now.state === 'ready')
    assert.deepEqual([got(now.data.implied), got(now.data.interest)!.items.length], [null, 11])
  })
})

test('figures that do not load leave the page, and each failure is one the page knows', () => withBackend(whole, async (_, said) => {
  for (const [slug, state] of [['qa-down', 'failed'], ['qa-broken', 'failed'], ['qa-limit', 'limit'], ['qa-refused', 'refused']] as const) {
    const found = await findBank(slug)
    assert.deepEqual([found!.study, found!.name.startsWith('Qa ')], [null, true], slug)
    assert.equal((await bankStudy(`central-bank:${slug}`)).state, state, slug)
  }
  assert.ok(said.some((line) => /^\[rates\].*ranges/.test(line)), said.join())
  // One without a figure is no page of its own, so a block of a page that asks for it did not load.
  assert.equal((await bankStudy('central-bank:qa-empty')).state, 'failed')
  assert.equal((await curveNow('yields:qa-partial')).state, 'failed')
  assert.ok((await findCurve('qa-partial'))!.study)
}))

test('nobody says a page does not exist when nobody could look', () => withBackend(() => ({ status: 500, body: {} }), async () => {
  await assert.rejects(findCurve('qa-land'))
}))
