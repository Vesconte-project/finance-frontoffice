import assert from 'node:assert/strict'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { comparedYears, differenceView, jobGuard, parseComparison, parseRunsParam, pickableRuns, readRunsParam, sharedAxis } from '../lib/model-lab/compare'
import { ModelLabError, type CompareRef, type VariantDetail } from '../lib/model-lab/contract'
import { changedEngines, enginesNote, receiptEngines } from '../lib/model-lab/engine-words'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, type FixtureState } from '../lib/model-lab/fixtures/source'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { testId } from '../lib/model-lab/fixtures/theses'
import { labHref } from '../lib/model-lab/ia'
import { reasonText, reasonWord } from '../lib/model-lab/results'
import { periodsView } from '../lib/model-lab/results-view'
import { periodCountText, periodsDifferText } from '../lib/model-lab/test-periods'

const A = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
const B = '7a1c2d3e-4f50-4617-8899-aabbccddeeff'

const estimate = (point: number | null, interval: [number, number] | null, reason: string | null = null) =>
  ({ point, interval_90: interval, point_unavailable: point === null ? reason : null, interval_unavailable: interval ? null : reason })

/** The snake_case answer finance-backend #156 serves (`CompareResponse`). */
function payload(patch: Record<string, unknown> = {}) {
  const same = (fact: string, value: Record<string, unknown>) => ({ fact, state: 'same', a: value, b: value })
  return {
    version: 1,
    a: { test_id: A, thesis_id: A, variant_id: 'v001', status: 'completed' },
    b: { test_id: B, thesis_id: A, variant_id: 'v002', status: 'completed' },
    comparable: true,
    facts: [
      same('period', { start: '2025-01-02', end: '2025-12-31' }),
      same('snapshot', { dataset_sha256: 'c4e90b17a2f6' }),
      same('benchmark', { symbol: 'SPY', type: 'total_return', return_basis: 'total_return' }),
      same('costs', { costs_enabled: true, transaction_cost_bps: 5, slippage_bps: 2 }),
    ],
    facts_differ: [],
    facts_unknown: [],
    config_diff: [{ key: 'model', label: 'Method', a: 'Logistic regression', b: 'Random forest' }],
    difference: {
      version: 1, method: 'stationary_block_bootstrap', seed: 259, resamples: 512, mean_block_length_days: 2,
      mean_block_length_rule: 'ceil_cube_root_trading_days', shared_days: 2, a_only_days: 0, b_only_days: 0,
      dates: ['2025-01-02', '2025-01-03'], daily: [0.001, -0.0005],
      total_points: estimate(0.05, null, 'too_few_trading_days'), annualized_mean_points: estimate(6.3, null, 'too_few_trading_days'),
      calendar_years: [{ year: 2025, a_return: 0.2, b_return: 0.15, difference_points: 0.05, days: 2, first_date: '2025-01-02', last_date: '2025-01-03' }],
    },
    unavailable: {},
    ...patch,
  }
}

const parse = (value: unknown) => parseComparison(camelizeKeys(value))
const refused = (value: unknown) => assert.throws(() => parse(value), (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')

test('a comparable answer keeps its facts, settings and A − B', () => {
  const c = parse(payload())
  assert.equal(c.comparable, true)
  assert.deepEqual(c.facts?.map((f) => f.state), ['same', 'same', 'same', 'same'])
  assert.equal(c.configDiff?.[0].label, 'Method')
  assert.equal(c.difference?.totalPoints.point, 0.05)
  assert.equal(c.difference?.totalPoints.intervalUnavailable, 'too_few_trading_days')
  assert.equal(c.difference?.calendarYears[0].differencePoints, 0.05)
})

test('a run on another period is not comparable and carries no difference', () => {
  const facts = payload().facts.map((f) => (f.fact === 'period' ? { ...f, state: 'differs', b: { start: '2024-01-02', end: '2025-12-31' } } : f))
  const c = parse(payload({ comparable: false, facts, facts_differ: ['period'], difference: null, unavailable: { difference: 'not_comparable' } }))
  assert.equal(c.difference, null)
  assert.deepEqual(c.factsDiffer, ['period'])
  // A difference served next to a fact that differs is refused: never shown re-based.
  refused(payload({ comparable: false, facts, facts_differ: ['period'] }))
  // "comparable" must agree with the four facts.
  refused(payload({ facts }))
})

test('settings that differ: the lengths in calendar days say so, as on the run\'s own page (ENG-1522)', () => {
  const rows = [
    { key: 'train', label: 'Learning window', a: '252 days', b: '504 days' }, { key: 'test', label: 'Test period length', a: '21 days', b: null },
    { key: 'embargo', label: 'Gap', a: '5 days', b: '60 days' },
  ]
  assert.deepEqual(parse(payload({ config_diff: rows })).configDiff?.map((r) => [r.a, r.b]), [
    ['252 calendar days, about 8 months', '504 calendar days, about 17 months'], ['21 calendar days', null], ['5 days', '60 days'],
  ])
})

const PERIODS = (scored: number, planned: number) => ({ version: 1, planned, scored, left_out: planned - scored, reasons: planned > scored ? [{ reason: 'outcome_seen_once', count: planned - scored }] : [] })

test('each side says how many of its test periods were scored: a count, why not, or nothing from an older backend', () => {
  const read = (a: Record<string, unknown>, b: Record<string, unknown> = {}) => parse(payload({ a: { ...payload().a, ...a }, b: { ...payload().b, ...b } }))
  const old = read({})
  assert.deepEqual([periodsView(old.a), periodsView(old.b), periodsDifferText(old.a.testPeriods, old.b.testPeriods)], [null, null, null])
  const both = read({ test_periods: PERIODS(117, 120), unavailable: {} }, { test_periods: PERIODS(12, 12), unavailable: {} })
  const count = (view: ReturnType<typeof periodsView>) => (view?.kind === 'value' ? periodCountText(view.periods) : view?.why.detail)
  assert.deepEqual([count(periodsView(both.a)), count(periodsView(both.b))], ['117 of 120', '12 of 12'])
  assert.equal(periodsDifferText(both.a.testPeriods, both.b.testPeriods), 'A had 117 of 120 test periods scored, and B 12 of 12.')
  // The same share is not the same count, and the same count needs no sentence.
  assert.equal(periodsDifferText(read({ test_periods: PERIODS(6, 6) }).a.testPeriods, both.b.testPeriods), 'A had 6 of 6 test periods scored, and B 12 of 12.')
  assert.equal(periodsDifferText(both.b.testPeriods, both.b.testPeriods), null)
  // Null with its reason, on one side: that side says why, and no sentence compares a count with none.
  const one = read({ test_periods: null, unavailable: { test_periods: 'not_exported' } }, { test_periods: PERIODS(12, 12), unavailable: {} })
  assert.equal(count(periodsView(one.a)), reasonText('not_exported'))
  assert.equal(periodsDifferText(one.a.testPeriods, one.b.testPeriods), null)
  // A block that does not fit fails alone.
  const bad = read({ test_periods: { ...PERIODS(117, 120), scored: 118 } })
  assert.deepEqual([bad.a.testPeriods, bad.a.unavailable, bad.comparable], [null, { testPeriods: 'detail_part_unreadable' }, true])
})

test('the fixtures play the periods of both sides, and of a side that expired', async () => {
  const pair = [{ testId: testId('one-2'), variantId: null }, { testId: resultsId('set-unproven'), variantId: 'v002' }] as const
  const read = async (periods: FixtureState['periods'], [a, b]: readonly [CompareRef, CompareRef] = pair) => {
    resetFixtureWorld()
    const c = parseComparison(JSON.parse(JSON.stringify(await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, periods }).compareRuns(a, b))))
    return [c.a, c.b].map((s) => (s.testPeriods ? periodCountText(s.testPeriods) : s.testPeriods === null ? s.unavailable?.testPeriods : 'absent'))
  }
  assert.deepEqual(await read('absent'), ['absent', 'absent'])
  assert.deepEqual(await read('all'), ['12 of 12', '12 of 12'])
  assert.deepEqual(await read('missing'), ['not_exported', 'not_exported'])
  const [a, b] = await read('left-out')
  assert.equal(a, '8 of 12')
  assert.notEqual(a, b)
  // A side whose results expired takes the other side's count with it, each for its own reason.
  const gone = [pair[0], { testId: resultsId('set-expired'), variantId: 'v001' }] as const
  assert.deepEqual(await read('left-out', gone), ['other_run_expired', 'results_expired'])
  assert.deepEqual(await read('absent', gone), ['absent', 'absent'])
})

test('one side expired: "Removed" is said of the run that was, and never of the one that is still there', () => {
  const side = (reason: string) => {
    const c = parse(payload({ a: { ...payload().a, test_periods: null, unavailable: { test_periods: reason } } }))
    const view = periodsView(c.a)
    return view?.kind === 'missing' ? view.why : null
  }
  assert.deepEqual(side('results_expired'), { word: 'Removed', detail: 'Removed after its retention period.' })
  assert.deepEqual(side('other_run_expired'), { word: 'Not compared', detail: 'The other run was removed, so nothing is compared.' })
  // The run, its results and its receipt went the same way: one word, whichever of them the code names.
  for (const code of ['test_expired', 'test_purged']) assert.deepEqual([reasonWord(code), reasonText(code)], [reasonWord('results_expired'), reasonText('results_expired')], code)
})

test('an expired side has no facts; unknown values and shapes are refused', () => {
  const gone = 'results_expired'
  const c = parse(payload({ comparable: false, facts: null, config_diff: null, difference: null, unavailable: { facts: gone, config_diff: gone, difference: gone } }))
  assert.equal(c.facts, null)
  refused(payload({ version: 2 }))
  refused(payload({ facts: payload().facts.slice(1) }))
  refused(payload({ facts: payload().facts.map((f) => (f.fact === 'benchmark' ? { ...f, a: { ...f.a, type: 'index' } } : f)) }))
  refused(payload({ facts: payload().facts.map((f) => (f.fact === 'costs' ? { ...f, state: 'similar' } : f)) }))
  refused({ ...payload(), difference: { ...payload().difference, daily: [0.001] } })
  refused({ ...payload(), difference: { ...payload().difference, total_points: estimate(0.05, [0.2, 0.1]) } })
  // New fields are ignored (README rule 3).
  assert.equal(parse({ ...payload(), served_at: 'later' }).comparable, true)
})

test('the paired difference v2 carries its expanded percentile; a v2 without it is refused', () => {
  const v2 = { ...payload().difference, version: 2, interval_rule: 'expanded_percentile', independent_blocks: 12, interval_tail: 0.0303, label_horizon_days: 20 }
  const c = parse(payload({ difference: v2 }))
  assert.equal(c.difference?.version, 2)
  assert.equal(c.difference?.intervalTail, 0.0303)
  assert.equal(c.difference?.labelHorizonDays, 20)
  // No resampling: no blocks and no tail; neither run recorded a horizon.
  assert.equal(parse(payload({ difference: { ...v2, resamples: 0, independent_blocks: null, interval_tail: null, label_horizon_days: null } })).difference?.intervalTail, null)
  refused(payload({ difference: { ...payload().difference, version: 2 } }))
  refused(payload({ difference: { ...v2, interval_rule: 'percentile' } }))
  refused(payload({ difference: { ...v2, interval_tail: 0.1 } }))
  refused(payload({ difference: { ...v2, independent_blocks: 1 } }))
  refused(payload({ difference: { ...v2, version: 3 } }))
})

test('the address names up to two runs and a variant; anything else is dropped', () => {
  assert.deepEqual(parseRunsParam(`${A}:v003,${B}`), [{ testId: A, variantId: 'v003' }, { testId: B, variantId: null }])
  assert.deepEqual(parseRunsParam(`${A},not-a-run`), [{ testId: A, variantId: null }])
  assert.deepEqual(parseRunsParam(`${A}:3`), [])
  assert.deepEqual(parseRunsParam(undefined), [])
  const href = labHref.compare({ testId: A, variantId: 'v003' }, { testId: B })
  assert.deepEqual(parseRunsParam(new URL(href, 'https://x.test').searchParams.get('runs') ?? undefined), [{ testId: A, variantId: 'v003' }, { testId: B, variantId: null }])
})

test('the fixtures play the route: one shape the parser accepts, comparable on one thesis, not across two', async () => {
  resetFixtureWorld()
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const across = await source.compareRuns({ testId: testId('one-1'), variantId: null }, { testId: testId('one-2'), variantId: null })
  assert.equal(across.comparable, false)
  assert.ok(across.factsDiffer.includes('snapshot'))
  assert.equal(across.difference, null)
  parseComparison(JSON.parse(JSON.stringify(across)))
  const within = await source.compareRuns({ testId: testId('one-2'), variantId: null }, { testId: resultsId('set-unproven'), variantId: 'v002' })
  assert.equal(within.comparable, true, JSON.stringify(within.facts))
  assert.ok(within.difference && within.difference.sharedDays > 30)
  assert.ok(within.difference.totalPoints.interval90)
  parseComparison(JSON.parse(JSON.stringify(within)))
  // A set needs its variant.
  await assert.rejects(source.compareRuns({ testId: resultsId('set-unproven'), variantId: null }, { testId: testId('one-2'), variantId: null }), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
})

/* ---------- one axis, and the years (ENG-1723) ---------- */

/** Three signals at the turn of a year, and the days their returns end at the next close and at the open after it. */
const SIGNALS = ['2025-12-29', '2025-12-30', '2025-12-31']
const NEXT = ['2025-12-30', '2025-12-31', '2026-01-02']
const AFTER = ['2025-12-31', '2026-01-02', '2026-01-05']

const run = (dates: readonly string[] | null, datedBy?: VariantDetail['datedBy']) =>
  ({ dates, series: { netEquity: [1.01, 0.95, 0.96] }, ...(datedBy ? { datedBy } : {}) }) as unknown as VariantDetail
const OLD = run(SIGNALS, 'signal_day')
const NEW = run(AFTER, 'return_end')
const SAME_CLOSE = run(NEXT, 'return_end')

/** The difference as served for those days of signal, joined and dated by them. */
const apart = (patch: Record<string, unknown> = {}) => {
  const year = { year: 2025, a_return: -4.55, b_return: -4.55, difference_points: 0, days: 3, first_date: SIGNALS[0], last_date: SIGNALS[2] }
  return parse(payload({ difference: { ...payload().difference, shared_days: 3, dates: SIGNALS, daily: [0, 0, 0], calendar_years: [year], ...patch } })).difference!
}

test('two runs that share every day are drawn on one axis, whatever each is dated by', () => {
  // An old run beside a new one, either way round: the day of the signal is the axis, and the page says why.
  assert.deepEqual(sharedAxis(OLD, NEW, apart()), { dates: SIGNALS, note: 'By the day of each signal: run A did not record when its returns end.' })
  assert.deepEqual(sharedAxis(NEW, OLD, apart()), { dates: SIGNALS, note: 'By the day of each signal: run B did not record when its returns end.' })
  // Two new runs that trade at different moments.
  assert.deepEqual(sharedAxis(NEW, SAME_CLOSE, apart()), { dates: SIGNALS, note: 'By the day of each signal: the returns of A and B end on different days.' })
  // The same dates served stay the axis, as each run's own page draws them, and there is nothing to say: two new runs, two old ones, an older backend.
  assert.deepEqual(sharedAxis(NEW, run(AFTER, 'return_end'), apart()), { dates: AFTER, note: null })
  assert.deepEqual(sharedAxis(OLD, OLD, apart()), { dates: SIGNALS, note: null })
  assert.deepEqual(sharedAxis(run(SIGNALS), run(SIGNALS), apart()), { dates: SIGNALS, note: null })
})

test('two runs that do not share every day keep a chart each, even when the dates they serve look alike', () => {
  const two = { shared_days: 2, dates: SIGNALS.slice(1), daily: [0, 0], calendar_years: [] }
  assert.equal(sharedAxis(OLD, NEW, apart({ ...two, a_only_days: 1, b_only_days: 1 })), null)
  assert.equal(sharedAxis(OLD, NEW, apart({ a_only_days: 1 })), null)
  assert.equal(sharedAxis(OLD, NEW, apart({ b_only_days: 1 })), null)
  // A returns by its signals, B by their ends, a session apart: the same calendar days, and not the same rows.
  assert.equal(sharedAxis(run(NEXT, 'signal_day'), SAME_CLOSE, apart({ ...two, a_only_days: 1, b_only_days: 1 })), null)
  // Curves of another length than the shared days have no day to stand on.
  assert.equal(sharedAxis(OLD, run(AFTER.slice(0, 2), 'return_end'), apart()), null)
  assert.equal(sharedAxis(run(AFTER.slice(0, 2), 'return_end'), OLD, apart()), null)
  // Without the difference only the same dates that mean the same are known to join.
  assert.deepEqual(sharedAxis(OLD, run(SIGNALS), null), { dates: SIGNALS, note: null })
  assert.equal(sharedAxis(OLD, NEW, null), null)
  assert.equal(sharedAxis(run(NEXT, 'signal_day'), SAME_CLOSE, null), null)
  // No days, or no curve.
  assert.equal(sharedAxis(run(null), NEW, apart()), null)
  assert.equal(sharedAxis(OLD, null, apart()), null)
  assert.equal(sharedAxis({ ...OLD, series: null }, NEW, apart()), null)
})

test('the years of a comparison say what they count when a run counts its own another way', () => {
  const says = (who: string) => `Here a year counts the returns of the signals given in it. ${who} counts the returns that end in it, so there the signals of the last one or two trading days of a year count in the next one.`
  assert.equal(comparedYears(OLD, NEW, apart()), says('The page of run B'))
  assert.equal(comparedYears(NEW, OLD, apart()), says('The page of run A'))
  assert.equal(comparedYears(NEW, SAME_CLOSE, apart()), says('The page of each run'))
  // Both pages count by the signal too, or an older backend.
  assert.equal(comparedYears(OLD, OLD, apart()), null)
  assert.equal(comparedYears(run(SIGNALS), run(SIGNALS), apart()), null)
  // Years that the platform dates by the end of the returns: the sentence would be false, so it goes.
  const byEnd = { year: 2025, a_return: 1, b_return: 1, difference_points: 0, days: 1, first_date: AFTER[0], last_date: AFTER[0] }
  assert.equal(comparedYears(NEW, NEW, apart({ calendar_years: [byEnd] })), null)
  assert.equal(comparedYears(NEW, NEW, apart({ calendar_years: [] })), null)
  assert.equal(comparedYears(NEW, NEW, null), null)
})

test('the fixtures play it: an old run beside a set made by the rule of today share their days and one axis', async () => {
  resetFixtureWorld()
  const pair = [{ testId: testId('one-2'), variantId: null }, { testId: resultsId('set-unproven'), variantId: 'v002' }] as const
  const seen = async (days: 'mixed' | 'new' | 'old' | 'absent') => {
    const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, days })
    const c = parseComparison(JSON.parse(JSON.stringify(await source.compareRuns(...pair))))
    const single = await source.getTestResults(pair[0].testId)
    const [a, b] = [await source.getVariantDetail(pair[0].testId, single.variants[0].id), await source.getVariantDetail(pair[1].testId, 'v002')]
    assert.equal(c.comparable, true)
    assert.deepEqual([c.difference!.aOnlyDays, c.difference!.bOnlyDays], [0, 0])
    return { a, b, difference: c.difference!, axis: sharedAxis(a, b, c.difference), years: comparedYears(a, b, c.difference) }
  }
  const mixed = await seen('mixed')
  assert.deepEqual([mixed.a.datedBy, mixed.b.datedBy], ['signal_day', 'return_end'])
  // Each return of the new run ends after its signal, always later than the one before.
  assert.ok(mixed.b.dates!.every((day, i) => day > mixed.a.dates![i] && (i === 0 || day > mixed.b.dates![i - 1])))
  assert.deepEqual(mixed.axis, { dates: mixed.difference.dates, note: 'By the day of each signal: run A did not record when its returns end.' })
  assert.match(mixed.years!, /The page of run B counts/)
  const fresh = await seen('new')
  assert.deepEqual(fresh.axis, { dates: fresh.a.dates, note: null })
  assert.notDeepEqual(fresh.axis!.dates, fresh.difference.dates)
  assert.match(fresh.years!, /The page of each run counts/)
  for (const days of ['old', 'absent'] as const) {
    const before = await seen(days)
    assert.deepEqual([before.axis, before.years], [{ dates: before.difference.dates, note: null }, null])
  }
})

test('the address is read strictly: two good parts, or the page says how to pick', () => {
  assert.equal(readRunsParam(`${A},${B}`).valid, true)
  assert.equal(readRunsParam(`${A}:v001,${B}:v002`).valid, true)
  // One side is a valid start (a run's "Compare with…"); the page then offers runs of its job.
  assert.deepEqual(readRunsParam(A), { refs: [{ testId: A, variantId: null }], valid: true })
  for (const bad of [undefined, '', 'nope', `${A},not-a-run`, `${A}:3`, `${A},${B},${A}`, [] as string[]]) assert.equal(readRunsParam(bad).valid, false, String(bad))
})

const withJobs = (a: string | null, b: string | null, state: 'same' | 'differs' | 'unknown') =>
  parse(payload({ job_fact: { state, a: { job: a }, b: { job: b } } }))

test('the job guard passes only two recorded, equal jobs', () => {
  const same = jobGuard(withJobs('beat', 'beat', 'same'))
  assert.equal(same.state, 'same')
  assert.equal(same.line, null)
  // The fact row, when the backend serves it as the fifth row, reads the same.
  const row = (state: string, a: string | null, b: string | null) => ({ fact: 'job', state, a: { job: a }, b: { job: b } })
  const fifth = parse(payload({ facts: [...payload().facts, row('same', 'rise', 'rise')] }))
  assert.equal(jobGuard(fifth).state, 'same')
})

test('different jobs lead with one honest line and name both; no job is guessed', () => {
  const differs = jobGuard(withJobs('beat', 'rise', 'differs'))
  assert.equal(differs.state, 'differs')
  assert.equal(differs.line?.lead, 'These runs do different jobs.')
  assert.match(differs.line?.reason ?? '', /A does beat, B does rise\. Their results are not compared\./)
  // A backend that says "same" about two different words is not believed.
  assert.equal(jobGuard(withJobs('beat', 'rise', 'same')).state, 'differs')
  // A job not recorded, or a backend that does not serve the guard yet, is unknown, never the same.
  assert.equal(jobGuard(withJobs('beat', null, 'unknown')).state, 'unknown')
  assert.equal(jobGuard(withJobs(null, null, 'same')).state, 'unknown')
  assert.equal(jobGuard(parse(payload())).state, 'unknown')
  assert.match(jobGuard(parse(payload())).line?.reason ?? '', /not recorded/)
  for (const g of [differs, jobGuard(parse(payload()))]) for (const sentence of [g.line!.lead, g.line!.reason].flatMap((t) => t.split(/(?<=\.)\s+/))) assert.ok(sentence.split(/\s+/).length <= 20, sentence)
})

test('the fixtures serve the guard: the same job passes, another job or none withholds', async () => {
  resetFixtureWorld()
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const one = (key: string) => ({ testId: testId(key), variantId: null })
  // winners (beat) with winners (a set's variant): the same job.
  const same = await source.compareRuns(one('one-1'), { testId: resultsId('set-1'), variantId: 'v001' })
  assert.equal(same.comparable, true, JSON.stringify(same.facts))
  assert.ok(same.difference)
  assert.deepEqual([same.jobFact?.a.job, same.jobFact?.b.job, jobGuard(parseComparison(JSON.parse(JSON.stringify(same)))).state], ['beat', 'beat', 'same'])
  // The e2e path: the run against variant v002, comparable, with settings that changed.
  const v2 = await source.compareRuns(one('one-1'), { testId: resultsId('set-1'), variantId: 'v002' })
  assert.equal(v2.comparable, true, JSON.stringify(v2.facts))
  assert.ok((v2.configDiff?.length ?? 0) > 0 && v2.difference)
  // ENG-623: one run before the change of inputs, one after it, as the backend names them.
  const rows = async (inputs: 'same' | 'tables' | 'families') => {
    const c = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, inputs }).compareRuns(one('one-1'), { testId: resultsId('set-1'), variantId: 'v002' })
    return parseComparison(JSON.parse(JSON.stringify(c))).configDiff!.filter((r) => r.key === 'inputs')
  }
  assert.deepEqual(await rows('same'), [])
  assert.deepEqual(await rows('tables'), [{ key: 'inputs', label: 'Inputs', a: 'slope_sma_200_20, adv_20', b: 'slope_sma_200_20_pct, cs_rank_traded_value_20' }])
  assert.equal((await rows('families'))[0].a, 'No other inputs')
  // winners (beat) with cheap (rise): two jobs.
  const differs = await source.compareRuns(one('one-1'), one('one-3'))
  assert.equal(jobGuard(parseComparison(JSON.parse(JSON.stringify(differs)))).state, 'differs')
  // quiet (fall-less) has no job: unknown.
  const unknown = await source.compareRuns(one('one-1'), one('one-2'))
  assert.equal(jobGuard(parseComparison(JSON.parse(JSON.stringify(unknown)))).state, 'unknown')
  // The thesis page serves each thesis's job to the run picker.
  const detail = await source.getThesis((await source.getTestResults(testId('one-1'))).thesisId)
  assert.equal(detail.summary.job, 'beat')
  assert.ok(detail.tests.every((t) => t.job === 'beat'))
})

test('the difference reads the served reason: a plan reason locks it in its words, any other says why, on every plan', () => {
  // finance-backend sets the plan reason only when the difference would otherwise be worked out.
  assert.deepEqual(differenceView({ difference: null, unavailable: { difference: 'internal_plan_required' } }), { state: 'locked', reason: 'Not shown on your plan.' })
  // Free reads the Pro plan reason, the block's minimum plan.
  assert.deepEqual(differenceView({ difference: null, unavailable: { difference: 'pro_plan_required' } }), { state: 'locked', reason: 'Shown on the Pro plan and above.' })
  // A Free reader of runs that differ reads why they differ, never a plan lock (no local plan word).
  assert.deepEqual(differenceView({ difference: null, unavailable: { difference: 'not_comparable' } }), { state: 'not_evaluated', reason: 'The runs differ on a fact above.' })
  assert.deepEqual(differenceView({ difference: null, unavailable: { difference: 'jobs_differ' } }), { state: 'not_evaluated', reason: 'These runs do different jobs, so their results are not compared.' })
  assert.equal(differenceView({ difference: null, unavailable: {} }).state, 'not_evaluated')
})

test('the fixture serves the difference on Pro; on Free its served reason is read, never a plan lock made up here', async () => {
  resetFixtureWorld()
  const set = resultsId('set-1')
  const at = (plan: 'free' | 'pro') => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan, detail: 'v2' }).compareRuns({ testId: set, variantId: 'v001' }, { testId: set, variantId: 'v002' })
  const pro = await at('pro')
  assert.deepEqual(differenceView(pro), { state: 'ok', reason: null })
  // Free: as the backend withholds Free's durable row, the facts are not recorded before the plan
  // check is reached, so the served reason is that one, and the page reads it as served.
  const free = await at('free')
  assert.equal(free.difference, null)
  assert.equal(free.unavailable.difference, 'comparability_not_recorded')
  assert.deepEqual(differenceView(free), { state: 'not_evaluated', reason: reasonText('comparability_not_recorded') })
})

test('the picker pages through the run index: finished runs, A\'s single run never as B, no run listed twice', async () => {
  resetFixtureWorld()
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, runIndex: 'paged' })
  const all = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).listRuns({ job: 'beat' })
  const thesisId = all.items[0].thesisId
  const whole = (await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).listRuns({ job: 'beat', thesisId })).items
  // Walk the pages as "More runs" does: cursor by cursor, until next_cursor is null.
  const seen: string[] = []
  let cursor: string | undefined
  let pages = 0
  do {
    const page = await source.listRuns({ job: 'beat', thesisId, cursor })
    assert.ok(page.items.length <= 2)
    seen.push(...pickableRuns(page.items, { aId: 'none', picking: 'both', listed: new Set(seen) }).map((i) => i.testId))
    cursor = page.nextCursor ?? undefined
    pages++
  } while (cursor && pages < 50)
  assert.deepEqual(seen, pickableRuns(whole, { aId: 'none', picking: 'both' }).map((i) => i.testId))
  assert.equal(new Set(seen).size, seen.length)
  // A single run is not its own B; a set is (another variant).
  const item = (testId: string, variants: number, status: 'completed' | 'failed' = 'completed') => ({ ...whole[0], testId, variants, status })
  const rows = [item('a', 1), item('s', 3), item('x', 1), item('f', 1, 'failed')]
  assert.deepEqual(pickableRuns(rows, { aId: 'a', picking: 'b' }).map((i) => i.testId), ['s', 'x'])
  assert.deepEqual(pickableRuns(rows, { aId: 's', picking: 'b' }).map((i) => i.testId), ['a', 's', 'x'])
  assert.deepEqual(pickableRuns(rows, { aId: 'a', picking: 'both', listed: new Set(['x']) }).map((i) => i.testId), ['a', 's'])
})

test('the engines of two runs read in plain words, and any other text as served (ENG-1567)', async () => {
  assert.deepEqual(changedEngines('engines', 'finance-backtest 8a703b6a4df0, finance-ml-lab not recorded'), [
    { id: 'finance-backtest', name: 'Backtest engine', version: '8a703b6a4df0' },
    { id: 'finance-ml-lab', name: 'Model engine', version: null },
  ])
  // Every program a worker or a test platform records today has a name of its own: the worker counts too.
  const recorded = ['finance-backend', 'finance-backtest', 'finance-feature-store', 'finance-ml-lab', 'finance-research-orchestrator', 'finance-strategy-lab']
  assert.deepEqual(changedEngines('engines', recorded.map((id) => `${id} 0123456789ab`).join(', '))?.map((e) => e.name), ['Lab code', 'Backtest engine', 'Feature engine', 'Model engine', 'Run engine', 'Rules engine'])
  // An engine added after this site keeps its served name.
  assert.deepEqual(changedEngines('engines', 'finance-new-engine 0123456789ab'), [{ id: 'finance-new-engine', name: 'finance-new-engine', version: '0123456789ab' }])
  for (const [key, value] of [['engines', null], ['engines', 'Another text'], ['assets', 'finance-ml-lab 067f1a29f439']] as const) assert.equal(changedEngines(key, value), null)
  assert.ok(enginesNote('engines'))
  assert.equal(enginesNote('conf'), null)

  resetFixtureWorld()
  const rows = async (engines: 'same' | 'differ' | 'not-recorded') => {
    const c = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, engines }).compareRuns({ testId: testId('one-1'), variantId: null }, { testId: resultsId('set-1'), variantId: 'v002' })
    // The row warns; the difference is still served.
    assert.ok(c.difference)
    return parseComparison(JSON.parse(JSON.stringify(c))).configDiff!.filter((r) => r.key === 'engines')
  }
  // An older backend serves no row, and nothing is said in its place.
  assert.deepEqual(await rows('same'), [])
  const [moved] = await rows('differ')
  assert.deepEqual([moved.a, moved.b].map((side) => changedEngines(moved.key, side)?.map((e) => e.name)), [['Backtest engine', 'Model engine', 'Run engine'], ['Backtest engine', 'Model engine', 'Run engine']])
  const [gone] = await rows('not-recorded')
  assert.equal(gone.a, null)
  assert.equal(changedEngines(gone.key, gone.b)?.length, 4)
})

test('a receipt lists the engines of every run and each other one the run recorded, by the same names (ENG-1567)', () => {
  const names = (...args: Parameters<typeof receiptEngines>) => receiptEngines(...args).map((e) => e.name)
  const three = { 'finance-ml-lab': 'a', 'finance-strategy-lab': null, 'finance-backtest': 'c' }
  assert.deepEqual(names(three, false), ['Model engine', 'Rules engine', 'Backtest engine'])
  assert.deepEqual(names(null, false), ['Model engine', 'Rules engine', 'Backtest engine'])
  const worker = { ...three, 'finance-research-orchestrator': 'd' }
  assert.deepEqual(names(worker, false), ['Model engine', 'Rules engine', 'Backtest engine', 'Run engine'])
  assert.deepEqual(names({ ...worker, 'finance-new-engine': 'e' }, false), ['Model engine', 'Rules engine', 'Backtest engine', 'Run engine', 'finance-new-engine'])
  // A signal test holds no positions: its worker names every engine, and two of them calculated nothing.
  assert.deepEqual(names(worker, true), ['Model engine', 'Run engine'])
})
