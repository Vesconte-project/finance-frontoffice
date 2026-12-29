import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { camelizeKeys } from '../lib/model-lab/case'
import { parseComparison } from '../lib/model-lab/compare'
import { ModelLabError } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { specId } from '../lib/model-lab/fixtures/theses'
import { heavyThesisId } from '../lib/model-lab/fixtures/run-index'
import { parseRunsQuery, runsQueryString, type RunsQuery } from '../lib/model-lab/read-models'
import { parseTestResults } from '../lib/model-lab/results'
import { fallText, niceTicks, servedFall, tickDigits, variantScatter } from '../lib/model-lab/results-view'
import { isIsoDay, readRunSearch, runSearchChip, runSearchFilter } from '../lib/model-lab/run-search'
import { EMPTY_VIEW, nextView, parseRunsView, runsQueryOf, withPickerParams } from '../lib/model-lab/runs-view'
import { parseThesisContext, unreadContext } from '../lib/model-lab/theses'
import { runContextView } from '../lib/model-lab/thesis-context-view'
import { createPlatformClient } from '../lib/platform-client'

/*
 * The step 3 fields finance-backend serves since #211 (main 7187a19), read as served:
 * - ENG-374 `variants[].worst_fall` on the results;
 * - ENG-367 `context` on `GET /theses/{id}`;
 * - ENG-369 `ticker`, `from`, `to` on `GET /runs` (the Runs and Compare search box);
 * - ENG-373 `unavailable` on each compare `calendar_years[]` row.
 * Payloads are shaped as the backend's own tests and `docs/model-lab-api.md` show them, in
 * snake_case. The values are made up; production never invents one.
 */

const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const THESIS = 'f4d8f08f-2d1a-461f-82c1-a60642b1a5ed'
const TEST = '0f3c1a2b-0000-4000-8000-000000000001'
const OLDER = '0f3c1a2b-0000-4000-8000-000000000002'

beforeEach(() => resetFixtureWorld())

const upstream = (e: unknown) => e instanceof ModelLabError && e.code === 'upstream'
const invalid = (e: unknown) => e instanceof ModelLabError && e.code === 'invalid'

/** A `BackendSource` over the real platform client; `answer` sees each request's path and query. */
function source(answer: (path: string, query: URLSearchParams) => unknown) {
  const calls: URL[] = []
  const fetcher = (async (input: string | URL | Request) => {
    const url = new URL(String(input))
    calls.push(url)
    const body = answer(url.pathname, url.searchParams)
    if (body === undefined) return new Response('{}', { status: 404 })
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const session = { request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  return { src: new Ctor(session), calls }
}

/* ---------- ENG-369: the search box ---------- */

test('the search box reads a ticker, a day, a range or words, by what is typed', () => {
  assert.deepEqual(readRunSearch('AAPL'), { kind: 'ticker', ticker: 'AAPL' })
  assert.deepEqual(readRunSearch(' BRK.B '), { kind: 'ticker', ticker: 'BRK.B' })
  assert.deepEqual(readRunSearch('^GSPC'), { kind: 'ticker', ticker: '^GSPC' })
  assert.deepEqual(readRunSearch('$nvda'), { kind: 'ticker', ticker: 'NVDA' })
  // A lower-case word is a thesis search, never a ticker; digits alone are words too.
  assert.deepEqual(readRunSearch('apple'), { kind: 'text', q: 'apple' })
  assert.deepEqual(readRunSearch('Recent winners'), { kind: 'text', q: 'Recent winners' })
  assert.deepEqual(readRunSearch('2026'), { kind: 'text', q: '2026' })
  assert.deepEqual(readRunSearch('2026-11-28'), { kind: 'days', from: '2026-11-28', to: '2026-11-28' })
  for (const range of ['2026-11-01..2026-11-30', '2026-11-01 .. 2026-11-30', '2026-11-01 to 2026-11-30', '2026-11-01 - 2026-11-30', '2026-11-01 – 2026-11-30']) {
    assert.deepEqual(readRunSearch(range), { kind: 'days', from: '2026-11-01', to: '2026-11-30' }, range)
  }
  assert.deepEqual(readRunSearch(''), { kind: 'none' })
  assert.deepEqual(readRunSearch(null), { kind: 'none' })
})

test('a date that is not a real day, or a range that ends first, is never sent (the backend answers 422)', () => {
  for (const bad of ['2026-13-01', '2026/11/01', '2026-11-31', '2026-02-29', '2026-11-01..2026-13-01', '28.11.2026']) {
    const search = readRunSearch(bad)
    assert.deepEqual(search, { kind: 'invalid', reason: 'not_a_day' }, bad)
    assert.deepEqual(runSearchFilter(search), {}, bad)
  }
  assert.deepEqual(readRunSearch('2026-11-02..2026-11-01'), { kind: 'invalid', reason: 'range_reversed' })
  assert.deepEqual(readRunSearch('x'.repeat(101)), { kind: 'invalid', reason: 'too_long' })
  assert.equal(isIsoDay('2024-02-29'), true)
  assert.equal(isIsoDay('0001-01-01'), true)
  assert.equal(isIsoDay('9999-12-31'), true)
  // The Runs page keeps the words in its box and sends no search at all.
  const view = parseRunsView({ job: 'beat', q: '2026-13-01' })
  assert.equal(view.q, '2026-13-01')
  const query = runsQueryOf(view, 'beat')
  assert.deepEqual([query.q, query.ticker, query.from, query.to], [undefined, undefined, undefined, undefined])
})

test('each search goes out under its own key, with the other filters and the page size', () => {
  const of = (q: string) => runsQueryString(runsQueryOf({ ...EMPTY_VIEW, job: 'beat', kept: true, q }, 'beat'))
  assert.equal(of('AAPL'), 'job=beat&kept=true&ticker=AAPL&limit=25')
  assert.equal(of('2026-11-01..2026-11-30'), 'job=beat&kept=true&from=2026-11-01&to=2026-11-30&limit=25')
  assert.equal(of('momentum'), 'job=beat&kept=true&q=momentum&limit=25')
  assert.equal(runSearchChip(readRunSearch('AAPL')), 'Ticker AAPL')
  assert.equal(runSearchChip(readRunSearch('momentum')), '“momentum”')
  assert.match(runSearchChip(readRunSearch('2026-11-01..2026-11-30'))!, /^Made Nov 1(, 2026)? – Nov 30(, 2026)?$/)
})

test('the BFF accepts ticker, from and to, and refuses a bad one before the backend is asked', async () => {
  const good = parseRunsQuery(new URLSearchParams('job=beat&ticker=BRK.B&from=2026-11-01&to=2026-11-03'))
  assert.deepEqual(good, { job: 'beat', ticker: 'BRK.B', from: '2026-11-01', to: '2026-11-03' })
  // The backend's own 422 cases (finance-backend tests/test_model_lab_run_index.py).
  const bad = ['ticker=acme', 'ticker=', `ticker=${'A'.repeat(33)}`, 'ticker=AC%20ME', 'ticker=ACME%25', 'from=2026-13-01', 'from=2026/11/01', 'to=yesterday', 'to=2026-11-31', 'from=2026-11-02&to=2026-11-01', 'ticker=A&ticker=B']
  for (const q of bad) {
    let asked = 0
    const counting = new FixtureSource(DEFAULT_FIXTURE_STATE)
    const listRuns = counting.listRuns.bind(counting)
    counting.listRuns = async (query: RunsQuery) => {
      asked++
      return listRuns(query)
    }
    const answer = await handleModelLabRequest(counting, { method: 'GET', parts: ['runs'], body: undefined, idempotencyKey: null, query: new URLSearchParams(`job=beat&${q}`) })
    assert.equal(answer.status, 422, q)
    assert.equal(asked, 0, q)
  }
})

test('BackendSource sends the filters and repeats them on every page, with the served cursor', async () => {
  const item = (id: string, at: string) => ({
    test_id: id, run_id: null, thesis_id: THESIS, thesis_title: 'Recent winners', statement: 'Recent winners', job: 'beat',
    universe: { kind: 'list', count: 8 }, at, finished_at: at, status: 'completed', failure_code: null, variants: 1, kept: false, cost: 2.38,
    numbers: { return_after_costs: 35.7, benchmark_return: 24, worst_fall: -18.8, excess_points: 11.7, excess_points_interval_90: null, unavailable: { excess_points_interval_90: 'not_in_durable_record' } },
    models: ['gbm'], horizons: [10], unavailable: {},
  })
  const { src, calls } = source((path, q) => {
    if (path !== '/v1/model-lab/runs') return undefined
    const page2 = q.get('cursor') === 'c2'
    return { job: 'beat', items: [page2 ? item(OLDER, '2026-11-02T10:00:00+00:00') : item(TEST, '2026-11-03T10:00:00+00:00')], next_cursor: page2 ? null : 'c2', counts: { total: 2, by_job: { beat: 2 }, job_not_recorded: 0 } }
  })
  const view = { ...EMPTY_VIEW, job: 'beat', q: 'AAPL' } as const
  const first = await src.listRuns(runsQueryOf(view, 'beat'))
  const second = await src.listRuns(runsQueryOf(nextView(view, first.nextCursor!), 'beat'))
  assert.equal(second.nextCursor, null)
  assert.deepEqual(calls.map((u) => u.search), [
    `?job=beat&ticker=AAPL&limit=25&account_id=${ACCOUNT}`,
    `?job=beat&ticker=AAPL&cursor=c2&limit=25&account_id=${ACCOUNT}`,
  ])
  assert.equal(second.items[0].testId, OLDER)
})

test('the fixture index filters by exact ticker and inclusive UTC days, and pages stay stable under them', async () => {
  const src = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, scale: 'heavy' })
  const apple = heavyThesisId('Apple alone')
  const all = await src.listRuns({ job: 'beat', ticker: 'AAPL', limit: 100 })
  assert.equal(all.counts.total, 19)
  assert.ok(all.items.every((i) => i.thesisId === apple))
  // Exact, never a prefix.
  assert.equal((await src.listRuns({ job: 'beat', ticker: 'AAP' })).counts.total, 0)
  // Pages of 5 with the same filters: no run repeated or skipped.
  const seen: string[] = []
  let cursor: string | undefined
  do {
    const page = await src.listRuns({ job: 'beat', ticker: 'AAPL', limit: 5, ...(cursor ? { cursor } : {}) })
    assert.equal(page.counts.total, 19)
    seen.push(...page.items.map((i) => i.testId))
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  assert.deepEqual(seen, all.items.map((i) => i.testId))
  // One day, inclusive, on the UTC day the run was made.
  const day = all.items[3].at.slice(0, 10)
  const onDay = await src.listRuns({ job: 'beat', ticker: 'AAPL', from: day, to: day, limit: 100 })
  assert.ok(onDay.items.length >= 1 && onDay.items.every((i) => i.at.startsWith(day)))
  await assert.rejects(src.listRuns({ job: 'beat', from: '2026-11-02', to: '2026-11-01' }), invalid)
})

test('the Compare picker keeps its search and page in its own address', () => {
  const pick = parseRunsView({ q: '$aapl', cursor: 'c2', trail: 'c1' })
  assert.equal(withPickerParams('/lab/compare?runs=a', pick), '/lab/compare?runs=a&q=%24aapl&cursor=c2&trail=c1')
  assert.equal(withPickerParams('/lab/compare?runs=a', { q: null, cursor: null, trail: [] }), '/lab/compare?runs=a')
  assert.deepEqual(runSearchFilter(readRunSearch(pick.q)), { ticker: 'AAPL' })
})

/* ---------- ENG-374: each variant's worst fall ---------- */

function results(variants: Record<string, unknown>[]) {
  return {
    id: 't', thesis_id: 'th', statement: 'A thesis', status: 'completed',
    dimensions: [{ id: 'smooth', label: 'Smoothing', values: [1, 5], labels: ['1 day', '5 days'] }],
    variants, dates: ['2026-01-02', '2026-01-05'], benchmark_series: [1.005, 1.025], unavailable: {},
    receipt: null, hold_out: { status: 'not_available', reason: 'not_built', applied: false }, grids: { status: 'not_available', reason: 'not_built' },
  }
}
const variant = (id: string, patch: Record<string, unknown>) => ({
  id, values: { smooth: 5 }, excess_points: 7.5, net_return: 10, sharpe: 1.2, hit_rate: 0.5, series: [1.01, 1.1], dates: null,
  benchmark_series: null, benchmark_symbol: 'SPY', benchmark_days_missing: 0, benchmark_days_total: 2, unavailable: {}, ...patch,
})
const readResults = (vs: Record<string, unknown>[]) => parseTestResults(camelizeKeys(results(vs)))

test('a variant worst fall is read as served: percent at or below 0, or null with its reason', () => {
  const r = readResults([
    variant('v001', { worst_fall: -12.5 }),
    variant('v002', { worst_fall: null, unavailable: { worst_fall: 'series_invalid' } }),
    variant('v003', { worst_fall: null, unavailable: { worst_fall: 'durable_record_missing' } }),
    variant('v004', { worst_fall: 0 }),
    variant('v005', {}),
  ])
  assert.deepEqual(r.variants.map(servedFall), [
    { kind: 'value', value: -12.5 },
    { kind: 'missing', word: 'Not known', detail: 'The daily series cannot be read.' },
    { kind: 'missing', word: 'Not recorded', detail: 'This run’s durable record has no figure for it.' },
    // 0 only when the run never fell: a real value.
    { kind: 'value', value: 0 },
    // An older backend sends no field: Being built, never derived.
    { kind: 'being-built' },
  ])
  for (const bad of [variant('v001', { worst_fall: null }), variant('v001', { worst_fall: 3.1 }), variant('v001', { worst_fall: '−12.5' })]) {
    assert.throws(() => readResults([bad]), upstream)
  }
})

test('Every variant places each served pair and lists the rest with their reasons, never at 0', () => {
  const r = readResults([
    variant('v001', { worst_fall: -18.8, excess_points: 11.7 }),
    variant('v002', { worst_fall: -22.4, excess_points: 4.6, values: { smooth: 1 } }),
    variant('v003', { worst_fall: null, unavailable: { worst_fall: 'series_invalid' } }),
    variant('v004', { worst_fall: -20, excess_points: null, unavailable: { excess_points: 'no_activity' } }),
  ])
  const s = variantScatter(r)
  assert.equal(s.notServed, false)
  assert.deepEqual(s.dots.map((d) => [d.variant.id, d.fall, d.points]), [['v001', -18.8, 11.7], ['v002', -22.4, 4.6]])
  assert.ok(s.dots.every((d) => d.x >= 0 && d.x <= 1 && d.y >= 0 && d.y <= 1))
  // Right is milder: −18.8 sits right of −22.4.
  assert.ok(s.dots[0].x > s.dots[1].x)
  assert.deepEqual(s.missing.map((m) => [m.variant.id, m.part, m.word]), [['v003', 'fall', 'Not known'], ['v004', 'points', 'Not calculated']])
  assert.equal(variantScatter(readResults([variant('v001', {})])).notServed, true)
})

test('the worst fall axis never goes above 0, and its labels never repeat', () => {
  const fallAxis = (falls: number[]) => {
    const s = variantScatter(readResults(falls.map((f, i) => variant(`v${String(i + 1).padStart(3, '0')}`, { worst_fall: f }))))
    return { ticks: s.fallTicks, labels: s.fallTicks.map((t) => (t < 0 ? fallText(t, s.fallDigits) : '0%')), dots: s.dots }
  }
  for (const falls of [[-0.8], [0, 0], [0], [-12.5], [-2.4, -1.1], [-1.4, -1.2, -1.3], [-22.4, -18.8], [-0.05, -0.02]]) {
    const { ticks, labels, dots } = fallAxis(falls)
    assert.ok(ticks.every((t) => t <= 0), `${falls}: ${ticks}`)
    assert.equal(new Set(labels).size, labels.length, `${falls}: ${labels}`)
    assert.ok(ticks.length >= 2, `${falls}`)
    assert.ok(dots.every((d) => d.x >= 0 && d.x <= 1), `${falls}`)
  }
  assert.deepEqual(fallAxis([0, 0]).labels, ['−1.0%', '−0.5%', '0%'])
  assert.deepEqual(fallAxis([-2.4, -1.1]).labels, ['−2.5%', '−2.0%', '−1.5%', '−1.0%'])
  assert.deepEqual(fallAxis([-22.4, -18.8]).labels, ['−23%', '−22%', '−21%', '−20%', '−19%', '−18%'])
  assert.deepEqual(niceTicks([3, 7]), [3, 4, 5, 6, 7])
  // Bounds that differ only by floating-point noise are one value; the ticks stay few and hold it.
  for (const near of [[-18.8, -18.799999999999997], [-0.1 - 0.2, -0.30000000000000004], [1e6, 1e6 + 1e-7], [-5, -5 + 1e-12]]) {
    const ticks = niceTicks(near, 4, near[0] < 0 ? 0 : undefined)
    assert.ok(ticks.length >= 2 && ticks.length <= 7, `${near}: ${ticks}`)
    assert.ok(ticks[0] <= Math.min(...near) && ticks[ticks.length - 1] >= Math.max(...near) - 1e-6, `${near}: ${ticks}`)
  }
  assert.ok(niceTicks([-18.8, -18.799999999999997], 4, 0).every((t) => t <= 0))
  assert.deepEqual(niceTicks([Number.NaN], 4, 0), [0])
  assert.equal(tickDigits([-1, -0.5, 0]), 1)
  assert.equal(tickDigits([-20, -10, 0]), 0)
})

test('the fixture world serves a worst fall on every variant, the same figure as its index row', async () => {
  const src = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const page = await src.listRuns({ job: 'beat', limit: 100 })
  const single = page.items.find((i) => i.variants === 1 && i.status === 'completed')!
  const r = await src.getTestResults(single.testId)
  assert.equal(typeof r.variants[0].worstFall, 'number')
  assert.equal(single.numbers.worstFall, r.variants[0].worstFall)
})

/* ---------- ENG-367: the thesis context ---------- */

const testRow = (id: string, at: string, numbers: Record<string, unknown> | undefined) => ({
  id, kind: 'single', job: 'beat', at, variants: 1, failure_code: null, cost: 2.38, status: 'completed', ...(numbers ? { numbers } : {}),
})
const NUMBERS = { return_after_costs: 35.7, benchmark_return: 24, worst_fall: -18.8, excess_points: 11.7, excess_points_interval_90: null, unavailable: { excess_points_interval_90: 'not_in_durable_record' } }
const SET_NUMBERS = { return_after_costs: null, benchmark_return: null, worst_fall: null, unavailable: { return_after_costs: 'test_is_a_set', benchmark_return: 'test_is_a_set', worst_fall: 'test_is_a_set' } }
const tests = [testRow(TEST, '2026-12-04T10:00:00+00:00', NUMBERS), testRow(OLDER, '2026-12-02T10:00:00+00:00', NUMBERS)]
/** The Pro shape of finance-backend `test_variants_tried_*` and the docs example. */
const PRO_CONTEXT = {
  variants_tried: { completed: 4, failed: 2, distinct_served_results: 0, unserved_completed_slots: 4, counted_trials: 4 },
  runs: 2, next_run_number: 3, last_run: { test_id: TEST, at: '2026-12-04T10:00:00+00:00' }, unavailable: {},
}

function summary() {
  return {
    id: THESIS, statement: 'Recent winners outperform the market over two weeks',
    sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
    job: 'beat', assets: ['AAPL', 'MSFT'], status: 'tested', checks_holding: 0, checks_total: 0, tested_at: '2026-12-04T10:00:00+00:00',
    return_after_costs: 35.7, benchmark_return: 24, sparkline: null, excess_points: 11.7, excess_points_interval_90: null, models: ['gbm'], horizons: [10],
    test_id: TEST, unavailable: { sparkline: 'not_built', excess_points_interval_90: 'internal_plan_required' }, shared_at: null,
  }
}
const detail = (context: unknown, rows: unknown[] = tests) => ({ summary: summary(), notes: [], versions: [], tests: rows, lineage: null, standing: null, ...(context === undefined ? {} : { context }) })

test('GET /theses/{id}: the Pro context fills both lines of the Review cell from served values', async () => {
  const { src } = source((path) => (path === `/v1/model-lab/theses/${THESIS}` ? detail(PRO_CONTEXT) : undefined))
  const page = await src.getThesis(THESIS)
  assert.deepEqual(page.context, {
    variantsTried: { completed: 4, failed: 2, distinctServedResults: 0, unservedCompletedSlots: 4, searchTrials: 0, countedTrials: 4 },
    runs: 2, nextRunNumber: 3, lastRun: { testId: TEST, at: '2026-12-04T10:00:00+00:00' },
    lastRunNumbers: { returnAfterCosts: 35.7, benchmarkReturn: 24, worstFall: -18.8, excessPoints: 11.7, excessPointsInterval90: null, unavailable: { excessPointsInterval90: 'not_in_durable_record' } },
    unavailable: {},
  })
  const view = runContextView(page.context!)
  assert.deepEqual(view.tried, { kind: 'value', value: 4 })
  assert.deepEqual(view.nextRun, { kind: 'value', value: 3 })
  assert.equal(view.lastRun.kind, 'value')
  assert.deepEqual(view.lastResult, { kind: 'value', value: '+35.7% vs benchmark +24.0%' })
})

test('on Free the variants tried are locked by plan, and the runs still show', async () => {
  const free = { ...PRO_CONTEXT, variants_tried: null, unavailable: { variants_tried: 'pro_plan_required' } }
  const { src } = source(() => detail(free))
  const view = runContextView((await src.getThesis(THESIS)).context!)
  assert.deepEqual(view.tried, { kind: 'missing', word: 'Locked · plan', detail: 'Shown on the Pro plan and above.' })
  assert.deepEqual(view.nextRun, { kind: 'value', value: 3 })
  const unknown = { ...PRO_CONTEXT, variants_tried: null, unavailable: { variants_tried: 'historical_outcome_not_recorded' } }
  assert.deepEqual(runContextView(parseThesisContext(unknown, tests)).tried, { kind: 'missing', word: 'Not recorded', detail: 'An older run has no recorded outcome.' })
})

test('ENG-836: the search\'s configurations count in the variants tried, and a sum without them is unreadable', () => {
  // finance-backend ENG-828: counted_trials = distinct served + unserved completed slots + search_trials.
  const searched = { ...PRO_CONTEXT, variants_tried: { completed: 4, failed: 2, distinct_served_results: 2, unserved_completed_slots: 2, search_trials: 38, counted_trials: 42 } }
  const context = parseThesisContext(searched, tests)
  assert.deepEqual(context.variantsTried, { completed: 4, failed: 2, distinctServedResults: 2, unservedCompletedSlots: 2, searchTrials: 38, countedTrials: 42 })
  assert.deepEqual(runContextView(context).tried, { kind: 'value', value: 42 })
  // The sum must hold with the search, and the count must be a count.
  const short = { ...searched, variants_tried: { ...searched.variants_tried, counted_trials: 4 } }
  assert.equal(parseThesisContext(short, tests).unavailable.variantsTried, 'detail_part_unreadable')
  const word = { ...searched, variants_tried: { ...searched.variants_tried, search_trials: 'many' } }
  assert.equal(parseThesisContext(word, tests).unavailable.variantsTried, 'detail_part_unreadable')
})

test('a thesis with no run: zeros are real counts, run 1, and no last run', () => {
  const empty = { variants_tried: { completed: 0, failed: 0, distinct_served_results: 0, unserved_completed_slots: 0, counted_trials: 0 }, runs: 0, next_run_number: 1, last_run: null, unavailable: { last_run: 'no_runs' } }
  const view = runContextView(parseThesisContext(empty, []))
  assert.deepEqual(view.tried, { kind: 'value', value: 0 })
  assert.deepEqual(view.nextRun, { kind: 'value', value: 1 })
  assert.deepEqual(view.lastRun, { kind: 'none' })
})

test('the last run of a set reads its served reason; an older backend without numbers is Being built', () => {
  const set = parseThesisContext(PRO_CONTEXT, [testRow(TEST, '2026-12-04T10:00:00+00:00', SET_NUMBERS)])
  assert.deepEqual(runContextView(set).lastResult, { kind: 'missing', word: 'Per variant', detail: 'A set has one result per variant. Open it to read them.' })
  const bare = parseThesisContext(PRO_CONTEXT, [testRow(TEST, '2026-12-04T10:00:00+00:00', undefined)])
  assert.deepEqual(runContextView(bare).lastResult, { kind: 'being-built' })
})

test('a failed last run says why it failed, from the code its test carries', () => {
  const none = { return_after_costs: null, benchmark_return: null, worst_fall: null, unavailable: { return_after_costs: 'not_completed', benchmark_return: 'not_completed', worst_fall: 'not_completed' } }
  const last = (failure_code: unknown) => runContextView(parseThesisContext(PRO_CONTEXT, [{ ...testRow(TEST, '2026-12-04T10:00:00+00:00', none), status: 'failed', failure_code }])).lastResult
  assert.deepEqual(last('timeout'), { kind: 'missing', word: 'Failed', detail: 'The time limit was reached before the work was done.' })
  for (const unnamed of [null, 'a_new_code']) assert.deepEqual(last(unnamed), { kind: 'missing', word: 'Failed', detail: 'The reason was not recorded.' })
  assert.deepEqual(last(undefined), { kind: 'missing', word: 'Not finished', detail: 'This run has no complete result.' })
})

test('a part that breaks the contract is unreadable alone; the other parts and the thesis stay', async () => {
  const UNREADABLE = 'detail_part_unreadable'
  // [the served context, its `tests[]`, the parts that cannot be read]
  const cases: [unknown, unknown[], string[]][] = [
    [{ ...PRO_CONTEXT, variants_tried: { ...PRO_CONTEXT.variants_tried, counted_trials: 9 } }, tests, ['variantsTried']],
    [{ ...PRO_CONTEXT, variants_tried: null }, tests, ['variantsTried']],
    [{ ...PRO_CONTEXT, runs: -1 }, tests, ['runs']],
    // Which of the two is wrong is not known: both, and only both.
    [{ ...PRO_CONTEXT, next_run_number: 2 }, tests, ['runs', 'nextRunNumber']],
    // An unreadable last run leaves its result unreadable too: which run it was is not known.
    [{ ...PRO_CONTEXT, last_run: { test_id: TEST, at: 'yesterday' } }, tests, ['lastRun', 'lastRunNumbers']],
    [{ ...PRO_CONTEXT, last_run: null, unavailable: { last_run: 'no_runs' } }, tests, ['runs', 'lastRun', 'lastRunNumbers']],
    // The last run is not in `tests[]`, or its numbers are malformed: only its result.
    [{ ...PRO_CONTEXT, last_run: { test_id: 'someone-else', at: '2026-12-04T10:00:00+00:00' } }, tests, ['lastRunNumbers']],
    [PRO_CONTEXT, [testRow(TEST, '2026-12-04T10:00:00+00:00', { ...NUMBERS, return_after_costs: 'lots' })], ['lastRunNumbers']],
  ]
  for (const [bad, rows, parts] of cases) {
    const { src } = source(() => detail(bad, rows))
    const page = await src.getThesis(THESIS)
    assert.equal(page.summary.id, THESIS)
    const c = page.context!
    const unreadable = Object.entries(c.unavailable).filter(([, r]) => r === UNREADABLE).map(([k]) => k).sort()
    assert.deepEqual(unreadable, [...parts].sort(), JSON.stringify(bad))
    const view = runContextView(c)
    // Every other part keeps its served value.
    if (!parts.includes('variantsTried')) assert.deepEqual(view.tried, { kind: 'value', value: 4 })
    if (!parts.includes('nextRunNumber')) assert.deepEqual(view.nextRun, { kind: 'value', value: 3 })
    else assert.deepEqual(view.nextRun, { kind: 'missing', word: 'Not known', detail: 'This part of the run cannot be read.' })
    if (!parts.includes('lastRun')) assert.equal(view.lastRun.kind, 'value')
    if (parts.includes('lastRunNumbers')) assert.equal(view.lastResult.kind, 'missing')
  }
  // Not an object, or reasons that are not words: nothing can be read, and the thesis still opens.
  for (const bad of ['context', { ...PRO_CONTEXT, unavailable: { runs: 4 } }]) {
    const { src } = source(() => detail(bad))
    const c = (await src.getThesis(THESIS)).context!
    assert.deepEqual([c.unavailable.variantsTried, c.unavailable.nextRunNumber, c.unavailable.lastRunNumbers], [UNREADABLE, UNREADABLE, UNREADABLE])
  }
  // A broken thesis line still fails the read, as before.
  const { src } = source(() => ({ ...detail(PRO_CONTEXT), summary: { ...summary(), status: 'live' } }))
  await assert.rejects(src.getThesis(THESIS), upstream)
})

test('an older backend sends no context: every part Being built; a failed thesis read is Not loaded', async () => {
  const { src } = source(() => detail(undefined))
  const view = runContextView((await src.getThesis(THESIS)).context!)
  assert.deepEqual([view.tried.kind, view.nextRun.kind, view.lastResult.kind], ['being-built', 'being-built', 'being-built'])
  assert.deepEqual(runContextView(unreadContext()).nextRun, { kind: 'missing', word: 'Not loaded', detail: 'The thesis did not load.' })
})

test('the fixture thesis serves its context through the same reader, locked on Free', async () => {
  const pro = await new FixtureSource(DEFAULT_FIXTURE_STATE).getThesis(specId('winners'))
  assert.equal(pro.context!.runs, pro.tests.length)
  assert.equal(pro.context!.nextRunNumber, pro.tests.length + 1)
  assert.equal(pro.context!.lastRun?.testId, pro.tests[0].id)
  assert.equal(typeof pro.context!.variantsTried?.countedTrials, 'number')
  const free = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'free' }).getThesis(specId('winners'))
  assert.equal(free.context!.variantsTried, null)
  assert.equal(free.context!.unavailable.variantsTried, 'pro_plan_required')
  const fresh = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, thesis: 'new' }).getThesis(specId('winners'))
  assert.deepEqual([fresh.context!.runs, fresh.context!.nextRunNumber, fresh.context!.lastRun, fresh.context!.unavailable.lastRun], [0, 1, null, 'no_runs'])
})

/* ---------- ENG-373: why a compare year has no figure ---------- */

function comparison(years: unknown[]) {
  const same = (fact: string, value: Record<string, unknown>) => ({ fact, state: 'same', a: value, b: value })
  const estimate = { point: 0.05, interval_90: null, point_unavailable: null, interval_unavailable: 'too_few_trading_days' }
  return {
    version: 1,
    a: { test_id: TEST, thesis_id: THESIS, variant_id: 'v001', status: 'completed' },
    b: { test_id: OLDER, thesis_id: THESIS, variant_id: 'v001', status: 'completed' },
    comparable: true,
    facts: [same('period', { start: '2025-01-02', end: '2025-12-31' }), same('snapshot', { dataset_sha256: 'c4e9' }), same('benchmark', { symbol: 'SPY', type: 'total_return', return_basis: 'total_return' }), same('costs', { costs_enabled: true, transaction_cost_bps: 5, slippage_bps: 2 })],
    facts_differ: [], facts_unknown: [], config_diff: [],
    difference: {
      version: 1, method: 'stationary_block_bootstrap', seed: 259, resamples: 512, mean_block_length_days: 2, mean_block_length_rule: 'ceil_cube_root_trading_days',
      shared_days: 2, a_only_days: 0, b_only_days: 0, dates: ['2025-01-02', '2025-01-03'], daily: [0.001, -0.0005],
      total_points: estimate, annualized_mean_points: estimate, calendar_years: years,
    },
    unavailable: {},
  }
}
const year = (patch: Record<string, unknown>) => ({ year: 2025, a_return: 0.2, b_return: 0.15, difference_points: 0.05, days: 2, first_date: '2025-01-02', last_date: '2025-01-03', ...patch })
const readComparison = (years: unknown[]) => parseComparison(camelizeKeys(comparison(years)))

test('a compare year keeps the served reason for each null figure', () => {
  // finance-backend tests/test_model_lab_compare.py: a compounded return too large for a float.
  const [huge, calm] = readComparison([
    year({ a_return: null, difference_points: null, unavailable: { a_return: 'nonfinite_estimate', difference_points: 'nonfinite_estimate' } }),
    year({ year: 2026, a_return: -100, unavailable: {} }),
  ]).difference!.calendarYears
  assert.deepEqual(huge.unavailable, { aReturn: 'nonfinite_estimate', differencePoints: 'nonfinite_estimate' })
  assert.equal(calm.aReturn, -100)
  // An older backend sends no reasons: still read.
  assert.equal(readComparison([year({})]).difference!.calendarYears[0].unavailable, undefined)
  // Served reasons must cover every null figure, and be words.
  for (const bad of [year({ a_return: null, unavailable: {} }), year({ difference_points: null, unavailable: { a_return: 'nonfinite_estimate' } }), year({ unavailable: { a_return: 3 } }), year({ unavailable: [] })]) {
    assert.throws(() => readComparison([bad]), upstream)
  }
})

test('the fixture serves the nonfinite year reason in its partial state', async () => {
  const src = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, data: 'partial' })
  const page = await src.listRuns({ job: 'beat', limit: 100 })
  const singles = page.items.filter((i) => i.variants === 1 && i.status === 'completed')
  const c = await src.compareRuns({ testId: singles[0].testId, variantId: 'v001' }, { testId: singles[1].testId, variantId: 'v001' })
  const first = c.difference?.calendarYears[0]
  if (first) assert.deepEqual(first.unavailable, { aReturn: 'nonfinite_estimate', differencePoints: 'nonfinite_estimate' })
})
