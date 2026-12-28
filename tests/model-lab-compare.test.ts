import assert from 'node:assert/strict'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { differenceView, jobGuard, parseComparison, parseRunsParam, pickableRuns, readRunsParam } from '../lib/model-lab/compare'
import { ModelLabError } from '../lib/model-lab/contract'
import { changedEngines, enginesNote, receiptEngines } from '../lib/model-lab/engine-words'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { testId } from '../lib/model-lab/fixtures/theses'
import { labHref } from '../lib/model-lab/ia'
import { reasonText } from '../lib/model-lab/results'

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
