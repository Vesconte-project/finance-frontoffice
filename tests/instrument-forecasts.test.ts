import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { areHeld, assumedTitle, assumedWords, choicesOf, followedBefore, followedWords, groupsOf, measureOf, inOrder, newestOf, olderEditions, olderTargets, openOn, openPath, passedWords, pathsOf, stillAhead, targetDate, whoseAre, type Target, unknownIn } from '../lib/instruments/forecasts'
import { formatInstrumentDate } from '../lib/instruments/format'
import { readInstrumentForecasts } from '../lib/instruments/forecasts-reader'
import { hasForecasts, instrumentForecasts } from '../lib/instruments/forecasts-source'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
// The answers of the stub backend.
const { instrumentForecastsFixture } = require('../../e2e/fixtures/instrument-forecasts.mjs') as { instrumentForecastsFixture: (path: string, search?: URLSearchParams) => Sent | null } // eslint-disable-line @typescript-eslint/no-require-imports
type Sent = { status: number; body: unknown; headers?: Record<string, string> }

/* What was expected of an indicator or of a rate: how the answer is read, the words of its codes, and what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (id: string, on?: string): Json => structuredClone(instrumentForecastsFixture(`/v1/instruments/${id}/forecasts`, new URLSearchParams(on ? { known_on: on } : {}))!.body)
const read = (id: string, on?: string) => readInstrumentForecasts(sent(id, on), id)
const JOBS = 'macro:qa-jobs', PRICES = 'macro:qa-prices', BANK = 'central-bank:qa-reserve', ASKED = 'central-bank:qa-asked', UNION = 'central-bank:qa-union'

test('a forecast has its name, how it is counted, who made it and whose it is, from the codes and the credit line', () => {
  const [jobs, core, survey, far] = read(JOBS).forecasts
  assert.deepEqual([jobs.name, jobs.counted, jobs.who, jobs.credit, jobs.middle, jobs.every, jobs.main, jobs.assumed], ['Unemployment rate', 'average of the fourth quarter', 'Participants of the committee', 'Source: Qa Reserve Board, Summary of Projections.', 'Median', 'year', true, false])
  assert.deepEqual([measureOf(core), core.main], ['PCE inflation without food and energy, fourth quarter to fourth quarter', false])
  assert.deepEqual([survey.who, survey.every, measureOf(survey)], ['Survey of professional forecasters', 'year', 'Unemployment rate, average of the year'])
  assert.deepEqual([survey.middle, survey.asked, measureOf(far)], ['Average', null, 'Unemployment rate in the longer term, average of the year'])
  const [union] = read('macro:qa-union').forecasts
  assert.deepEqual([union.middle, union.who, measureOf(union), assumedWords(union)], ['Expected', 'Staff projections', 'Unemployment rate, average of the year', null])
})

test('a rate that is assumed says so, and what it is, in the words of its source', () => {
  const [rate] = read(UNION).forecasts
  assert.deepEqual([rate.assumed, rate.name, rate.middle, rate.counted], [true, 'Assumed interest rate', 'Assumed', 'average of the year'])
  assert.equal(assumedWords(rate), 'Taken as given, from what markets expected. Interest rate assumed in the Qa Union projections, not a forecast of the bank: three-month QAIBOR, average of the year.')
  assert.equal(assumedTitle(rate), 'Interest rate assumed in the Qa Union projections, not a forecast of the bank: three-month QAIBOR, average of the year.')
  assert.equal(assumedTitle(read(JOBS).forecasts[0]), null)
  assert.ok(rate.targets.every(({ followed }) => followed === null))
})

test('a survey nobody foresaw is read whole: its own title for a measure without words, and only its credit for a forecaster without', () => {
  const [one] = read('macro:qa-gap').forecasts
  assert.deepEqual([one.name, one.counted, one.who, one.every], ['Qa rate after the meeting: median projection of those asked', null, null, 'day'])
  assert.deepEqual(one.targets.map(({ period }) => period), ['2026-10-28', '2026-12-09', '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16'])
  // A way of counting without words is not left unsaid: the title has it.
  const other = sent(JOBS)
  other.forecasts[0].counted = 'q3-average'
  assert.equal(measureOf(readInstrumentForecasts(other, JOBS).forecasts[0]), 'Qa Land unemployment rate, average of the fourth quarter: median projection of those asked')
})

test('whose they are comes before who made them, and a survey is told by its code or by its title', () => {
  assert.deepEqual([...read(JOBS).forecasts, ...read('macro:qa-union').forecasts, ...read('macro:qa-gap').forecasts].map(whoseAre), ['Qa Reserve Board: participants of the committee', 'Qa Reserve Board: participants of the committee', 'Qa Survey Office: survey of professional forecasters', 'Qa Survey Office: survey of professional forecasters', 'Qa Union Bank: staff projections', null])
  // An answer without the field, and one with it empty.
  assert.deepEqual([read(PRICES).forecasts[0].whose, whoseAre(read(PRICES).forecasts[0])], [null, 'Participants of the committee'])
  assert.equal(whoseAre({ whose: 'Qa Reserve Board', who: null }), 'Qa Reserve Board')
  const other = sent(JOBS)
  other.forecasts[3].survey = 'qa-unheard-survey'
  const survey = readInstrumentForecasts(other, JOBS).forecasts[2]
  assert.deepEqual([whoseAre(survey), measureOf(survey)], ['Qa Survey Office: survey', 'Qa Land unemployment rate, average of the year: mean of those asked'])
})

test('a target is named by its own rhythm', () => {
  assert.deepEqual([targetDate('2028-01-01', 'year'), targetDate('2028-04-01', 'quarter'), targetDate('2028-10-01', 'quarter'), targetDate('2028-06-01', 'month'), targetDate('2028-06-17', 'day')], ['2028', '2028-Q2', '2028-Q4', '2028-06', '2028-06-17'])
  assert.deepEqual(read(ASKED).forecasts[2].targets.slice(0, 2).map(({ period }) => period), ['2025-Q1', '2025-Q2'])
})

test('each edition has its middle and its two ranges, a figure without words is left out, and an edition without a median keeps its ranges', () => {
  const body = sent(PRICES), [first] = read(PRICES).forecasts, target = first.targets.find(({ period }) => period === '2015')!, raw = body.forecasts[0].targets.find((one: Json) => one.period === '2015-01-01')
  assert.ok(raw.figures.mystery)
  // Of 2014 no edition had a median, and the answer leaves the figure out.
  assert.equal('median' in body.forecasts[0].targets[1].figures, false)
  assert.ok(first.targets[1].said.every(({ middle, outer }) => middle === null && outer))
  const early = target.said[0], late = target.said.at(-1)!, end = raw.editions.length - 1
  assert.deepEqual([early.edition, early.middle, early.outer], ['2013-03', null, { low: raw.figures.low[0], high: raw.figures.high[0] }])
  assert.deepEqual(late, { edition: '2015-12', corrected: false, middle: raw.figures.median[end], inner: { low: raw.figures['central-low'][end], high: raw.figures['central-high'][end] }, outer: { low: raw.figures.low[end], high: raw.figures.high[end] } })
  assert.deepEqual(first.targets.find(({ period }) => period === '2025')!.said.filter(({ corrected }) => corrected).map(({ edition }) => edition), ['2024-09'])
})

test('the longer run stands beside the measure it is of, and of its own forecaster alone', () => {
  const [rate, growth] = read(BANK).forecasts, [, meetings, quarters, ends] = read(ASKED).forecasts, now = newestOf(rate)
  assert.equal(read(BANK).forecasts.length, 2)
  assert.deepEqual([now.edition, now.targets.map(({ target }) => target.period), now.longer!.middle, newestOf(growth).longer!.middle], ['2026-12', ['2026', '2027', '2028', '2029'], 3, 1.8])
  assert.deepEqual([followedBefore(rate, '2026')!.period, newestOf(read(PRICES).forecasts[0]).longer!.middle, followedBefore(read(PRICES).forecasts[0], '2026')], ['2025', 2, null])
  // Where the year before has none, the one before that does not take its place.
  assert.equal(followedBefore({ ...rate, targets: rate.targets.map((one) => (one.period === '2025' ? { ...one, followed: null, missing: 'not_complete' as const } : one)) }, '2026'), null)
  const without = (period: string) => ({ ...rate, targets: rate.targets.filter((one) => one.period !== period) })
  assert.deepEqual([followedBefore(without('2025'), '2026'), followedBefore(rate, '2027'), followedBefore(rate, rate.targets[0].period)], [null, null, null])
  const followed = { value: 3, says: 'level_at_end' as const, early: false }, of = (every: 'quarter' | 'month' | 'day', ...periods: string[]) => followedBefore({ every, targets: periods.map((period) => ({ period, said: [], followed, missing: null })) }, periods[1])?.period
  assert.deepEqual([of('quarter', '2026-Q4', '2027-Q1'), of('quarter', '2026-Q3', '2027-Q1'), of('month', '2026-12', '2027-01'), of('month', '2026-11', '2027-01'), of('day', '2026-10-28', '2026-12-09')], ['2026-Q4', undefined, '2026-12', undefined, '2026-10-28'])
  // One survey has one longer run, whatever the rhythm of its other targets.
  assert.deepEqual([meetings, quarters, ends].map((one) => newestOf(one).longer!.middle), [3.1, 3.1, 3.1])
  assert.deepEqual(read(JOBS).forecasts[2].longer, [])
  assert.deepEqual(read('macro:qa-union').forecasts[0].longer, [])
  // One nobody has heard of is not drawn as the longer run.
  const other = sent(BANK)
  other.forecasts[1].horizon = 'five-years'
  assert.deepEqual(readInstrumentForecasts(other, BANK).forecasts[0].longer, [])
})

test('what followed is said with what it is, and where there is none, why', () => {
  const [jobs] = read(JOBS).forecasts, [rate] = read(BANK).forecasts, [, meetings, quarters] = read(ASKED).forecasts, [prices] = read(PRICES).forecasts, of = (forecast: typeof jobs, period: string, on: string | null = null) => followedWords(forecast.targets.find((one) => one.period === period)!, forecast, on)
  assert.match(of(jobs, '2024'), /^What followed: \d\.\d%, our average of the months\.$/)
  assert.match(of(jobs, '2025'), /our average of the months, with an early estimate\.$/)
  assert.match(of(rate, '2025'), /^What followed: \d\.\d{1,3}%, the rate at the end of 2025\.$/)
  assert.equal(of(jobs, '2026'), '2026 has not ended.')
  const next = meetings.targets.find(({ missing }) => missing === 'not_ended')!
  assert.match(followedWords(next, meetings, null), /^[A-Z][a-z]{2} \d+, \d{4} is still to come\.$/)
  assert.match(followedWords(next, meetings, '2026-10-01'), / had not come on Oct 1, 2026\.$/)
  assert.equal(of(jobs, '2026', '2026-03-31'), '2026 had not ended on Mar 31, 2026.')
  assert.equal(of(jobs, '2013'), 'The published figures do not cover all of 2013.')
  assert.equal(of(prices, '2025'), 'We hold no figure of this measure to set beside it.')
  assert.match(of(meetings, '2025-06-18'), /^What followed: \d\.\d+%, the rate after the meeting of Jun 18, 2025\.$/)
  assert.deepEqual([unknownIn(meetings), unknownIn(jobs)], [['2025-01-29', '2026-03-19'], []])
  assert.equal(of(meetings, '2025-01-29'), 'The rate after the meeting of Jan 29, 2025 is not known.')
  // Of one just held, it is not about how much of a day the figures cover.
  assert.equal(followedWords({ ...next, missing: 'not_complete' }, meetings, null), `The rate after the meeting of ${formatInstrumentDate(next.period)} is not known.`)
  assert.match(of(quarters, '2025-Q2'), /^What followed: \d\.\d+%, the rate at the end of Q2 2025\.$/)
  const words = followedWords({ ...jobs.targets[3], followed: { value: 2.4, says: 'change_of_averages', early: false }, missing: null }, jobs, null)
  assert.equal(words, 'What followed: 2.4%, our average of the months, against the year before.')
  assert.equal(followedWords({ ...jobs.targets[3], followed: null, missing: 'not_known_then' }, jobs, '2020-02-01'), 'What followed was not known on Feb 1, 2020.')
  // A rate has the decimals it was set with.
  assert.match(followedWords({ ...rate.targets[3], followed: { value: 5.375, says: 'level_at_end', early: false }, missing: null }, rate, null), /5\.375%/)
})

test('a history opens on the last target with what followed, and without any on the first still to end', () => {
  assert.equal(openOn(read(JOBS).forecasts[0]).period, '2025')
  assert.equal(openOn(read(PRICES).forecasts[0]).period, '2026')
  const [rate] = read(BANK).forecasts, paths = pathsOf(rate)
  assert.equal(paths.length, 46)
  assert.deepEqual(paths.at(-1)!.points.map(({ date }) => date), ['2026', '2027', '2028', '2029'])
  // The last edition whose every target ended.
  assert.equal(openPath(rate), '2023-06')
  // The editions of before the medians have no path.
  assert.equal(pathsOf(read(PRICES).forecasts[0])[0].edition, '2015-09')
})

test('those of one forecaster stand together, and a choice names each by what tells it apart', () => {
  const { forecasts } = read(JOBS), groups = groupsOf(forecasts)
  assert.deepEqual(groups.map(({ forecasts: all }) => [all[0].who, all.map(({ name }) => name)]), [['Participants of the committee', ['Unemployment rate', 'PCE inflation without food and energy']], ['Survey of professional forecasters', ['Unemployment rate', 'Unemployment rate in the longer term']]])
  assert.deepEqual(choicesOf(groups[0].forecasts).map(({ label }) => label), ['Unemployment rate', 'PCE inflation without food and energy'])
  // The same measure counted in two ways is told apart by how.
  assert.deepEqual(choicesOf([forecasts[0], { ...forecasts[0], key: 'other', counted: 'average of the year' }]).map(({ label }) => label), ['Unemployment rate, average of the fourth quarter', 'Unemployment rate, average of the year'])
  const twice = [forecasts[0], { ...forecasts[0], key: 'other', who: 'Survey' }], thrice = [forecasts[0], { ...forecasts[0], key: 'other', credit: 'Source: other.' }]
  assert.deepEqual(choicesOf(twice).map(({ label }) => label), ['Participants of the committee', 'Survey'])
  assert.deepEqual(choicesOf(thrice).map(({ label }) => label), ['Unemployment rate, Source: Qa Reserve Board, Summary of Projections.', 'Unemployment rate, Source: other.'])
})

test('the surveys by their own codes: the mean of the answers, or the median with the middle half, by meeting, by quarter and by year', () => {
  const body = sent(ASKED), raw = body.forecasts.find((one: Json) => one.every === 'quarter' && one.horizon === null), { forecasts } = read(ASKED), [committee, meetings, quarters, ends] = forecasts
  assert.deepEqual([meetings, quarters, ends].map((one) => [measureOf(one), one.every, one.middle, one.inner, one.asked]), [
    ['Policy rate, after each meeting', 'day', 'Median', 'Middle half of the answers', 'Each one named the outcome they hold most likely.'],
    ['Policy rate, end of the quarter', 'quarter', 'Median', 'Middle half of the answers', 'Each one named the outcome they hold most likely.'],
    ['Policy rate, end of the year', 'year', 'Median', 'Middle half of the answers', 'Each one named the outcome they hold most likely.'],
  ])
  const sum = raw.targets[3].figures, last = sum.median.length - 1
  assert.deepEqual(quarters.targets[3].said.at(-1), { edition: raw.targets[3].editions.at(-1), corrected: false, middle: sum.median[last], inner: { low: sum['percentile-25'][last], high: sum['percentile-75'][last] }, outer: null })
  assert.equal(committee.inner, 'Central range')
  assert.deepEqual(choicesOf(forecasts).map(({ label }) => label), ['Committee, by year', 'Survey, by meeting', 'Survey, by quarter', 'Survey, by year'])
  // Two surveys are told apart by which they are.
  assert.deepEqual(choicesOf([ends, { ...ends, key: 'other', who: 'Survey of professional forecasters' }]).map(({ label }) => label), ['Survey of market expectations', 'Survey of professional forecasters'])
  assert.deepEqual([olderTargets(meetings), olderTargets(ends), olderEditions(meetings), olderEditions({ ...ends, cut: { targets: false, editions: true } })], ['Older meetings are left out.', null, null, 'Older editions are left out.'])
  // The longer term of a survey has the years it aims at: it is no longer run.
  const [, , , far] = read(JOBS).forecasts, now = newestOf(far)
  assert.deepEqual([far.middle, now.targets.map(({ target }) => target.period), now.longer, far.targets.map(({ said }) => said.length)], ['Average', ['2030'], null, [4, 4, 4, 4, 4, 4, 4]])
})

test('of a path only what is still to come is drawn, and that the rest is left out is said', () => {
  const [, meetings] = read(ASKED).forecasts, [rate] = read(BANK).forecasts, said = newestOf(meetings).targets, ahead = stillAhead(meetings)
  assert.ok(ahead.length < said.length && ahead.every(({ target }) => target.missing === 'not_ended'))
  assert.deepEqual([passedWords(meetings), passedWords(rate), stillAhead(rate).length], ['Meetings held since are left out.', null, 4])
  // One whose dates have all passed is drawn whole.
  const past = { ...meetings, targets: meetings.targets.map((one) => ({ ...one, missing: 'not_counted' as const })) }
  assert.deepEqual([stillAhead(past).length, passedWords(past)], [said.length, 'Every meeting of this edition has been held.'])
  // The one just held stays until the rate it left is there to take its place.
  const held = { ...meetings, targets: meetings.targets.map((one) => (one.period === '2026-12-10' ? { ...one, followed: null, missing: 'not_complete' as const } : one)) }
  assert.deepEqual([stillAhead(held)[0].target.period, stillAhead(held).length, passedWords(held)], ['2026-12-10', ahead.length + 1, null])
  assert.equal(passedWords({ ...rate, targets: rate.targets.map((one) => ({ ...one, missing: 'not_complete' as const })) }), 'Every year of this edition has ended.')
})

test('a year that has ended stays on the path until its value comes, and leaves with it', () => {
  const [rate] = read(BANK).forecasts, drawn = (change: Partial<Target>) => { const one = { ...rate, targets: rate.targets.map((target) => (target.period === '2026' ? { ...target, ...change } : target)) }; return [stillAhead(one).map(({ target }) => target.period), passedWords(one)] }
  assert.deepEqual(drawn({}), [['2026', '2027', '2028', '2029'], null])
  for (const missing of ['not_complete', 'not_known_then'] as const) assert.deepEqual(drawn({ missing }), [['2026', '2027', '2028', '2029'], null], missing)
  const followed = rate.targets.find((target) => target.followed)!.followed
  // One whose value came, or never will.
  for (const change of [{ followed, missing: null }, { missing: 'not_counted' as const }]) assert.deepEqual(drawn(change), [['2027', '2028', '2029'], 'Years that ended since are left out.'])
})

test('the mean of the answers is drawn with one decimal, and every other figure as it was given', () => {
  const [rate] = read(BANK).forecasts, [, , , far] = read(JOBS).forecasts
  assert.deepEqual([far.unit, far.drawnUnit, rate.drawnUnit], [{ kind: 'percent', decimals: 1, most: 3 }, { kind: 'percent', decimals: 1, most: 1 }, rate.unit])
})

test('the page has its own order: the own forecast before a survey, then the newest edition, and a longer horizon last', () => {
  const one = (key: string, main: boolean, far: boolean, measure: string, every: 'year' | 'quarter' | 'month' | 'day', edition = '2026-12', survey = false) => ({ key, main, far, survey, measure, every, edition })
  const all = [one('survey far', true, true, 'rate', 'year', '2027-01', true), one('survey', true, false, 'rate', 'day', '2027-01', true), one('far core', false, true, 'core', 'year'), one('core', false, false, 'core', 'year'), one('far', true, true, 'rate', 'year'), one('years', true, false, 'rate', 'year'), one('other', true, false, 'price', 'month'), one('quarters', true, false, 'rate', 'quarter'), one('more years', true, false, 'rate', 'year'), one('meetings', true, false, 'rate', 'day'), one('older meetings', true, false, 'rate', 'day', '2026-10'), one('last year', true, false, 'rate', 'day', '2025-12')]
  assert.deepEqual(inOrder(all).map(({ key }) => key), ['meetings', 'quarters', 'years', 'more years', 'other', 'older meetings', 'last year', 'core', 'survey', 'far', 'far core', 'survey far'])
  assert.deepEqual(read(JOBS).forecasts.map(measureOf), ['Unemployment rate, average of the fourth quarter', 'PCE inflation without food and energy, fourth quarter to fourth quarter', 'Unemployment rate, average of the year', 'Unemployment rate in the longer term, average of the year'])
})

test('a page opens on the same forecast whichever edition comes next', () => {
  // The rows of the Fed and of the ECB, in the order of the backend, with the editions of the months to come.
  const row = (key: string, survey: boolean, edition: string, every: 'year' | 'quarter' | 'day' = 'year', far = false) => ({ key, main: true, far, survey, measure: key.startsWith('ecb staff') ? 'short_term_rate_assumption' : 'policy_rate', every, edition })
  const fed = (own: string, survey: string) => inOrder([row('by meeting', true, survey, 'day'), row('by quarter', true, survey, 'quarter'), row('by year', true, survey), row('committee', false, own)]).map(({ key }) => key)
  for (const [own, survey] of [['2026-12', '2026-10'], ['2026-12', '2026-12'], ['2026-12', '2027-01'], ['2026-12', '2027-03'], ['2027-03', '2027-03'], ['2027-03', '2027-04']]) assert.deepEqual(fed(own, survey), ['committee', 'by meeting', 'by quarter', 'by year'], `${own} ${survey}`)
  const ecb = (own: string, survey: string) => inOrder([row('longer', true, survey, 'year', true), row('survey', true, survey), row('ecb staff', false, own)]).map(({ key }) => key)
  for (const [own, survey] of [['2026-12', '2026-10'], ['2026-12', '2027-01'], ['2027-03', '2027-01'], ['2027-03', '2027-04']]) assert.deepEqual(ecb(own, survey), ['ecb staff', 'survey', 'longer'], `${own} ${survey}`)
})

test('the chapters of an indicator have that order too, with a survey newer than the own', () => {
  const body = sent(JOBS), next = (list: string[]) => list.map((edition) => (edition === '2026-10' ? '2027-01' : edition))
  for (const item of body.forecasts) if (item.by === 'survey') {
    for (const one of item.editions) [one.edition] = next([one.edition])
    for (const target of item.targets) target.editions = next(target.editions)
  }
  const groups = groupsOf(readInstrumentForecasts(body, JOBS).forecasts)
  assert.deepEqual(groups.map(({ forecasts }) => [forecasts[0].who, newestOf(forecasts[0]).edition]), [['Participants of the committee', '2026-12'], ['Survey of professional forecasters', '2027-01']])
})

test('a code nobody knows is told to the log: a figure is left out, and another code is told by the title', () => {
  const keep = console.error, told: string[] = []
  console.error = (...words: unknown[]) => { told.push(words.join(' ')) }
  const after = (id: string, change: (body: Json) => void) => { const body = sent(id); change(body); told.length = 0; return readInstrumentForecasts(body, id).forecasts }
  try {
    read(ASKED)
    assert.deepEqual(told, [])
    const mode = (one: Json) => { one.figures = [{ key: 'mode', title: 'Qa' }]; for (const target of one.targets) target.figures = { mode: target.editions.map(() => 1) } }
    assert.equal(after(ASKED, (body) => mode(body.forecasts[5])).length, 3)
    assert.deepEqual(told, ['[forecasts] A figure without words here is left out: policy_rate_forecast mode', '[forecasts] A forecast is left out: policy_rate_forecast survey market-expectations mode'])
    assert.deepEqual(after(BANK, (body) => { body.forecasts[1].horizon = 'five-years' })[0].longer, [])
    assert.match(told.join(), /A forecast is left out: policy_rate_forecast participants five-years/)
    const [, , , far] = after(JOBS, (body) => { body.forecasts[2].horizon = 'five-years' })
    assert.equal(measureOf(far), 'Qa Land unemployment rate in the longer term, average of the year: mean of those asked')
    const [, asked] = after(ASKED, (body) => { body.forecasts[5].says = 'least-likely' })
    assert.deepEqual([measureOf(asked), asked.asked], ['Qa rate after each meeting: median projection of those asked', null])
    assert.deepEqual(told, ['[forecasts] A code without words here: says least-likely'])
    after(ASKED, (body) => { body.forecasts[0].by = 'panel' })
    assert.deepEqual(told, ['[forecasts] A code without words here: by panel'])
  } finally { console.error = keep }
})

test('none, still to be collected and not known then are three things', () => {
  assert.deepEqual([read('macro:qa-quiet'), read('central-bank:qa-still'), read('macro:qa-year', '2025-12-31')].map((came) => [came.missing, came.on, areHeld(came)]), [['none', null, false], ['building', null, false], ['then', '2025-12-31', true]])
  assert.deepEqual([areHeld(null), areHeld(read(JOBS)), read(JOBS).missing], [false, true, null])
})

test('an answer that is not the contract is refused whole', () => {
  const broken: [string, (body: Json) => void][] = [
    ['every', (body) => { body.forecasts[0].every = 'fortnight' }],
    ['kind', (body) => { body.forecasts[0].kind = 'guess' }],
    ['main', (body) => { delete body.forecasts[0].main }],
    ['editions', (body) => { body.forecasts[0].editions.reverse() }],
    ['edition', (body) => { body.forecasts[0].editions[0].edition = 'spring' }],
    ['targets', (body) => { body.forecasts[0].targets.reverse() }],
    ['median', (body) => { body.forecasts[0].targets[5].figures.median.pop() }],
    ['central-low', (body) => { body.forecasts[0].targets[5].figures['central-low'][3] = 99 }],
    ['missing', (body) => { body.forecasts[0].targets[5].missing = 'lost' }],
    ['missing', (body) => { body.forecasts[0].targets[5].followed = null; body.forecasts[0].targets[5].missing = null }],
    ['editions', (body) => { body.forecasts[0].targets[5].editions[0] = '1999-01' }],
    ['targets[5].editions', (body) => { const { editions } = body.forecasts[0].targets[5]; [editions[0], editions[1]] = [editions[1], editions[0]] }],
    ['forecasts', (body) => { body.forecasts.push(body.forecasts[0]) }],
    ['says', (body) => { body.forecasts[0].targets[5].followed.says = 'guess' }],
    ['instrument', (body) => { body.instrument.id = PRICES }],
  ]
  for (const [where, change] of broken) {
    const body = sent(JOBS)
    change(body)
    assert.throws(() => readInstrumentForecasts(body, JOBS), (error) => error instanceof AnswerError && error.message.includes(where), where)
  }
})


async function withBackend(reply: (path: string, search: URLSearchParams) => Sent | Error | Promise<Sent>, run: (asked: string[], said: string[]) => Promise<void>) {
  const keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, error: console.error }, asked: string[] = [], said: string[] = []
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  console.error = (...words) => { said.push(words.join(' ')) }
  globalThis.fetch = async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    asked.push(decodeURIComponent(url.pathname) + url.search)
    const answer = await reply(decodeURIComponent(url.pathname), url.searchParams)
    if (answer instanceof Error) throw answer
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

const whole = (path: string, search: URLSearchParams): Sent => instrumentForecastsFixture(path, search) ?? { status: 404, body: {} }

test('each way of failing is one the page knows, and one request serves a page', () => withBackend(whole, async (asked, said) => {
  const stateOf = async (id: string, on: string | null = null) => { const came = await instrumentForecasts(id, on); return came.state === 'ready' ? came.data?.missing ?? (came.data ? 'held' : null) : came.state }
  assert.deepEqual(await Promise.all([JOBS, 'macro:qa-quiet', 'macro:qa-brief', 'macro:qa-limit', 'macro:qa-down', 'macro:qa-broken'].map((id) => stateOf(id))), ['held', 'none', null, 'limit', 'failed', 'failed'])
  assert.ok(said.some((line) => /^\[forecasts\].*every/.test(line)), said.join())
  assert.deepEqual([await stateOf(JOBS, '2016-01-01'), await stateOf(JOBS, '2010-01-01')], ['held', 'unkept'])
  asked.length = 0
  for (const id of ['macro:../x', 'JOBS', 'macro:']) assert.equal(await stateOf(id), null, id)
  assert.equal(await stateOf(JOBS, 'yesterday'), null)
  assert.deepEqual(asked, [])
}))

test('a page has the tab for what the backend holds, and when nobody can say', () => withBackend(whole, async () => {
  assert.deepEqual(await Promise.all([JOBS, 'macro:qa-year', 'macro:qa-quiet', 'macro:qa-brief', 'macro:qa-down', 'macro:qa-limit'].map(hasForecasts)), [true, true, false, false, true, true])
}))

test('a past day has the editions out by then, and nothing that followed after it', () => {
  const [jobs] = read(JOBS, '2024-10-01').forecasts
  assert.deepEqual([jobs.editions.at(-1), jobs.targets.at(-1)!.period, followedWords(jobs.targets.find(({ period }) => period === '2024')!, jobs, '2024-10-01')], ['2024-09', '2027', '2024 had not ended on Oct 1, 2024.'])
})
