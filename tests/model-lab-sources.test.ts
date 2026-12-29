import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test, { beforeEach } from 'node:test'
import { handleModelLabRequest, type BffRequest } from '../lib/model-lab/bff'
import { CAPABILITY_STATES, UNKNOWN_KIND_REASON, UNKNOWN_STATE_REASON, capabilityTag, exitgapBelowConf, parseCapabilities, whenHolds } from '../lib/model-lab/capabilities'
import { ModelLabError, type Draft } from '../lib/model-lab/contract'
import { CAPABILITIES_RICH } from '../lib/model-lab/fixtures/capabilities-rich'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { LOCKED_PLAN_REASONS } from '../lib/model-lab/fixtures/capabilities'
import { coverage, COVERAGE_NON_US, COVERAGE_SYMBOLS } from '../lib/model-lab/fixtures/coverage'
import { HEAVY_THESES, decodeRunCursor, encodeRunCursor } from '../lib/model-lab/fixtures/run-index'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, parseFixtureState, type FixtureState } from '../lib/model-lab/fixtures/source'
import { parseDraft } from '../lib/model-lab/validate'
import { parseRunsQuery, parseUniverseResolveBody, runsQueryString, type RunsQuery } from '../lib/model-lab/read-models'
import { parseRunIndex, type RunIndexPage } from '../lib/model-lab/run-index'
import { DROPPED_REASON, MEMBERS_TODAY, TEST_PERIOD_LIMIT, droppedReasonText, kindLimitLine, limitLine, servesOwnLimit, parseUniverseResolution, resolveForDraft, universeWindowKey, type UniverseResolution } from '../lib/model-lab/universes'
import { defaultValues } from '../lib/model-lab/params'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { pricesOnFile, pricesOnFileState, type SpanEnd } from '../lib/model-lab/price-spans'
import { reasonText, reasonWord } from '../lib/model-lab/results'

/*
 * FO-1 (N-decisions §10.3): the sources serve capabilities, the run index and universe resolve.
 * The capabilities fixtures are finance-backend's own exports (483d953); the run index and
 * resolver shapes follow BE-4 `RunIndexResponse` and the "Universes (BE-5)" shape in the
 * backend's capabilities document. Numbers and symbols are synthetic.
 */

beforeEach(() => resetFixtureWorld())

const upstream = (fn: () => unknown) => assert.throws(fn, (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')
const invalid = (fn: () => unknown) => assert.throws(fn, (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
const clone = <T,>(value: T): T => structuredClone(value)
type Json = Record<string, unknown>
const v1 = () => clone(CAPABILITIES_V1) as Json & { jobs: Json[]; universes: Json[]; sections: (Json & { settings: Json[] })[]; constraints: Json[]; result_blocks: Json[] }

/* ---------- capabilities: the contract ---------- */

test('both backend exports parse: the served payload and the layout example', () => {
  const served = parseCapabilities(CAPABILITIES_V1)
  assert.equal(served.example, false)
  assert.equal(served.viewer.plan, 'internal')
  assert.deepEqual(served.jobs.map((j) => j.id), ['beat', 'rise', 'barrier', 'size', 'crash', 'risk', 'rank', 'signal', 'rating', 'rebound', 'fair'])
  assert.deepEqual(served.universes.map((u) => u.kind), ['one', 'list', 'watchlist', 'sector', 'etf', 'country', 'platform'])
  assert.deepEqual(served.sections.map((s) => s.id), ['job', 'stocks', 'target', 'features', 'model', 'rules', 'review'])
  assert.equal(served.resultBlocks.length, 34)
  assert.equal(served.limits.symbolYears.limit, 662)
  // BE-40: the served export carries the catalogue and its sources.
  assert.ok(served.features.catalogue && served.features.catalogue.length > 0)
  assert.equal(served.features.catalogueSources?.reduce((n, s) => n + s.definitions, 0), served.features.catalogue.length)
  // Every rule universe names its limit (decision 2).
  for (const u of served.universes.filter((x) => x.membership === 'current')) assert.match(u.limit?.text ?? '', new RegExp(`^${MEMBERS_TODAY}`))
  // Setting ids keep the platform's spelling: the payload is read raw.
  const rigor = served.constraints.find((c) => c.setting === 'rigor')
  assert.deepEqual(rigor?.when, [{ variants_above: [1] }])
  assert.equal(served.sections.flatMap((s) => s.settings).find((s) => s.id === 'reuse_test_id')?.availability.state, 'not_yet')

  const rich = parseCapabilities(CAPABILITIES_RICH)
  assert.equal(rich.example, true)
  assert.ok(rich.exampleNote)
  assert.ok((rich.features.catalogue?.length ?? 0) >= 55)
  assert.equal(rich.jobs.find((j) => j.id === 'rank')?.availability.state, 'available')
  // ENG-352 (finance-backend de9d824): the example's Pro viewer sees the checks; only the luck block stays locked.
  assert.equal(rich.resultBlocks.find((b) => b.id === 'honesty.checks')?.availability.state, 'available')
  assert.equal(rich.resultBlocks.find((b) => b.id === 'honesty.chance_line')?.availability.state, 'locked_plan')
  assert.deepEqual(rich.sections.find((s) => s.id === 'target')?.settings.find((s) => s.id === 'classes')?.options?.map((o) => o.id), [2, 3])
})

test('every served state reads through the one tag function, with its reason', () => {
  const served = parseCapabilities(CAPABILITIES_RICH)
  const all = [...served.jobs, ...served.universes, ...served.resultBlocks].map((e) => e.availability)
  assert.ok(all.every((a) => (CAPABILITY_STATES as readonly string[]).includes(a.state)))
  for (const a of all) {
    const tag = capabilityTag(a, { plan: 'pro' })
    assert.equal(tag.selectable, a.state === 'available')
    assert.equal(tag.upgrade, false)
    if (a.state !== 'available') assert.ok(tag.reason, 'a tag never appears alone')
  }
  const locked = served.resultBlocks.find((b) => b.id === 'honesty.chance_line')!.availability
  assert.equal(capabilityTag(locked, { plan: 'pro' }).tag, 'Locked · plan')
  assert.equal(capabilityTag(served.jobs.find((j) => j.id === 'rating')!.availability, { plan: 'pro' }).tag, 'Needs data')
  assert.equal(capabilityTag(served.universes.find((u) => u.kind === 'platform')!.availability, { plan: 'pro' }).tag, 'Needs a decision')
  // BE-5 (finance-backend 159301e): sector is served available.
  assert.equal(capabilityTag(served.universes.find((u) => u.kind === 'sector')!.availability, { plan: 'pro' }).tag, 'Available')
})

test('a malformed payload is upstream', () => {
  const broken: ((b: ReturnType<typeof v1>) => void)[] = [
    (b) => { b.schema = 'something.else' },
    (b) => { b.version = 2 },
    (b) => { delete b.jobs },
    (b) => { delete b.limits },
    (b) => { b.jobs[0].availability = { state: 'not_yet', reason: null } },
    (b) => { b.jobs[0].id = 'Beat a benchmark' },
    (b) => { b.jobs.push(clone(b.jobs[0])) },
    (b) => { b.universes[3].limit = null },
    (b) => { b.universes[0].max_assets = 0 },
    (b) => { b.sections[0].settings[0].options = [{ id: { x: 1 }, label: null, availability: { state: 'available', reason: null }, note: null }] },
    (b) => { b.sections[1].settings[1].min = 20 },
    (b) => { b.constraints[0].when = [{}] },
    (b) => { b.result_blocks[0].fields = 'series' },
    (b) => { (b.limits as Json).history_years = { min: 5, max: 1 } },
    (b) => { b.settings_catalogue = null },
  ]
  for (const [i, change] of broken.entries()) {
    const body = v1()
    change(body)
    upstream(() => parseCapabilities(body))
    assert.ok(i >= 0)
  }
  upstream(() => parseCapabilities(null))
  upstream(() => parseCapabilities([]))
})

test('unknown future entries degrade, never fail the page', () => {
  const body = v1()
  body.new_part = { anything: true }
  // A state word this site does not know: the most conservative tag, not selectable, with a reason.
  body.jobs[0].availability = { state: 'in_review', reason: null }
  body.jobs.push({ ...clone(body.jobs[1]), id: 'meta_label', name: 'Meta label', availability: { state: 'preview', reason: 'Trying it out.' } })
  body.jobs.push({ ...clone(body.jobs[1]), id: 'old_job', availability: { state: 'retired', reason: 'Gone.' } })
  body.universes.push({ ...clone(body.universes[3]), kind: 'index' })
  body.sections[0].settings.push({ ...clone(body.sections[0].settings[0]), id: 'shape', kind: 'slider2d' })
  body.constraints.push({ ...clone(body.constraints[0]), effect: 'warn_softly' })
  body.result_blocks.push({ id: 'outcome.new', surface: 'stream', fields: ['x'], plan: null, availability: { state: 'available', reason: null } })
  const read = parseCapabilities(body)
  const beat = read.jobs.find((j) => j.id === 'beat')!
  assert.deepEqual(beat.availability, { state: 'not_yet', reason: UNKNOWN_STATE_REASON, served: 'in_review' })
  assert.deepEqual(capabilityTag(beat.availability, { plan: 'pro' }), { tag: 'Not yet', reason: UNKNOWN_STATE_REASON, selectable: false, upgrade: false })
  const meta = read.jobs.find((j) => j.id === 'meta_label')!
  assert.deepEqual([meta.availability.state, meta.availability.reason], ['not_yet', 'Trying it out.'])
  assert.equal(read.jobs.some((j) => j.id === 'old_job'), false, 'retired is not shown')
  assert.equal(read.universes.some((u) => (u.kind as string) === 'index'), false)
  const shape = read.sections[0].settings.find((s) => s.id === 'shape')!
  assert.deepEqual([shape.kind, shape.servedKind, shape.availability.state, shape.availability.reason], ['other', 'slider2d', 'not_yet', UNKNOWN_KIND_REASON])
  // The seven served constraints; the unknown effect is dropped.
  assert.equal(read.constraints.length, 7)
  assert.equal(read.resultBlocks.find((b) => b.id === 'outcome.new')?.surface, null)
})

test('a served when holds as the quote decides, pseudo-settings included', () => {
  const served = parseCapabilities(CAPABILITIES_V1)
  const exitgap = served.constraints.find((c) => c.setting === 'exitgap')!
  assert.deepEqual(exitgap.when, [{ exitgap_below_conf: [true], label: ['barrier'] }, { exitgap_below_conf: [true], model: ['ridge'] }])
  assert.equal(exitgapBelowConf([5], [55]), true)
  assert.equal(exitgapBelowConf([60, 70], [50, 55]), false)
  assert.equal(exitgapBelowConf([60, 50], [55]), true, 'some exitgap below some conf')
  assert.equal(exitgapBelowConf([], [55]), false)
  const choose = (values: Record<string, (string | number)[]>, variants = 1) => ({ values, variants })
  assert.equal(whenHolds(exitgap.when, choose({ label: ['barrier'], model: ['logit'], exitgap: [5], conf: [55] })), true)
  assert.equal(whenHolds(exitgap.when, choose({ label: ['barrier'], model: ['logit'], exitgap: [60], conf: [55] })), false, 'exitgap at or above conf: no note')
  assert.equal(whenHolds(exitgap.when, choose({ label: ['outperform'], model: ['ridge'], exitgap: [5], conf: [55] })), true)
  assert.equal(whenHolds(exitgap.when, choose({ label: ['outperform'], model: ['logit'], exitgap: [5], conf: [55] })), false)
  const rigor = served.constraints.find((c) => c.setting === 'rigor')!
  assert.equal(whenHolds(rigor.when, choose({}, 2)), true)
  assert.equal(whenHolds(rigor.when, choose({}, 1)), false)
  assert.equal(whenHolds([{ some_new_pseudo: [true] }], choose({})), false, 'an unknown key does not hold')
})

/* ---------- capabilities: the fixture source ---------- */

test('the fixture serves the payload per viewer, like the platform', async () => {
  const pro = await new FixtureSource(DEFAULT_FIXTURE_STATE).capabilities()
  assert.equal(pro.viewer.plan, 'pro')
  // ENG-352 (finance-backend de9d824, `MINIMUM_PLAN`): Pro sees the checks; the luck block stays internal.
  assert.equal(pro.resultBlocks.find((b) => b.id === 'honesty.checks')?.availability.state, 'available')
  assert.deepEqual(pro.resultBlocks.find((b) => b.id === 'honesty.chance_line')?.availability, { state: 'locked_plan', reason: LOCKED_PLAN_REASONS.internal, served: 'locked_plan' })
  const free = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'free' }).capabilities()
  for (const id of ['honesty.checks', 'honesty.envelope', 'honesty.intervals', 'honesty.check_families', 'honesty.set_results']) {
    assert.deepEqual(free.resultBlocks.find((b) => b.id === id)?.availability, { state: 'locked_plan', reason: 'Shown on the Pro plan and above.', served: 'locked_plan' }, id)
  }
  assert.deepEqual(free.resultBlocks.find((b) => b.id === 'honesty.chance_line')?.availability, { state: 'locked_plan', reason: 'Shown on the internal research plan only.', served: 'locked_plan' })
  const internal = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal' }).capabilities()
  assert.ok(internal.resultBlocks.filter((b) => b.id.startsWith('honesty.')).every((b) => b.availability.state !== 'locked_plan'))
  assert.equal(pro.resultBlocks.find((b) => b.id === 'outcome.headline')?.availability.state, 'available')
  // BE-5 (finance-backend 159301e): the rule kinds are served available; whole platform still needs a decision.
  assert.deepEqual(pro.universes.filter((u) => u.availability.state === 'available').map((u) => u.kind), ['one', 'list', 'watchlist', 'sector', 'etf', 'country'])
  assert.equal(pro.universes.find((u) => u.kind === 'platform')?.availability.state, 'needs_decision')
  // The tag does not move with the data: only the resolve answer says the data is missing.
  const missing = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, universes: 'needs-data' }).capabilities()
  assert.equal(missing.universes.find((u) => u.kind === 'sector')?.availability.state, 'available')
  const rich = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'rich' }).capabilities()
  assert.equal(rich.example, true)
  await assert.rejects(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'absent' }).capabilities(), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  // The preview cookie knows the three new axes, and refuses words outside them.
  const state = parseFixtureState('scale=heavy;universes=needs-data;capabilities=rich')
  assert.deepEqual([state.scale, state.universes, state.capabilities], ['heavy', 'needs-data', 'rich'])
  assert.equal(parseFixtureState('universes=wired').universes, 'served')
  assert.equal(parseFixtureState('scale=huge').scale, 'normal')
})

/* ---------- the run index: the reader ---------- */

const runItem = (patch: Json = {}): Json => ({
  test_id: 't1', run_id: 'j1', thesis_id: 'th1', thesis_title: 'A thesis', statement: 'A sentence', job: 'beat',
  universe: { kind: 'list', count: 8 }, at: '2026-12-04T10:00:00+00:00', finished_at: '2026-12-04T10:06:00+00:00',
  status: 'completed', failure_code: null, variants: 1, kept: false, cost: 1.4,
  // BE-38 (finance-backend 419741c `RunNumbers`): points ahead after costs; the 90% range is never in the index.
  models: ['logit'], horizons: [10],
  // finance-backend #289: the benchmark the run is judged against.
  benchmark: { kind: 'market', symbol: 'SPY' },
  numbers: { return_after_costs: 3.2, benchmark_return: 1.1, worst_fall: -12.5, excess_points: 2.1, excess_points_interval_90: null, unavailable: { excess_points_interval_90: 'not_in_durable_record' } },
  unavailable: {}, ...patch,
})
const runPage = (patch: Json = {}): Json => ({
  job: 'beat', items: [runItem()], next_cursor: null,
  counts: { total: 1, by_job: { beat: 1, rise: 0, barrier: 0, meta_label: 0 }, job_not_recorded: 0 }, ...patch,
})

test('the run index reads the BE-4 shape, raw, into camelCase', () => {
  const page = parseRunIndex(runPage())
  assert.equal(page.job, 'beat')
  assert.deepEqual(page.counts, { total: 1, byJob: { beat: 1, rise: 0, barrier: 0, meta_label: 0 }, jobNotRecorded: 0 })
  const [item] = page.items
  assert.deepEqual([item.testId, item.runId, item.thesisTitle, item.universe, item.kept, item.cost], ['t1', 'j1', 'A thesis', { kind: 'list', count: 8 }, false, 1.4])
  assert.deepEqual(item.numbers, { returnAfterCosts: 3.2, benchmarkReturn: 1.1, worstFall: -12.5, excessPoints: 2.1, excessPointsInterval90: null, unavailable: { excessPointsInterval90: 'not_in_durable_record' } })
  assert.deepEqual([item.models, item.horizons, item.benchmark], [['logit'], [10], { kind: 'market', symbol: 'SPY' }])
  // A backend before BE-38 sends none of them: each is null and marked not served, never 0.
  const before = runItem()
  delete before.models
  delete before.horizons
  delete before.benchmark
  before.numbers = { return_after_costs: 3.2, benchmark_return: 1.1, worst_fall: -12.5, unavailable: {} }
  const old = parseRunIndex(runPage({ items: [before] })).items[0]
  assert.deepEqual([old.numbers.excessPoints, old.numbers.excessPointsInterval90, old.models, old.horizons], [null, null, null, null])
  assert.deepEqual(old.numbers.unavailable, { excessPoints: 'not_served', excessPointsInterval90: 'not_served' })
  assert.deepEqual(old.unavailable, { models: 'not_served', horizons: 'not_served', benchmark: 'not_served' })
  // A null without its reason is malformed.
  assert.throws(() => parseRunIndex(runPage({ items: [runItem({ numbers: { return_after_costs: 3.2, benchmark_return: 1.1, worst_fall: -12.5, excess_points: null, excess_points_interval_90: null, unavailable: {} } })] })))
  // A set has no headline: each number is null with its reason.
  const set = parseRunIndex(runPage({ items: [runItem({ variants: 4, numbers: { return_after_costs: null, benchmark_return: null, worst_fall: null, unavailable: { return_after_costs: 'test_is_a_set', benchmark_return: 'test_is_a_set', worst_fall: 'test_is_a_set' } } })] }))
  assert.equal(set.items[0].numbers.unavailable.returnAfterCosts, 'test_is_a_set')
  // Older shape without `job_not_recorded`; a newer status and universe kind degrade.
  const older = runPage({ items: [runItem({ status: 'archived', universe: { kind: 'index', count: 30 } })] })
  delete (older.counts as Json).job_not_recorded
  const read = parseRunIndex(older)
  assert.deepEqual([read.counts.jobNotRecorded, read.items[0].status, read.items[0].universe?.kind], [0, 'unknown', null])
  // A run with no assets has a count and no kind (finance-backend 483d953 `universe_of`); no count at all is null.
  const empty = parseRunIndex(runPage({ items: [runItem({ universe: { kind: null, count: 0 }, unavailable: { universe: 'no_assets' } })] })).items[0]
  assert.deepEqual([empty.universe, empty.unavailable], [{ kind: null, count: 0 }, { universe: 'no_assets' }])
  assert.equal(parseRunIndex(runPage({ items: [runItem({ universe: null, unavailable: { universe: 'not_recorded' } })] })).items[0].universe, null)
})

test('a malformed run index is upstream', () => {
  for (const patch of [
    { job: 'Beat' },
    { items: [runItem({ job: 'rise' })] },
    { items: [runItem({ numbers: { return_after_costs: null, benchmark_return: 1, worst_fall: 1, unavailable: {} } })] },
    { items: [runItem({ at: 'yesterday' })] },
    { items: [runItem({ cost: -1 })] },
    { items: [runItem({ kept: 'no' })] },
    { items: [runItem({ status: 3 })] },
    { counts: { total: 0, by_job: { beat: 0 } } },
    { counts: { total: 1, by_job: { Beat: 1 } } },
    { next_cursor: 7 },
  ]) upstream(() => parseRunIndex(runPage(patch)))
})

test('the run index query takes thesis_id and limit, and nothing else new', () => {
  const thesis = '11111111-2222-4333-8444-555555555555'
  const query = parseRunsQuery(new URLSearchParams(`job=beat&thesis_id=${thesis}&limit=50`))
  assert.deepEqual(query, { job: 'beat', thesisId: thesis, limit: 50 })
  assert.equal(runsQueryString(query), `job=beat&thesis_id=${thesis}&limit=50`)
  // finance-backend 483d953 refuses every rule kind until runs store their rule (BE-6).
  assert.deepEqual(parseRunsQuery(new URLSearchParams('job=beat&universe_kind=one')), { job: 'beat', universeKind: 'one' })
  for (const kind of ['watchlist', 'sector', 'country', 'etf', 'platform']) invalid(() => parseRunsQuery(new URLSearchParams(`job=beat&universe_kind=${kind}`)))
  for (const q of ['job=beat&thesis_id=abc', 'job=beat&limit=0', 'job=beat&limit=101', 'job=beat&limit=1.5', 'job=beat&sort=at']) invalid(() => parseRunsQuery(new URLSearchParams(q)))
})

/* ---------- the run index: the fixture ---------- */

const NOW = Date.parse('2026-12-05T15:00:00Z')
const heavy = (state: Partial<FixtureState> = {}) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, scale: 'heavy', ...state }, undefined, () => NOW)

async function everyPage(source: FixtureSource, query: RunsQuery): Promise<RunIndexPage['items']> {
  const out: RunIndexPage['items'][number][] = []
  let cursor: string | undefined
  for (let i = 0; i < 100; i++) {
    const page = await source.listRuns({ ...query, cursor })
    out.push(...page.items)
    if (!page.nextCursor) return out
    cursor = page.nextCursor
  }
  throw new Error('paging never ended')
}

test('the heavy account has the design data counts: 486 runs, 31 theses, 9 kept, pages of 25', async () => {
  assert.equal(HEAVY_THESES.length, 31)
  const first = await heavy().listRuns({ job: 'beat' })
  assert.deepEqual(first.counts.byJob, { beat: 212, rise: 96, barrier: 141, size: 37, crash: 0, risk: 0, rank: 0, signal: 0, rating: 0, rebound: 0, fair: 0 })
  assert.equal(Object.values(first.counts.byJob).reduce((a, b) => a + b, 0), 486)
  assert.equal(first.counts.total, 212)
  assert.equal(first.items.length, 25)
  assert.ok(first.nextCursor)
  const kept = await heavy().listRuns({ job: 'beat', kept: true })
  assert.equal(Object.values(kept.counts.byJob).reduce((a, b) => a + b, 0), 9)
  const all = (await Promise.all((['beat', 'rise', 'barrier', 'size'] as const).map((job) => everyPage(heavy(), { job })))).flat()
  assert.equal(all.length, 486)
  assert.equal(new Set(all.map((r) => r.testId)).size, 486)
  assert.equal(new Set(all.map((r) => r.thesisId)).size, 31)
  assert.equal(all.filter((r) => r.kept).length, 9)
  // The founder's theses never appear in the scale account (R3-11), and neither does GLD.
  for (const name of ['Recent winners', 'Calm stocks', 'Gold fund']) assert.equal(all.some((r) => r.thesisTitle === name), false)
})

test('the heavy pages are deterministic, newest first, and the keyset cursor walks them without gaps', async () => {
  const a = await heavy().listRuns({ job: 'barrier' })
  const b = await heavy().listRuns({ job: 'barrier' })
  assert.deepEqual(a, b)
  const rows = await everyPage(heavy(), { job: 'barrier' })
  assert.equal(rows.length, 141)
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].at >= rows[i].at, 'sorted by date only')
  const cursor = encodeRunCursor(rows[24].at, rows[24].testId)
  assert.equal(a.nextCursor, cursor)
  assert.deepEqual(decodeRunCursor(cursor), { at: rows[24].at, testId: rows[24].testId })
  assert.equal((await heavy().listRuns({ job: 'barrier', cursor })).items[0].testId, rows[25].testId)
  invalid(() => decodeRunCursor('bm90LWpzb24'))
  await assert.rejects(heavy().listRuns({ job: 'barrier', cursor: 'bm90LWpzb24' }), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
})

test('the heavy account filters by search, universe kind and thesis; counts follow the filters', async () => {
  const banks = await heavy().listRuns({ job: 'beat', q: 'BIG BANKS' })
  assert.equal(banks.counts.total, 15)
  assert.equal(banks.counts.byJob.barrier, 18, 'other jobs are counted under the same search')
  const one = await everyPage(heavy(), { job: 'beat', universeKind: 'one' })
  assert.ok(one.length > 0 && one.every((r) => r.universe?.kind === 'one'))
  const lists = await heavy().listRuns({ job: 'beat', universeKind: 'list' })
  assert.equal(lists.counts.total + (await heavy().listRuns({ job: 'beat', universeKind: 'one' })).counts.total, 212)
  const thesisId = one[0].thesisId
  const ofThesis = await everyPage(heavy(), { job: 'beat', thesisId })
  assert.ok(ofThesis.every((r) => r.thesisId === thesisId))
  assert.equal((await heavy().listRuns({ job: 'beat', limit: 100 })).items.length, 100)
})

test('the normal account lists the tests its thesis pages show; a run with no job is counted apart', async () => {
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const beat = await source.listRuns({ job: 'beat' })
  assert.ok(beat.items.length > 0)
  assert.ok(beat.items.every((r) => r.job === 'beat'))
  // The `quiet` thesis says "falls less", which is not a job.
  assert.ok(beat.counts.jobNotRecorded > 0)
  const thesis = await source.getThesis(beat.items[0].thesisId)
  assert.ok(thesis.tests.some((t) => t.id === beat.items[0].testId))
  assert.equal((await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, account: 'empty' }).listRuns({ job: 'beat' })).counts.total, 0)
})

/* ---------- universe resolve ---------- */

const wired = () => new FixtureSource(DEFAULT_FIXTURE_STATE, undefined, () => NOW)
const resolved = (r: UniverseResolution) => {
  assert.equal(r.outcome, 'resolved')
  return r as Extract<UniverseResolution, { outcome: 'resolved' }>
}

test('the fixture coverage is 686 symbols, 125 outside the US, without GLD', () => {
  const COVERAGE = coverage()
  assert.equal(COVERAGE.length, COVERAGE_SYMBOLS)
  assert.equal(new Set(COVERAGE.map((s) => s.ticker)).size, 686)
  assert.equal(COVERAGE.filter((s) => s.country !== 'US').length, COVERAGE_NON_US)
  assert.equal(COVERAGE.some((s) => s.ticker === 'GLD'), false)
})

test('an older platform without the resolver is not open, in the fixture as on the platform', async () => {
  const r = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, universes: 'not-open' }).resolveUniverse({ kind: 'sector', ref: 'Technology', cap: null })
  assert.deepEqual(r, { outcome: 'not_open', rule: { kind: 'sector', ref: 'Technology', cap: null } })
})

test('missing or empty backing data answers needs_data with its reason, though the tag says available', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, universes: 'needs-data' }, undefined, () => NOW)
  for (const [kind, ref] of [['sector', 'Technology'], ['country', 'PT'], ['etf', null]] as const) {
    const r = await source.resolveUniverse({ kind, ref, cap: null })
    assert.equal(r.outcome, 'unavailable', kind)
    const answer = r as Extract<UniverseResolution, { outcome: 'unavailable' }>
    assert.equal(answer.availability.state, 'needs_data')
    assert.match(answer.availability.reason ?? '', /research data/)
  }
  // A chosen list does not need the attribute tables.
  assert.equal((await source.resolveUniverse({ kind: 'list', ref: null, cap: null }, ['AAPL'])).outcome, 'resolved')
})

test('the fixture resolves one stock, a list, the watchlist, a sector and a country; the whole platform has no list', async () => {
  const one = resolved(await wired().resolveUniverse({ kind: 'one', ref: null, cap: null }, ['AAPL']))
  assert.deepEqual([one.tickers, one.membership, one.limit], [['AAPL'], 'chosen', null])
  const list = resolved(await wired().resolveUniverse({ kind: 'list', ref: null, cap: null }, ['MSFT', 'ZZZZ9', 'EDP.LS']))
  assert.deepEqual(list.tickers, ['MSFT', 'EDP.LS'])
  assert.deepEqual(list.dropped, [{ ticker: 'ZZZZ9', reason: 'not_in_dataset' }])
  const watch = resolved(await wired().resolveUniverse({ kind: 'watchlist', ref: null, cap: null }))
  assert.deepEqual([watch.count, watch.membership, watch.limit], [6, 'chosen', null])

  const tech = resolved(await wired().resolveUniverse({ kind: 'sector', ref: 'technology', cap: null }))
  assert.equal(tech.membership, 'current')
  assert.match(tech.limit?.text ?? '', /^Today's members only/)
  assert.ok(tech.count > 0 && tech.count <= 100)
  assert.equal(tech.tickers[0], 'AAPL')
  assert.ok(tech.tickers.every((t) => coverage().find((s) => s.ticker === t)?.country === 'US'), 'sector v1 is US-listed names')
  assert.equal(tech.asOf, '2026-12-05')
  const top10 = resolved(await wired().resolveUniverse({ kind: 'sector', ref: 'Technology', cap: { by: 'market_cap', n: 10 } }))
  assert.equal(top10.count, 10)
  assert.equal(top10.dropped.length, tech.count + tech.dropped.length - 10)
  assert.ok(top10.dropped.every((d) => d.reason === 'over_cap'))

  const portugal = resolved(await wired().resolveUniverse({ kind: 'country', ref: 'Portugal', cap: null }))
  assert.equal(portugal.count, 8)
  assert.deepEqual(resolved(await wired().resolveUniverse({ kind: 'country', ref: 'PT', cap: null })).tickers, portugal.tickers)
  const etfs = resolved(await wired().resolveUniverse({ kind: 'etf', ref: null, cap: null }))
  assert.ok(etfs.tickers.includes('SPY') && !etfs.tickers.includes('GLD'))

  // As BE-5: whole platform is not resolved; it stays "Needs a decision", with no list.
  const platform = await wired().resolveUniverse({ kind: 'platform', ref: null, cap: null })
  assert.equal(platform.outcome, 'unavailable')
  assert.equal((platform as Extract<UniverseResolution, { outcome: 'unavailable' }>).availability.state, 'needs_decision')

  await assert.rejects(wired().resolveUniverse({ kind: 'sector', ref: 'Shipping', cap: null }), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
  // Deterministic.
  assert.deepEqual(resolved(await wired().resolveUniverse({ kind: 'sector', ref: 'technology', cap: null })), tech)
})

test('a country resolves the largest names up to the cap, on either capabilities payload', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'rich' }, undefined, () => NOW)
  const us = resolved(await source.resolveUniverse({ kind: 'country', ref: 'US', cap: { by: 'market_cap', n: 20 } }))
  assert.deepEqual([us.count, us.tickers[0], us.availability.state], [20, 'AAPL', 'available'])
})

test('the resolve answer is read strictly; a rule universe always names its limit', () => {
  const rule = { kind: 'sector', ref: 'Technology', cap: null } as const
  const body = (patch: Json = {}): Json => ({
    rule, resolved: { tickers: ['AAPL', 'MSFT'], count: 2, as_of: '2026-12-05', dataset_sha256: 'a', universe_sha256: 'b', membership: 'current' },
    dropped: [{ ticker: 'XYZ', reason: 'thin_history' }], size: { used: 12, limit: 662 }, availability: { state: 'available', reason: null },
    limit: { id: 'current_members', text: "Today's members only. Stocks that left or were delisted are missing." }, ...patch,
  })
  const read = resolved(parseUniverseResolution(body(), rule))
  assert.deepEqual([read.count, read.size, read.dropped[0].reason], [2, { used: 12, limit: 662 }, 'thin_history'])
  assert.deepEqual(parseUniverseResolution(body({ resolved: null, availability: { state: 'not_yet', reason: 'Not wired yet.' } }), rule).outcome, 'unavailable')
  upstream(() => parseUniverseResolution(body({ limit: null }), rule))
  upstream(() => parseUniverseResolution(body({ resolved: null }), rule))
  upstream(() => parseUniverseResolution(body({ resolved: { tickers: ['AAPL'], count: 2, as_of: '2026-12-05', membership: 'current' } }), rule))
  upstream(() => parseUniverseResolution(body({ size: { used: -1, limit: 662 } }), rule))
  upstream(() => parseUniverseResolution(body({ availability: { state: 'needs_data', reason: null } }), rule))
})

test('#207: the resolved dataset and price spans are read when served, with their reasons when null, and left out when absent or unreadable', () => {
  const rule = { kind: 'sector', ref: 'Technology', cap: null } as const
  // Shaped as finance-backend d86fa70 `platform_datasets.dataset_facts` writes them, in ticker order.
  const served = {
    dataset: { sha256: 'a', cutoff: '2026-11-11', unavailable: {} },
    price_spans: [
      { ticker: 'AAPL', first_day: '1996-01-02', last_day: '2026-11-11', unavailable: {} },
      { ticker: 'MSFT', first_day: '1998-03-02', last_day: '2026-11-10', unavailable: {} },
    ],
  }
  const body = (members: Json): Json => ({
    rule, resolved: { tickers: ['AAPL', 'MSFT'], count: 2, as_of: '2026-12-05', dataset_sha256: 'a', universe_sha256: 'b', membership: 'current', ...members },
    dropped: [], size: null, availability: { state: 'available', reason: null }, limit: { id: 'current_members', text: "Today's members only." },
  })
  const present = resolved(parseUniverseResolution(body(served), rule))
  assert.deepEqual(present.dataset, { sha256: 'a', cutoff: '2026-11-11', unavailable: {} })
  assert.deepEqual(present.priceSpans?.map((s) => [s.ticker, s.firstDay, s.lastDay]), [['AAPL', '1996-01-02', '2026-11-11'], ['MSFT', '1998-03-02', '2026-11-10']])
  assert.equal(present.datasetSha256, 'a')

  // Null with its reason: the reason is kept beside the null, never a made-up day.
  const gaps = resolved(parseUniverseResolution(body({
    dataset: { sha256: 'a', cutoff: null, unavailable: { cutoff: 'cutoff_not_recorded' } },
    price_spans: [
      { ticker: 'AAPL', first_day: null, last_day: null, unavailable: { first_day: 'not_in_dataset', last_day: 'not_in_dataset' } },
      { ticker: 'MSFT', first_day: '1998-03-02', last_day: null, unavailable: { last_day: 'no_price_shard' } },
    ],
  }), rule))
  assert.deepEqual([gaps.dataset?.cutoff, gaps.dataset?.unavailable.cutoff], [null, 'cutoff_not_recorded'])
  assert.deepEqual(gaps.priceSpans?.map((s) => [s.firstDay, s.lastDay, s.unavailable.first_day ?? null, s.unavailable.last_day ?? null]), [[null, null, 'not_in_dataset', 'not_in_dataset'], ['1998-03-02', null, null, 'no_price_shard']])
  // The backend may also send `unavailable: null` for nothing missing.
  assert.equal(resolved(parseUniverseResolution(body({ ...served, dataset: { ...served.dataset, unavailable: null } }), rule)).dataset?.cutoff, '2026-11-11')

  // Absent (a platform before #207): the resolution still reads, with neither member.
  const absent = resolved(parseUniverseResolution(body({}), rule))
  assert.deepEqual([absent.dataset, absent.priceSpans, absent.count], [null, null, 2])

  // Unreadable members are left out whole; the rest of the answer still reads.
  const spans = served.price_spans
  for (const members of [
    { dataset: { sha256: 'a', cutoff: null, unavailable: {} } },
    { dataset: { sha256: 'a', cutoff: 'Nov 11', unavailable: {} } },
    { dataset: 'a' },
  ]) assert.equal(resolved(parseUniverseResolution(body({ ...served, ...members }), rule)).dataset, null)
  for (const priceSpans of [
    [spans[1], spans[0]],
    [spans[0]],
    [spans[0], { ...spans[1], last_day: null, unavailable: {} }],
    [spans[0], { ...spans[1], last_day: '2026-11-12' }],
    [spans[0], { ...spans[1], first_day: '2026-11-12', last_day: '2026-11-10' }],
    { AAPL: spans[0] },
  ]) assert.equal(resolved(parseUniverseResolution(body({ ...served, price_spans: priceSpans }), rule)).priceSpans, null)
})

test('#207 in the fixture: served, with gaps, or before #207, read through the same reader', async () => {
  const rule = { kind: 'sector', ref: 'technology', cap: null } as const
  const at = (universes: FixtureState['universes']) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'rich', universes }, undefined, () => NOW).resolveUniverse(rule)
  const served = resolved(await at('served'))
  assert.match(served.dataset?.cutoff ?? '', /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(served.dataset!.cutoff! < served.asOf)
  assert.deepEqual(served.priceSpans?.map((s) => s.ticker), served.tickers)
  assert.ok(served.priceSpans!.every((s) => s.firstDay !== null && s.lastDay === served.dataset!.cutoff))

  const gaps = resolved(await at('dataset-gaps'))
  assert.deepEqual([gaps.dataset?.cutoff, gaps.dataset?.unavailable.cutoff], [null, 'cutoff_not_recorded'])
  assert.deepEqual([gaps.priceSpans?.[0].firstDay, gaps.priceSpans?.[0].unavailable.first_day], [null, 'first_day_not_recorded'])
  assert.deepEqual([gaps.priceSpans?.[1].lastDay, gaps.priceSpans?.[1].unavailable.last_day], [null, 'no_price_shard'])

  const before = resolved(await at('pre-dataset'))
  assert.deepEqual([before.dataset, before.priceSpans, before.tickers], [null, null, served.tickers])
})

test('prices on file: served days on one axis, the years used outlined, null days with their words; nothing to place is null', () => {
  const span = (ticker: string, firstDay: string | null, lastDay: string | null, unavailable: Record<string, string> = {}) => ({ ticker, firstDay, lastDay, unavailable })
  const spans = [span('AAPL', '2016-11-11', '2026-11-11'), span('MSFT', '2021-11-11', null, { last_day: 'no_price_shard' }), span('NVDA', '2018-01-02', '2026-11-11')]
  const view = pricesOnFile(spans, ['MSFT', 'AAPL'], '2026-11-11', 5)!
  assert.deepEqual(view.rows.map((r) => r.ticker), ['MSFT', 'AAPL'])
  assert.deepEqual([view.start, view.end], ['2016-11-11', '2026-11-11'])
  assert.deepEqual(view.rows[1].first, { day: '2016-11-11', at: 0 })
  assert.deepEqual(view.rows[1].last, { day: '2026-11-11', at: 1 })
  const missing = view.rows[0].last as Extract<SpanEnd, { day: null }>
  assert.deepEqual([missing.day, missing.word, missing.detail], [null, reasonWord('no_price_shard'), reasonText('no_price_shard')])
  assert.ok(Math.abs((view.used?.from ?? 0) - 0.5) < 0.01)
  assert.equal(view.used?.years, 5)
  assert.equal(view.years[0].year, 2017)
  // No cutoff: the axis ends on the latest served last day.
  assert.equal(pricesOnFile(spans, ['AAPL'], null, null)?.end, '2026-11-11')
  assert.equal(pricesOnFile(spans, ['AAPL'], null, null)?.used, null)
  assert.equal(pricesOnFile(null, ['AAPL'], '2026-11-11', 5), null)
  assert.equal(pricesOnFile(spans, ['TSLA'], '2026-11-11', 5), null)
  // ENG-888: no served first day among the chosen stocks: their rows, in words with the served reasons, on no axis.
  const words = pricesOnFile([span('AAPL', null, '2026-11-11', { first_day: 'first_day_not_recorded' })], ['AAPL'], '2026-11-11', 5)!
  assert.deepEqual([words.start, words.end, words.used, words.years], [null, null, null, []])
  assert.deepEqual(words.rows[0].first, { day: null, word: reasonWord('first_day_not_recorded'), detail: reasonText('first_day_not_recorded') })
  assert.equal(words.rows[0].last.day, '2026-11-11')
})

test('prices on file state: no stock asks for stocks; the wait loads, a failure retries; Being built only with no spans served (ENG-879, ENG-888)', () => {
  const spans = [{ ticker: 'AAPL', firstDay: '2016-11-11', lastDay: '2026-11-11', unavailable: {} }]
  const answered = { phase: 'answered', spans } as const
  // No stock chosen: an empty state, whether or not the platform serves spans.
  assert.deepEqual(pricesOnFileState({ phase: 'answered', spans: null }, null, [], '2026-11-11', 5), { state: 'no-stocks' })
  assert.deepEqual(pricesOnFileState(answered, spans, [], '2026-11-11', 5), { state: 'no-stocks' })
  // The stocks' spans still asked, or the ask failed: loading, then an error with Try again; never Being built.
  assert.deepEqual(pricesOnFileState({ phase: 'waiting' }, null, ['AAPL'], '2026-11-11', 5), { state: 'loading' })
  assert.deepEqual(pricesOnFileState({ phase: 'failed' }, null, ['AAPL'], '2026-11-11', 5), { state: 'failed' })
  // An answer with no span for any chosen stock (not in the research data): an empty state, neither an error nor Being built.
  assert.deepEqual(pricesOnFileState(answered, spans, ['TSLA'], '2026-11-11', 5), { state: 'none-on-file' })
  // Answered by a platform that serves no spans (before #207): Being built.
  assert.deepEqual(pricesOnFileState({ phase: 'answered', spans: null }, null, ['AAPL'], '2026-11-11', 5), { state: 'not-served' })
  const drawn = pricesOnFileState(answered, spans, ['AAPL'], '2026-11-11', 5)
  assert.equal(drawn.state, 'drawn')
  assert.deepEqual(drawn.state === 'drawn' ? drawn.view : null, pricesOnFile(spans, ['AAPL'], '2026-11-11', 5))
  // An answer on screen for stocks still chosen is drawn while the next list is asked.
  assert.equal(pricesOnFileState({ phase: 'waiting' }, spans, ['AAPL', 'MSFT'], '2026-11-11', 5).state, 'drawn')
  // Chosen stocks whose first days are all null: their rows with the served reasons.
  const nullFirst = [{ ticker: 'AAPL', firstDay: null, lastDay: '2026-11-11', unavailable: { first_day: 'first_day_not_recorded' } }]
  assert.equal(pricesOnFileState({ phase: 'answered', spans: nullFirst }, nullFirst, ['AAPL'], '2026-11-11', 5).state, 'drawn')
})

test('the resolve body: tickers for a chosen list, a ref for sector and country, nothing else', () => {
  assert.deepEqual(parseUniverseResolveBody({ rule: { kind: 'list' }, tickers: ['AAPL', 'MSFT'] }), { rule: { kind: 'list', ref: null, cap: null }, tickers: ['AAPL', 'MSFT'], draft: null })
  assert.deepEqual(parseUniverseResolveBody({ rule: { kind: 'country', ref: 'PT' } }), { rule: { kind: 'country', ref: 'PT', cap: null }, tickers: null, draft: null })
  for (const body of [
    { rule: { kind: 'list' } },
    { rule: { kind: 'one' }, tickers: ['AAPL', 'MSFT'] },
    { rule: { kind: 'list' }, tickers: ['AAPL', 'AAPL'] },
    { rule: { kind: 'list' }, tickers: ['aapl'] },
    { rule: { kind: 'list' }, tickers: Array.from({ length: 101 }, (_, i) => `T${i}`) },
    { rule: { kind: 'list', cap: { by: 'market_cap', n: 10 } }, tickers: ['AAPL'] },
    { rule: { kind: 'sector' } },
    { rule: { kind: 'watchlist', ref: 'mine' } },
    { rule: { kind: 'watchlist' }, tickers: ['AAPL'] },
  ]) invalid(() => parseUniverseResolveBody(body))
})

/* ---------- the BFF ---------- */

const call = (source: FixtureSource, request: Partial<BffRequest> & Pick<BffRequest, 'method' | 'parts'>) =>
  handleModelLabRequest(source, { body: undefined, idempotencyKey: null, ...request })

test('the BFF serves the three routes through the source', async () => {
  const caps = await call(new FixtureSource(DEFAULT_FIXTURE_STATE), { method: 'GET', parts: ['capabilities'] })
  assert.equal(caps.status, 200)
  assert.equal((caps.body as { version: number }).version, 1)
  const runs = await call(heavy(), { method: 'GET', parts: ['runs'], query: new URLSearchParams('job=rise&limit=10') })
  assert.equal(runs.status, 200)
  assert.equal((runs.body as RunIndexPage).items.length, 10)
  assert.equal((runs.body as RunIndexPage).counts.total, 96)
  const bad = await call(heavy(), { method: 'GET', parts: ['runs'], query: new URLSearchParams('job=rise&cursor=bm90LWpzb24') })
  assert.equal(bad.status, 422)
  const one = await call(wired(), { method: 'POST', parts: ['universes', 'resolve'], body: { rule: { kind: 'one' }, tickers: ['NVDA'] } })
  assert.deepEqual([one.status, (one.body as { tickers: string[] }).tickers], [200, ['NVDA']])
  const refused = await call(wired(), { method: 'POST', parts: ['universes', 'resolve'], body: { rule: { kind: 'sector', ref: 'Shipping' } } })
  assert.equal(refused.status, 422)
  const absent = await call(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'absent' }), { method: 'GET', parts: ['capabilities'] })
  assert.equal(absent.status, 404)
})

/* ---------- ENG-707: a rule list resolved for one test's period ---------- */

const testDraft = (patch: Partial<Draft> = {}): Draft => ({
  sentence: { ...DEFAULT_SENTENCE },
  assets: [],
  rigor: 'standard',
  values: defaultValues(),
  families: ['Momentum'],
  diagnostics: { scout: true, decay: true, robust: true, lookahead: true },
  reuseTestId: null,
  thesisId: null,
  registerCandidate: false,
  ...patch,
})
const CAP_TEXT = "Today's sector, country and fund type. Each stock has a year of prices in this test's period. The largest are chosen by today's market value, not their value when the test starts."

test('ENG-707: the resolve body may carry the draft, checked as the quote checks it', () => {
  const rule = { kind: 'sector', ref: 'Technology', cap: null } as const
  assert.equal(parseUniverseResolveBody({ rule }).draft, null)
  const read = parseUniverseResolveBody({ rule, draft: testDraft({ holdout: { months: 12 } }) }, parseDraft)
  assert.deepEqual([read.draft?.assets, read.draft?.holdout], [[], { months: 12 }])
  // A chosen list takes it too; the platform does not filter that list.
  assert.deepEqual(parseUniverseResolveBody({ rule: { kind: 'list' }, tickers: ['AAPL'], draft: testDraft() }, parseDraft).tickers, ['AAPL'])
  invalid(() => parseUniverseResolveBody({ rule, draft: {} }, parseDraft))
  invalid(() => parseUniverseResolveBody({ rule, draft: { ...testDraft(), rigor: 'wild' } }, parseDraft))
  invalid(() => parseUniverseResolveBody({ rule, draft: null }, parseDraft))
  invalid(() => parseUniverseResolveBody({ rule, draft: testDraft(), extra: 1 }, parseDraft))
  // Without a reader a draft is refused, never passed on unchecked.
  invalid(() => parseUniverseResolveBody({ rule, draft: testDraft() }))
})

test('every reason a stock is left out has its words, and a new one never shows its code', () => {
  // The `Dropped` schema of finance-backend `docs/openapi.json`, copied as it is.
  const contract = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/universe-dropped.json'), 'utf8'))
  const reasons: string[] = contract.properties.reason.enum
  assert.deepEqual(Object.keys(DROPPED_REASON).sort(), [...reasons].sort())
  const words = reasons.map(droppedReasonText)
  assert.equal(new Set(words).size, words.length, 'two reasons never read the same')
  for (const text of words) assert.match(text, /^[A-Z][^_.]{8,45}$/)
  for (const unknown of ['a_new_reason', 'constructor', '']) assert.equal(droppedReasonText(unknown), 'Another reason')
})

test('ENG-707: the answer reads the basis of a cut, and only the word this site knows', () => {
  const OLD_TEXT = "Today's members only. Stocks that left or were delisted are missing."
  const rule = { kind: 'sector', ref: 'Technology', cap: null } as const
  const body = (resolvedPatch: Json = {}, patch: Json = {}): Json => ({
    rule, resolved: { tickers: ['AAPL', 'MSFT'], count: 2, as_of: '2026-12-05', dataset_sha256: 'a', universe_sha256: 'b', membership: 'current', ...resolvedPatch },
    dropped: [{ ticker: 'NEWBIG', reason: 'thin_history' }, { ticker: 'SMALL', reason: 'over_cap' }], size: null,
    availability: { state: 'available', reason: null }, limit: { id: 'current_members', text: OLD_TEXT }, ...patch,
  })
  // A list made for a test and cut to the largest, as the platform serves it: its own words,
  // which name the basis; the stocks that left have their words.
  const cut = resolved(parseUniverseResolution(body({ cap_basis: 'today' }, { limit: { id: TEST_PERIOD_LIMIT.id, text: CAP_TEXT } }), rule))
  assert.equal(cut.capBasis, 'today')
  assert.equal(limitLine(cut), CAP_TEXT)
  assert.equal(kindLimitLine(OLD_TEXT, cut), null, 'the kind\'s limit is not said above it as well')
  assert.deepEqual(cut.dropped.map((d) => droppedReasonText(d.reason)), ['Too little price history', 'Outside the largest by market value'])
  // Without a draft (or an older platform) the limit is `current_members`: the line is today's
  // constant and the kind's limit stays above it. Only the word `today` is read as a basis.
  for (const absent of [{}, { cap_basis: null }, { cap_basis: 'at_start' }, { cap_basis: 7 }]) {
    const plain = resolved(parseUniverseResolution(body(absent), rule))
    assert.equal(plain.capBasis, null)
    assert.equal(limitLine(plain), MEMBERS_TODAY)
    assert.equal(kindLimitLine(OLD_TEXT, plain), OLD_TEXT)
  }
  // Before any answer, and for an answer that is not a list, the kind's limit is shown.
  assert.equal(kindLimitLine(OLD_TEXT, null), OLD_TEXT)
  assert.equal(kindLimitLine(null, null), null)
  // A list made for a test and not cut (finance-backend `test_period_members`): its own words.
  const made = resolved(parseUniverseResolution(body({}, { limit: TEST_PERIOD_LIMIT }), rule))
  assert.deepEqual([made.capBasis, servesOwnLimit(made), limitLine(made), kindLimitLine(OLD_TEXT, made)], [null, true, TEST_PERIOD_LIMIT.text, null])
  assert.doesNotMatch(TEST_PERIOD_LIMIT.text, /missing|delisted/)
  assert.equal(servesOwnLimit(resolved(parseUniverseResolution(body(), rule))), false)
  // A watchlist cut to the largest for a test: a basis, and no limit line (the list is the reader's).
  const own = resolved(parseUniverseResolution(body({ membership: 'chosen', cap_basis: 'today' }, { limit: null }), { kind: 'watchlist', ref: null, cap: null }))
  assert.deepEqual([own.capBasis, limitLine(own)], ['today', null])
  // Every stock left out: an empty list is still an answer, with its reasons.
  const none = resolved(parseUniverseResolution(body({ tickers: [], count: 0 }), rule))
  assert.deepEqual([none.count, none.dropped.length, limitLine(none)], [0, 2, MEMBERS_TODAY])
})

test('ENG-707: the window key moves with what places the test period, and with nothing else', () => {
  const base = testDraft()
  const key = universeWindowKey(base)
  const moved: Partial<Draft>[] = [
    { values: { ...base.values, history: [8] } },
    { values: { ...base.values, train: [252] } },
    { values: { ...base.values, test: [21] } },
    { values: { ...base.values, bench: ['small-caps'] } },
    { holdout: { months: 12 } },
    // ENG-833: the benchmark ticker's symbol places the start as the named benchmarks do.
    { values: { ...base.values, bench: ['ticker'] }, benchmarkSymbol: 'FXA3' },
  ]
  for (const patch of moved) assert.notEqual(universeWindowKey(testDraft(patch)), key, JSON.stringify(patch))
  assert.notEqual(universeWindowKey(testDraft({ holdout: { months: 12 } })), universeWindowKey(testDraft({ holdout: { months: 18 } })))
  const ticker = { values: { ...base.values, bench: ['ticker'] } }
  assert.notEqual(universeWindowKey(testDraft({ ...ticker, benchmarkSymbol: 'FXA3' })), universeWindowKey(testDraft({ ...ticker, benchmarkSymbol: 'FXA4' })))
  const same: Partial<Draft>[] = [
    { assets: ['AAPL'] },
    { rigor: 'thorough' },
    { families: ['Value'] },
    { values: { ...base.values, conf: [70] } },
    { values: { ...base.values, model: ['logit'] } },
  ]
  for (const patch of same) assert.equal(universeWindowKey(testDraft(patch)), key, JSON.stringify(patch))
})

test('ENG-707: a request refused as invalid is asked again without the draft; another failure is not', async () => {
  const rule = { kind: 'sector', ref: 'Technology', cap: null } as const
  const answer = await wired().resolveUniverse(rule)
  const asked: boolean[] = []
  const post = (fail: ModelLabError | null) => async (body: { draft?: Draft }) => {
    asked.push(body.draft !== undefined)
    if (fail && body.draft) throw fail
    return answer
  }
  assert.equal(await resolveForDraft(post(null), rule, testDraft()), answer)
  assert.deepEqual(asked.splice(0), [true])
  // A platform that takes no draft, or a draft it does not take yet: today's list, as before.
  assert.equal(await resolveForDraft(post(new ModelLabError('invalid')), rule, testDraft()), answer)
  assert.deepEqual(asked.splice(0), [true, false])
  for (const code of ['upstream', 'unauthenticated', 'rate-limited'] as const) {
    await assert.rejects(resolveForDraft(post(new ModelLabError(code)), rule, testDraft()), (e: unknown) => e instanceof ModelLabError && e.code === code)
    assert.deepEqual(asked.splice(0), [true], code)
  }
  // Refused without the draft as well: the failure is the reader's to see.
  const always = async () => { throw new ModelLabError('invalid') }
  await assert.rejects(resolveForDraft(always, rule, testDraft()), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
})

test('ENG-707: the fixture answers a draft as the platform does, and without one as before', async () => {
  const us = { kind: 'country', ref: 'US', cap: null } as const
  const tech = { kind: 'sector', ref: 'Technology', cap: null } as const
  const before = resolved(await wired().resolveUniverse(us))
  assert.deepEqual([before.count, before.capBasis, limitLine(before)], [100, null, MEMBERS_TODAY])
  // The same list, now saying what the cut was made by.
  const cut = resolved(await wired().resolveUniverse(us, null, testDraft()))
  assert.deepEqual(cut.tickers, before.tickers)
  assert.deepEqual([cut.capBasis, limitLine(cut)], ['today', CAP_TEXT])
  // No cut, no basis: the same list, under the limit of a list made for a test.
  const whole = resolved(await wired().resolveUniverse(tech, null, testDraft()))
  const plain = resolved(await wired().resolveUniverse(tech))
  assert.deepEqual({ ...whole, limit: plain.limit }, plain)
  assert.deepEqual([whole.capBasis, limitLine(whole), limitLine(plain)], [null, TEST_PERIOD_LIMIT.text, MEMBERS_TODAY])
  // `thin-history`: stocks short of a year leave the list, never a place among the largest.
  const thin = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, universes: 'thin-history' }, undefined, () => NOW)
  assert.deepEqual(resolved(await thin.resolveUniverse(tech)), resolved(await wired().resolveUniverse(tech)))
  const left = resolved(await thin.resolveUniverse(us, null, testDraft({ holdout: { months: 12 } })))
  const out = left.dropped.filter((d) => d.reason === 'thin_history').map((d) => d.ticker)
  assert.ok(out.length > 0 && out.every((t) => !left.tickers.includes(t)))
  assert.deepEqual([left.count, left.capBasis], [100, 'today'])
  assert.ok(before.tickers.some((t) => out.includes(t)), 'a stock among today\'s largest left, and the next took its place')
  // Through the BFF, as the composer asks.
  const ask = (body: unknown): BffRequest => ({ method: 'POST', parts: ['universes', 'resolve'], body, idempotencyKey: null })
  const viaBff = await handleModelLabRequest(thin, ask({ rule: us, draft: testDraft({ holdout: { months: 12 } }) }))
  assert.deepEqual([viaBff.status, viaBff.body], [200, left])
  // A draft this site could not send is refused before the platform is asked: the composer then asks without it.
  const refused = await handleModelLabRequest(thin, ask({ rule: us, draft: { ...testDraft(), rigor: 'wild' } }))
  assert.deepEqual([refused.status, (refused.body as { error: string }).error], [422, 'invalid'])
})
