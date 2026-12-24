import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { availability, AVAILABILITY_TAGS } from '../lib/model-lab/availability'
import { handleModelLabRequest, type BffRequest, type BffSource } from '../lib/model-lab/bff'
import { camelizeKeys } from '../lib/model-lab/case'
import { FACTS, differenceReasonText, differenceReasonWord, factRows, factsClaim, jobName, parseComparison } from '../lib/model-lab/compare'
import { ModelLabError, type GuardCheck, type ThesisDetail, type ThesisSummary } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { GUARD_STATE_WORD, guardCount, guardsHold, notApplicableLine } from '../lib/model-lab/guards'
import { KNOWN_JOBS, readJob, withDetailJobs, withThesisJob } from '../lib/model-lab/jobs'
import { parseModels } from '../lib/model-lab/models'
import { parseRunsQuery, parseUniverseResolve, runsQueryString, type RunsQuery, type UniverseRule } from '../lib/model-lab/read-models'
import { genericTable, readResultBlocks } from '../lib/model-lab/result-blocks'
import { parseTestResults, parseVariantDetail, reasonText, reasonWord } from '../lib/model-lab/results'
import { GLYPH_CHAR, GLYPH_WORD, GUARD_GLYPH } from '../lib/model-lab/results-view'
import { LOCKED_REASONS } from '../lib/model-lab/run-report'
import { createPlatformClient, PlatformError } from '../lib/platform-client'

/*
 * Reader first (N-decisions §10.3, unit FO-0; §10.4 rollout order): the frontoffice
 * accepts what the backend will add before any backend serves it. Shapes are in the
 * snake_case the backend sends; numbers are synthetic.
 */

beforeEach(() => resetFixtureWorld())

const upstream = (fn: () => unknown) => assert.throws(fn, (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')

/* ---------- job ---------- */

const variant = (patch: Record<string, unknown> = {}) => ({
  id: 'v001', values: { conf: 60 }, excess_points: 7.5, net_return: 10, sharpe: 1.2, hit_rate: 0.5,
  series: [1.01, 1.1], dates: null, benchmark_series: null, benchmark_symbol: 'SPY',
  benchmark_days_missing: 0, benchmark_days_total: 2, unavailable: {}, ...patch,
})
const NOT_BUILT = { status: 'not_available', reason: 'not_built' }
const results = (patch: Record<string, unknown> = {}) => ({
  id: 't', thesis_id: 'th', statement: 'A thesis', status: 'completed',
  dimensions: [{ id: 'conf', label: 'How sure before acting', values: [55, 60], labels: ['55%', '60%'] }],
  variants: [variant()], dates: ['2026-01-02', '2026-01-05'], benchmark_series: [1.005, 1.025], unavailable: {},
  receipt: { total: 2, naive_total: 4, findings: [] }, hold_out: { ...NOT_BUILT, applied: false }, grids: NOT_BUILT, ...patch,
})
const detail = (patch: Record<string, unknown> = {}) => ({
  id: 't', thesis_id: 'th', variant_id: 'v001', status: 'completed', values: null, return_basis: 'price_return', matches_label_basis: null,
  benchmark_symbol: 'SPY', dates: null, series: null, monthly: null, calendar_years: null, drawdown_episodes: null, drawdown_episode_count: null,
  findings: [], folds: null, fold_metrics: null, importance: null, training_rows: null, cost_grid: null, signal_actions: null, unavailable: {}, ...patch,
})
const parseResults = (body: unknown) => parseTestResults(camelizeKeys(body))
const parseDetail = (body: unknown) => parseVariantDetail(camelizeKeys(body))

test('the job is read on results and each variant; absent, null or malformed is null, never a failed page', () => {
  const served = parseResults(results({ job: 'beat', variants: [variant({ job: 'beat' })] }))
  assert.equal(served.job, 'beat')
  assert.equal(served.variants[0].job, 'beat')
  const older = parseResults(results())
  assert.equal(older.job, null)
  assert.equal(older.variants[0].job, null)
  // A newer catalogue's word is kept; a value that is not a job word is not shown.
  assert.equal(parseResults(results({ job: 'meta_label' })).job, 'meta_label')
  for (const bad of [42, 'Beat', 'beat now', '', { id: 'beat' }]) assert.equal(parseResults(results({ job: bad })).job, null)
  // Everything else stays strict.
  upstream(() => parseResults(results({ job: 'beat', status: 'done' })))
})

test('the job is read on a variant detail and on models', () => {
  assert.equal(parseDetail(detail({ job: 'rise' })).job, 'rise')
  assert.equal(parseDetail(detail()).job, null)
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const model = (patch: Record<string, unknown>) => ({ id: `${id}-v001`, thesisId: id, testId: id, variantId: 'v001', statement: 'S', mine: true, standing: true, kept: { keepIndex: 1, keptBy: 'me', keptAt: '2026-12-01T10:00:00Z' }, ...patch })
  const [withJob, without] = parseModels({ models: [model({ job: 'barrier' }), model({})] })
  assert.equal(withJob.job, 'barrier')
  assert.equal(without.job, null)
})

test('theses and their runs read the job as a word or null', () => {
  const summary = { id: 'a', job: 'beat' } as unknown as ThesisSummary
  assert.equal(withThesisJob(summary).job, 'beat')
  assert.equal(withThesisJob({ id: 'a' } as unknown as ThesisSummary).job, null)
  const page = withDetailJobs({ summary: { id: 'a', job: 7 }, tests: [{ id: 't1', job: 'rise' }, { id: 't2' }] } as unknown as ThesisDetail)
  assert.equal(page.summary.job, null)
  assert.deepEqual(page.tests.map((t) => t.job), ['rise', null])
  assert.equal(readJob('signal'), 'signal')
  assert.ok(KNOWN_JOBS.includes('beat'))
})

/* ---------- guard state `not_applicable` (N-decisions §8) ---------- */

const GUARD = (id: string, patch: Record<string, unknown> = {}) => ({ id, family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'days', sample_size: 251, evidence: 'e', reason: null, ...patch })
const CASH = GUARD('benchmark_priced_every_day', { state: 'not_applicable', value: null, sample_size: null, reason: 'benchmark_is_cash' })
const withGuards = (guards: unknown[]) => results({ variants: [variant({ checks: { version: 1, guards } })] })

test('a guard that does not apply is read, with its reason and no value', () => {
  const parsed = parseResults(withGuards([GUARD('costs_charged'), CASH]))
  const g = parsed.variants[0].checks!.guards[1]
  assert.equal(g.state, 'not_applicable')
  assert.equal(g.reason, 'benchmark_is_cash')
  assert.equal(notApplicableLine(g), 'Does not apply: no benchmark')
  // Like not evaluated: a reason and no value.
  upstream(() => parseResults(withGuards([{ ...CASH, value: 0 }])))
  upstream(() => parseResults(withGuards([{ ...CASH, reason: null }])))
  upstream(() => parseResults(withGuards([{ ...CASH, state: 'skipped' }])))
})

test('a guard that does not apply is never a failure and never a pass', () => {
  const read = (guards: unknown[]) => parseResults(withGuards(guards)).variants[0].checks!.guards as readonly GuardCheck[]
  const five = ['inputs_known_before_use', 'traded_after_signal', 'costs_charged', 'period_used_vs_asked', 'snapshot_by_content_hash'].map((id) => GUARD(id))
  const cash = read([...five, CASH])
  assert.equal(guardCount(cash), '5 of 5 that apply')
  assert.equal(guardsHold(cash), true)
  assert.equal(guardCount(read(five)), '5 of 5')
  // A guard not evaluated still blocks; one that does not apply alone is no pass.
  const open = read([...five.slice(1), GUARD('inputs_known_before_use', { state: 'not_evaluated', value: null, reason: 'x' }), CASH])
  assert.equal(guardsHold(open), false)
  assert.equal(guardCount(open), '4 of 5 that apply · 1 not evaluated')
  assert.equal(guardsHold(read([CASH])), false)
  assert.equal(guardsHold([]), false)
})

test('the mark of a guard says its state: one that does not apply was never "Measured"', () => {
  // The mark's word is what a screen reader hears before the row; "Not run" is the site's word for not evaluated.
  assert.deepEqual(
    Object.entries(GUARD_GLYPH).map(([state, glyph]) => [state, GLYPH_WORD[glyph]]),
    [['holds', 'Holds'], ['does_not_hold', 'Does not hold'], ['not_evaluated', 'Not run'], ['not_applicable', 'Does not apply']],
  )
  assert.equal(GLYPH_WORD[GUARD_GLYPH.not_applicable], GUARD_STATE_WORD.not_applicable)
  // Neither a pass nor a failure to the eye: the same quiet dot as a measure without a verdict.
  assert.equal(GLYPH_CHAR[GUARD_GLYPH.not_applicable], GLYPH_CHAR.measured)
})

/* ---------- unknown result blocks ---------- */

test('a block list with ids this site does not know reads as generic blocks, never a failed page', () => {
  const blocks = [
    { id: 'prediction.calibration', state: 'ok', data: { brier: 0.21, folds: 5, bins: [{ lower: 0, upper: 0.1, count: 12 }, { lower: 0.1, upper: 0.2, count: 9, extra: { x: 1 } }] } },
    { id: 'benchmark.priced_every_day', state: 'not_applicable', reason: 'no_benchmark' },
    { id: 'honesty.intervals', state: 'locked', reason: 'plan' },
    { id: 'Bad Id', state: 'ok', data: {} },
    { id: 'stress.other_seeds', state: 'not_evaluated' },
  ]
  const d = parseDetail(detail({ blocks }))
  assert.deepEqual(d.blocks?.map((b) => [b.id, b.state]), [['prediction.calibration', 'ok'], ['benchmark.priced_every_day', 'not_applicable'], ['honesty.intervals', 'locked']])
  assert.equal(d.unavailable.blocks, 'detail_part_unreadable')
  const table = genericTable(d.blocks![0].data)
  assert.deepEqual(table.metrics, [{ label: 'Brier', value: 0.21 }, { label: 'Folds', value: 5 }])
  assert.deepEqual(table.tables[0].columns, ['Lower', 'Upper', 'Count', 'Extra'])
  // A nested value is not drawn as data: its cell is missing.
  assert.deepEqual(table.tables[0].rows[1], [0.1, 0.2, 9, null])
  // Absent stays absent; a list that is not one is unreadable, and the rest of the run reads.
  assert.equal(parseDetail(detail()).blocks, undefined)
  const broken = parseDetail(detail({ blocks: { id: 'x' } }))
  assert.deepEqual(broken.blocks, [])
  assert.equal(broken.unavailable.blocks, 'detail_part_unreadable')
  assert.equal(readResultBlocks(undefined), undefined)
  assert.deepEqual(genericTable(null), { metrics: [], tables: [] })
})

/* ---------- compare: the job fact, in either shape ---------- */

const A = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
const B = '7a1c2d3e-4f50-4617-8899-aabbccddeeff'
const same = (fact: string, value: Record<string, unknown>) => ({ fact, state: 'same', a: value, b: value })
const FOUR = [
  same('period', { start: '2025-01-02', end: '2025-12-31' }),
  same('snapshot', { dataset_sha256: 'c4e90b17a2f6' }),
  same('benchmark', { symbol: 'SPY', type: 'total_return', return_basis: 'total_return' }),
  same('costs', { costs_enabled: true, transaction_cost_bps: 5, slippage_bps: 2 }),
]
const comparison = (patch: Record<string, unknown> = {}) => ({
  version: 1,
  a: { test_id: A, thesis_id: A, variant_id: 'v001', status: 'completed' },
  b: { test_id: B, thesis_id: A, variant_id: 'v002', status: 'completed' },
  comparable: true, facts: FOUR, facts_differ: [], facts_unknown: [], config_diff: [], difference: null, unavailable: { difference: 'internal_plan_required' }, ...patch,
})
const parseCompare = (body: unknown) => parseComparison(camelizeKeys(body))

test('compare reads the four facts of today, with no job guard', () => {
  const c = parseCompare(comparison())
  assert.equal(c.facts?.length, FACTS.length)
  assert.equal(c.jobFact, null)
})

test('compare reads the job as a fifth fact row', () => {
  const job = { fact: 'job', state: 'differs', a: { job: 'rise' }, b: { job: 'barrier' } }
  const c = parseCompare(comparison({ facts: [...FOUR, job], comparable: false, facts_differ: ['job'] }))
  assert.equal(c.facts?.length, 5)
  assert.deepEqual(c.factsDiffer, ['job'])
  assert.deepEqual(c.jobFact, { fact: 'job', state: 'differs', a: { job: 'rise' }, b: { job: 'barrier' } })
  // Five same is comparable; a job fact out of place, or a job that is not a word, is refused.
  assert.equal(parseCompare(comparison({ facts: [...FOUR, same('job', { job: 'beat' })] })).comparable, true)
  upstream(() => parseCompare(comparison({ facts: [job, ...FOUR], comparable: false })))
  upstream(() => parseCompare(comparison({ facts: [...FOUR, { ...job, a: { job: 'Rise!' } }], comparable: false })))
  upstream(() => parseCompare(comparison({ facts: [...FOUR, job] })))
})

test('an older backend: four facts comparable, the job in job_fact, and the difference withheld with a worded reason', () => {
  const body = comparison({ difference: null, unavailable: { difference: 'jobs_differ' }, job_fact: { fact: 'job', state: 'differs', a: { job: 'rise' }, b: { job: 'barrier' } } })
  const c = parseCompare(body)
  assert.equal(c.comparable, true)
  assert.equal(c.facts?.length, 4)
  assert.equal(c.difference, null)
  assert.deepEqual(c.jobFact, { fact: 'job', state: 'differs', a: { job: 'rise' }, b: { job: 'barrier' } })
  assert.equal(differenceReasonText(c.unavailable.difference), 'These runs do different jobs, so their results are not compared.')
  assert.equal(differenceReasonWord(c.unavailable.difference), 'Not calculated')
  const unknown = parseCompare(comparison({ difference: null, unavailable: { difference: 'job_not_recorded' }, job_fact: { fact: 'job', state: 'unknown', a: { job: null }, b: { job: 'beat' } } }))
  assert.equal(unknown.jobFact?.state, 'unknown')
  assert.equal(unknown.jobFact?.a.job, null)
  assert.equal(differenceReasonText(unknown.unavailable.difference), 'One run has no recorded job, so results are not compared.')
  upstream(() => parseCompare(comparison({ job_fact: { fact: 'job', state: 'maybe', a: { job: 'beat' }, b: { job: 'beat' } } })))
})

test('the facts header never claims a match while the job differs or is unknown', () => {
  const differs = { fact: 'job', state: 'differs', a: { job: 'rise' }, b: { job: 'beat' } }
  // An older backend: four facts same and comparable, the job apart. It is drawn as a fifth line, once.
  const off = parseCompare(comparison({ difference: null, unavailable: { difference: 'jobs_differ' }, job_fact: differs }))
  assert.equal(off.comparable, true)
  assert.equal(factRows(off)?.length, 5)
  assert.equal(factRows(off)?.filter((r) => r.fact === 'job').length, 1)
  assert.equal(factsClaim(off), null)
  const unknown = parseCompare(comparison({ difference: null, unavailable: { difference: 'job_not_recorded' }, job_fact: { fact: 'job', state: 'unknown', a: { job: null }, b: { job: 'beat' } } }))
  assert.equal(factsClaim(unknown), null)
  // Today: the job is a fifth row of facts and is not added again.
  const on = parseCompare(comparison({ facts: [...FOUR, differs], comparable: false, facts_differ: ['job'] }))
  assert.equal(factRows(on)?.length, 5)
  assert.equal(factsClaim(on), null)
  // Every claim is true: five same, four same, or the job apart and same.
  assert.equal(factsClaim(parseCompare(comparison({ facts: [...FOUR, same('job', { job: 'beat' })] }))), 'All five the same')
  assert.equal(factsClaim(parseCompare(comparison({ job_fact: { fact: 'job', state: 'same', a: { job: 'beat' }, b: { job: 'beat' } } }))), 'All five the same')
  assert.equal(factsClaim(parseCompare(comparison())), 'All four the same')
  assert.equal(jobName('beat'), 'Beat')
  assert.equal(jobName('fair_value'), 'Fair value')
})

test('compare reads the job as a separate job_comparison field', () => {
  const c = parseCompare(comparison({ job_comparison: { state: 'same', a: { job: 'beat' }, b: { job: 'beat' } } }))
  assert.equal(c.facts?.length, 4)
  assert.deepEqual(c.jobFact, { fact: 'job', state: 'same', a: { job: 'beat' }, b: { job: 'beat' } })
  assert.equal(parseCompare(comparison({ job_comparison: null })).jobFact, null)
  upstream(() => parseCompare(comparison({ job_comparison: { state: 'maybe', a: { job: 'beat' }, b: { job: 'beat' } } })))
  upstream(() => parseCompare(comparison({ job_comparison: { state: 'same', a: { job: 'beat' } } })))
})

/* ---------- availability tags (N-decisions §9) ---------- */

test('the five tags map from the backend states, with the plan lock and no upgrade', () => {
  const pro = { plan: 'pro' as const }
  const tag = (state: string, extra: Record<string, unknown> = {}) => availability({ state, reason: 'One line.', ...extra }, pro)?.tag ?? null
  assert.equal(tag('available'), 'Available')
  assert.equal(tag('needs_engine'), 'Not yet')
  assert.equal(tag('not_available'), 'Not yet')
  assert.equal(tag('needs_data'), 'Needs data')
  assert.equal(tag('needs_decision'), 'Needs a decision')
  assert.equal(tag('internal_plan_required'), 'Locked · plan')
  assert.equal(tag('locked'), 'Locked · plan')
  assert.equal(tag('retired'), null)
  assert.equal(tag('preview'), null)
  assert.equal(tag('something_new'), null)
  // An available entry whose plans leave out the viewer's is locked by plan; another blocker keeps its own tag.
  assert.equal(tag('available', { plans: ['internal'] }), 'Locked · plan')
  assert.equal(availability({ state: 'available', plans: ['internal'] }, { plan: 'internal' })?.tag, 'Available')
  assert.equal(tag('needs_data', { plans: ['internal'] }), 'Needs data')
  const locked = availability({ state: 'locked', reason: 'Statistics are on the internal plan.' }, pro)!
  assert.deepEqual(locked, { tag: 'Locked · plan', reason: 'Statistics are on the internal plan.', selectable: false, upgrade: false })
  assert.equal(availability({ state: 'available' }, pro)?.selectable, true)
  assert.deepEqual([...AVAILABILITY_TAGS], ['Available', 'Not yet', 'Needs data', 'Needs a decision', 'Locked · plan'])
})

/* ---------- per-plan reasons (finance-backend `model_lab_plan_gate.reason()`) ---------- */

test('a block withheld by the plan reads its minimum plan once the backend names it, and stays locked', () => {
  // finance-backend `model_lab_plan_gate.reason()`: `<minimum plan>_plan_required`; an older backend
  // sends `internal_plan_required` for every withheld block.
  const free = { plan: 'free' as const }
  for (const code of ['internal_plan_required', 'pro_plan_required', 'premium_plan_required']) {
    assert.equal(availability({ state: code, reason: 'One line.' }, free)?.tag, 'Locked · plan', code)
    assert.ok(LOCKED_REASONS.has(code), code)
    assert.equal(reasonWord(code), reasonWord('internal_plan_required'), code)
    assert.notEqual(reasonText(code), reasonText(undefined), code)
  }
  assert.equal(reasonText('pro_plan_required'), 'Shown on the Pro plan and above.')
  assert.equal(reasonText('premium_plan_required'), 'Shown on the Premium plan and above.')
  // A withheld block in a served results payload keeps its reason as served.
  const read = parseResults(results({ envelope: null, unavailable: { envelope: 'pro_plan_required' } }))
  assert.equal(read.unavailable.envelope, 'pro_plan_required')
})

/* ---------- the new routes: BFF ---------- */

const ok = <T,>(value: T) => async () => value
function sourceWith(extra: Partial<BffSource>): BffSource {
  const base = new FixtureSource(DEFAULT_FIXTURE_STATE)
  return Object.assign(Object.create(Object.getPrototypeOf(base)), base, extra)
}
const call = (source: BffSource, request: Partial<BffRequest> & Pick<BffRequest, 'method' | 'parts'>) =>
  handleModelLabRequest(source, { body: undefined, idempotencyKey: null, ...request })

test('the fixture source serves the new routes (FO-1); an older platform answers 404 for capabilities', async () => {
  const plain = new FixtureSource(DEFAULT_FIXTURE_STATE)
  assert.equal((await call(plain, { method: 'GET', parts: ['capabilities'] })).status, 200)
  assert.equal((await call(plain, { method: 'GET', parts: ['runs'], query: new URLSearchParams('job=beat') })).status, 200)
  const resolve = await call(plain, { method: 'POST', parts: ['universes', 'resolve'], body: { rule: { kind: 'watchlist' } } })
  // BE-5 (finance-backend 159301e) resolves the watchlist; a platform without the resolver is not open.
  assert.deepEqual([resolve.status, (resolve.body as { outcome: string }).outcome], [200, 'resolved'])
  const noResolver = await call(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, universes: 'not-open' }), { method: 'POST', parts: ['universes', 'resolve'], body: { rule: { kind: 'watchlist' } } })
  assert.deepEqual([noResolver.status, (noResolver.body as { outcome: string }).outcome], [200, 'not_open'])
  const older = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'absent' })
  assert.equal((await call(older, { method: 'GET', parts: ['capabilities'] })).status, 404)
  // The existing routes still answer.
  assert.equal((await call(plain, { method: 'GET', parts: ['viewer'] })).status, 200)
})

test('capabilities, the run index and universe resolve reach the source with a checked request', async () => {
  const seen: { runs?: RunsQuery; rule?: UniverseRule } = {}
  const source = sourceWith({
    capabilities: ok({ version: 1, jobs: [] } as never),
    listRuns: async (query) => { seen.runs = query; return { runs: [], next_cursor: null } as never },
    resolveUniverse: async (rule) => { seen.rule = rule; return { tickers: ['AAPL'] } as never },
  })
  const caps = await call(source, { method: 'GET', parts: ['capabilities'] })
  assert.deepEqual([caps.status, caps.body], [200, { version: 1, jobs: [] }])
  const runs = await call(source, { method: 'GET', parts: ['runs'], query: new URLSearchParams('job=beat&universe_kind=list&kept=true&q=%20tech%20&cursor=abc.123') })
  assert.equal(runs.status, 200)
  assert.deepEqual(seen.runs, { job: 'beat', universeKind: 'list', kept: true, q: 'tech', cursor: 'abc.123' })
  const resolved = await call(source, { method: 'POST', parts: ['universes', 'resolve'], body: { rule: { kind: 'sector', ref: 'Technology', cap: { by: 'market_cap', n: 100 } } } })
  assert.equal(resolved.status, 200)
  assert.deepEqual(seen.rule, { kind: 'sector', ref: 'Technology', cap: { by: 'market_cap', n: 100 } })
  // A bad request never reaches the source.
  seen.runs = undefined
  for (const q of ['', 'universe_kind=sector', 'job=beat&job=rise', 'job=beat&sort=return', 'job=beat&kept=yes', 'job=beat&universe_kind=galaxy', 'job=beat&universe_kind=sector', 'job=beat&cursor=%3Cscript%3E', `job=beat&q=${'x'.repeat(101)}`, 'job=Beat']) {
    assert.equal((await call(source, { method: 'GET', parts: ['runs'], query: new URLSearchParams(q) })).status, 422, q)
  }
  assert.equal(seen.runs, undefined)
  for (const body of [{}, { rule: { kind: 'galaxy' } }, { rule: { kind: 'sector', extra: 1 } }, { rule: { kind: 'sector' }, assets: ['X'] }, { rule: { kind: 'sector', cap: { by: 'market_cap', n: 101 } } }, { rule: { kind: 'sector', ref: 3 } }]) {
    assert.equal((await call(source, { method: 'POST', parts: ['universes', 'resolve'], body })).status, 422, JSON.stringify(body))
  }
  // GET on resolve and POST on capabilities are not routes.
  assert.equal((await call(source, { method: 'GET', parts: ['universes', 'resolve'] })).status, 404)
  assert.equal((await call(source, { method: 'POST', parts: ['capabilities'] })).status, 404)
})

test('the run index query is rebuilt key by key for the backend', () => {
  assert.equal(runsQueryString(parseRunsQuery(new URLSearchParams('cursor=c1&job=rise&kept=false'))), 'job=rise&kept=false&cursor=c1')
  assert.deepEqual(parseUniverseResolve({ rule: { kind: 'watchlist' } }), { kind: 'watchlist', ref: null, cap: null })
  assert.throws(() => parseRunsQuery(null), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
})

/* ---------- the new routes: the platform allowlist ---------- */

test('the platform client lets the three new routes through, and nothing near them', async () => {
  const asked: string[] = []
  const client = createPlatformClient({ baseUrl: 'http://127.0.0.1:18095', getToken: async () => 'fixture',
    fetcher: async (url, options) => { asked.push(`${options?.method} ${url}`); return new Response('{}') } })
  await client('/model-lab/capabilities?account_id=a')
  await client('/model-lab/runs?job=beat&universe_kind=sector&kept=true&q=x&cursor=c&account_id=a')
  await client('/model-lab/universes/resolve', { method: 'POST', body: { rule: { kind: 'watchlist' } } })
  await client(`/model-lab/runs/${A}`)
  assert.deepEqual(asked, [
    'GET http://127.0.0.1:18095/v1/model-lab/capabilities?account_id=a',
    'GET http://127.0.0.1:18095/v1/model-lab/runs?job=beat&universe_kind=sector&kept=true&q=x&cursor=c&account_id=a',
    'POST http://127.0.0.1:18095/v1/model-lab/universes/resolve',
    `GET http://127.0.0.1:18095/v1/model-lab/${'runs/' + A}`,
  ])
  const refused = async (path: string, method?: 'GET' | 'POST' | 'PATCH') =>
    assert.rejects(client(path, method ? { method, ...(method === 'GET' ? {} : { body: {} }) } : {}), (e: unknown) => e instanceof PlatformError && e.status === 404, path)
  await refused('/model-lab/capabilities/extra')
  await refused('/model-lab/capabilities', 'POST')
  await refused('/model-lab/universes/resolve')
  await refused('/model-lab/universes')
  await refused('/model-lab/universes/resolve/x', 'POST')
  await refused('/model-lab/runs/not-a-uuid')
})
