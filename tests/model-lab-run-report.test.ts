import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { parseCapabilities } from '../lib/model-lab/capabilities'
import type { TestResults, TimeToOutcome, Variant, VariantDetail, WinsLosses } from '../lib/model-lab/contract'
import { fixtureCapabilities } from '../lib/model-lab/fixtures/capabilities'
import { LOCKED_STRUCTURE } from '../lib/model-lab/frame'
import type { Plan } from '../lib/model-lab/contract'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { labHref } from '../lib/model-lab/ia'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { parseVariantDetail, reasonText } from '../lib/model-lab/results'
import { outcomeShare, timeToOutcomeView, winsLossesView } from '../lib/model-lab/outcomes'
import { readBenchmarks, readNamedEpisodes, readRegimes, readSeedVariance, readTimeToOutcome, readWinsLosses, withRunContext } from '../lib/model-lab/run-context'
import { evidenceDocumentTitle, jobBlocks, jobMeasure, runDayTitle, KNOWN_REPORT_ORDER, leadVariant, probeBlock, readReportTab, reportBlocks, reportHref, reportLayout, reportTabs, resolveBlock, type BlockData } from '../lib/model-lab/run-report'

/*
 * The run report (FO-4): the six run context blocks on variant detail, read strictly but
 * tolerant of absence; each block's four states; the addressable tabs; the lead variant of a
 * set (never the best); each job's headline measure.
 */

const SINGLE = fixtureId('test:one-2')
/** The invented run of the job "Gain before loss". */
const BARRIER = fixtureId('test:board-barrier-1')
const make = (patch: Partial<typeof DEFAULT_FIXTURE_STATE> = {}) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, ...patch })

async function single(patch: Partial<typeof DEFAULT_FIXTURE_STATE> = {}, id = SINGLE) {
  const source = make(patch)
  const results = await source.getTestResults(id)
  const variant = results.variants[0]
  const detail = parseVariantDetail(await source.getVariantDetail(results.id, variant.id))
  return { results, variant, detail }
}

/* ---------- run context parsers ---------- */

const EPISODES = {
  version: 'named_episodes.v1', contentSha256: 'a'.repeat(64), definition: 'From a closing high to the low after it.', firstDate: '2025-12-04', lastDate: '2026-12-04', covered: 0,
  episodes: [{ id: 'covid_crash', name: 'COVID-19 crash', start: '2020-02-19', end: '2020-03-23', description: 'x', coverage: 'not_covered', firstDate: null, lastDate: null, sessions: null, strategyReturn: null, benchmarkReturn: null, excessPoints: null, averageGrossExposure: null }],
}

test('run context: absent stays absent, null stays null, a bad shape is null with detail_part_unreadable', () => {
  const absent = withRunContext({ id: 'x', unavailable: {} })
  assert.equal('regimes' in absent, false)
  assert.equal('namedEpisodes' in absent, false)

  const nulls = withRunContext({ regimes: null, seedVariance: null, unavailable: { regimes: 'not_exported', seedVariance: 'seed_variance_off' } })
  assert.equal(nulls.regimes, null)
  assert.deepEqual(nulls.unavailable, { regimes: 'not_exported', seedVariance: 'seed_variance_off' })

  const good = withRunContext({ namedEpisodes: EPISODES, unavailable: {} })
  assert.equal((good.namedEpisodes as { covered: number }).covered, 0)
  assert.equal(readNamedEpisodes(EPISODES).episodes[0].coverage, 'not_covered')

  const bad = withRunContext({ namedEpisodes: { ...EPISODES, covered: 'none' }, benchmarks: { version: 2 }, unavailable: {} })
  assert.equal(bad.namedEpisodes, null)
  assert.equal(bad.benchmarks, null)
  assert.deepEqual(bad.unavailable, { namedEpisodes: 'detail_part_unreadable', benchmarks: 'detail_part_unreadable' })
})

test('run context: each reader refuses a shape it does not know', () => {
  assert.throws(() => readRegimes({ version: 1 }))
  assert.throws(() => readSeedVariance({ n: 'four' }))
  assert.throws(() => readBenchmarks({ version: 1, declared: 'SPY', basis: 'price', countedAsTrials: true, series: [] }))
  assert.throws(() => readNamedEpisodes({ ...EPISODES, episodes: [{ ...EPISODES.episodes[0], coverage: 'some' }] }))
})

test('fixture context passes through the parser: v1 serves episodes only, audit serves all a rise run has', async () => {
  const v1 = (await single({ detail: 'v1' })).detail
  assert.ok(v1.namedEpisodes)
  assert.equal(v1.namedEpisodes!.episodes.length, 5)
  assert.equal(v1.namedEpisodes!.covered, 0)
  assert.equal(v1.regimes, null)
  assert.equal(v1.unavailable.regimes, 'not_exported')
  assert.equal(v1.seedVariance, null)
  assert.equal(v1.unavailable.seedVariance, 'seed_variance_off')
  assert.equal(v1.benchmarks, null)

  const audit = (await single({ detail: 'audit' })).detail
  assert.ok(audit.regimes)
  assert.ok(audit.regimes!.regimes.some((r) => r.regime === 'high'))
  assert.ok(audit.seedVariance)
  assert.equal(audit.seedVariance!.completed, 3)
  assert.equal(audit.seedVariance!.seeds.filter((s) => s.status === 'skipped').length, 1)
  if (audit.benchmarks) {
    assert.equal(audit.benchmarks.series.filter((s) => s.declared).length, 1)
    assert.equal(audit.benchmarks.countedAsTrials, false)
  } else assert.ok(['benchmark_is_hypothesis', 'benchmark_is_cash'].includes(audit.unavailable.benchmarks))
})

/* ---------- what came first, and after how long (ENG-1061) ---------- */

const WINS: WinsLosses = { version: 1, rows: 1_250, rowsWithOutcome: 1_240, rowsWithoutOutcome: 10, gainFirst: { rows: 620, share: 0.5 }, lossFirst: { rows: 310, share: 0.25 }, neither: { rows: 310, share: 0.25 } }
const TIME: TimeToOutcome = {
  version: 1, horizonSessions: 20, calendars: ['XNAS'], gainFirst: { rows: 620, medianSessions: 6 }, lossFirst: { rows: 310, medianSessions: 4.5 }, neither: { rows: 310, medianSessions: 20 },
  bins: [{ fromSessions: 1, toSessions: 10, gainFirst: 500, lossFirst: 300, neither: 0 }, { fromSessions: 11, toSessions: 20, gainFirst: 120, lossFirst: 10, neither: 310 }],
}

test('what came first: served blocks are read, absent stays absent, null keeps its reason, a block that does not fit is unreadable', () => {
  assert.deepEqual(readWinsLosses({ ...WINS, somethingNew: 1 }), WINS)
  assert.deepEqual(readTimeToOutcome(TIME), TIME)
  // A stock without a price on some day answers after the days given: the last part is then open.
  const late = { ...TIME, neither: { rows: 312, medianSessions: 20 }, bins: [...TIME.bins, { fromSessions: 21, toSessions: null, gainFirst: 0, lossFirst: 0, neither: 2 }] }
  assert.deepEqual(readTimeToOutcome(late), late)
  const old = withRunContext({ id: 'x', unavailable: {} })
  assert.ok(!('winsLosses' in old) && !('timeToOutcome' in old))
  const none = withRunContext({ winsLosses: null, timeToOutcome: null, unavailable: { winsLosses: 'labels_not_matured', timeToOutcome: 'labels_not_matured' } })
  assert.deepEqual(none, { winsLosses: null, timeToOutcome: null, unavailable: { winsLosses: 'labels_not_matured', timeToOutcome: 'labels_not_matured' } })

  const unread = (key: 'winsLosses' | 'timeToOutcome', value: unknown) => {
    const read = withRunContext({ [key]: value, unavailable: {} as Record<string, string> } as Record<string, unknown>)
    assert.equal(read[key], null, JSON.stringify(value))
    assert.deepEqual(read.unavailable, { [key]: 'detail_part_unreadable' })
  }
  unread('winsLosses', { ...WINS, version: 2 })
  // Counts that do not add up are never drawn as if they did.
  unread('winsLosses', { ...WINS, gainFirst: { rows: 621, share: 0.5 } })
  unread('winsLosses', { ...WINS, rowsWithoutOutcome: 11 })
  unread('winsLosses', { ...WINS, gainFirst: { rows: 620, share: 50 } })
  unread('winsLosses', { ...WINS, neither: undefined })
  unread('winsLosses', { version: 1, rows: 10, rowsWithOutcome: 0, rowsWithoutOutcome: 10, gainFirst: { rows: 0, share: 0 }, lossFirst: { rows: 0, share: 0 }, neither: { rows: 0, share: 0 } })
  unread('timeToOutcome', { ...TIME, version: 2 })
  unread('timeToOutcome', { ...TIME, bins: [] })
  unread('timeToOutcome', { ...TIME, bins: [{ ...TIME.bins[0], fromSessions: 2 }, TIME.bins[1]] })
  unread('timeToOutcome', { ...TIME, bins: [TIME.bins[0], { ...TIME.bins[1], fromSessions: 12 }] })
  unread('timeToOutcome', { ...TIME, bins: [{ ...TIME.bins[0], toSessions: null }, TIME.bins[1]] })
  unread('timeToOutcome', { ...TIME, bins: [{ ...TIME.bins[0], gainFirst: 499 }, TIME.bins[1]] })
  unread('timeToOutcome', { ...TIME, gainFirst: { rows: 620, medianSessions: null } })
})

test('wins and losses says how often the gain came first, what the gain and the loss were, and how many are not counted', () => {
  const view = winsLossesView(WINS, { gain: 5, loss: 3, horizon: 20 })
  assert.equal(view.headline, 'The gain came first 50.0% of the time')
  assert.deepEqual(view.parts.map((p) => [p.name, p.share, p.rows, p.width]), [['Gain first', '50.0%', '620 times', 50], ['Neither', '25.0%', '310 times', 25], ['Loss first', '25.0%', '310 times', 25]])
  assert.equal(view.rule, 'Gains 5% before it loses 3%, within 20 trading days, at closing prices.')
  assert.equal(view.waiting, '10 more are not counted: their days are not over yet, or a price is missing.')
  // All are counted: no line. A setting the run does not carry: no made-up rule.
  assert.equal(winsLossesView({ ...WINS, rowsWithoutOutcome: 0 }, { gain: 5, loss: 3 }).waiting, null)
  assert.equal(winsLossesView(WINS, { gain: 5, loss: 3 }).rule, null)
  assert.equal(winsLossesView(WINS, null).rule, null)
  assert.equal(winsLossesView({ ...WINS, rowsWithoutOutcome: 1 }, null).waiting, '1 more is not counted: its days are not over yet, or a price is missing.')
  // A share that rounds to nothing is not nothing.
  assert.deepEqual([0, 0.0004, 0.0005, 0.12345, 1].map(outcomeShare), ['0.0%', '<0.1%', '0.1%', '12.3%', '100.0%'])
})

test('time to outcome says when half had come, one row for each part of the days, and what became of the rest', () => {
  const view = timeToOutcomeView(TIME)
  assert.equal(view.headline, 'Half of the gains came within 6 trading days, half of the losses within 4.5')
  assert.deepEqual(view.rows, [{ key: '1', name: '1–10', gain: 500, loss: 300 }, { key: '11', name: '11–20', gain: 120, loss: 10 }])
  assert.equal(view.rest, 'Not drawn: 310 times it reached neither within 20 trading days.')
  // One day a row reads as the day; a late answer gets its own row only when it is a gain or a loss.
  const daily = { ...TIME, bins: [{ fromSessions: 1, toSessions: 1, gainFirst: 620, lossFirst: 309, neither: 0 }, { fromSessions: 2, toSessions: null, gainFirst: 0, lossFirst: 1, neither: 310 }] }
  assert.deepEqual(timeToOutcomeView(daily).rows.map((r) => r.name), ['1', '2+'])
  assert.deepEqual(timeToOutcomeView({ ...daily, bins: [daily.bins[0], { ...daily.bins[1], lossFirst: 0 }] }).rows.map((r) => r.name), ['1'])
  const never = { rows: 0, medianSessions: null }
  assert.equal(timeToOutcomeView({ ...TIME, lossFirst: never }).headline, 'Half of the gains came within 6 trading days, and no loss came first')
  assert.equal(timeToOutcomeView({ ...TIME, gainFirst: never, lossFirst: { rows: 1, medianSessions: 1 } }).headline, 'Half of the losses came within 1 trading day, and no gain came first')
  const neither = timeToOutcomeView({ ...TIME, gainFirst: never, lossFirst: never })
  assert.deepEqual(neither, { headline: 'No price reached the gain or the loss within 20 trading days', rows: [], rest: null })
})

test('a run without its daily series, or whose detail did not load, says so on its return', async () => {
  for (const id of [SINGLE, BARRIER]) {
    const { results, variant, detail } = await single({ detail: 'no-series' }, id)
    const equity = (d: VariantDetail | null, v: Variant, missing: string | null = null) => {
      const b = resolveBlock({ id: 'outcome.equity', title: 'Return over time', place: 'overview', capability: null, known: true }, data(d, results, v, missing), 'pro')
      return [b.state, b.reason]
    }
    assert.deepEqual(equity(detail, variant), ['not_evaluated', 'The daily series was not kept for this run.'])
    assert.deepEqual(equity(null, { ...variant, unavailable: {} }, 'detail_unread'), ['not_evaluated', reasonText('detail_unread')])
    assert.notEqual(reasonText('detail_unread'), 'No reason given.')
  }
})

test('a Gain before loss run opens on its headline with the two blocks under it, on this backend and on the one before', async () => {
  const { results, variant, detail } = await single({ detail: 'v2' }, BARRIER)
  assert.equal(results.job, 'barrier')
  assert.ok(detail.winsLosses && detail.timeToOutcome)
  assert.equal(detail.winsLosses.gainFirst.rows, detail.timeToOutcome.gainFirst.rows)
  const caps = parseCapabilities(fixtureCapabilities('v1', 'pro'))!
  const state = (d: VariantDetail | null, c = caps as typeof caps | null, missing: string | null = null) => {
    const all = reportBlocks(c, data(d, results, variant, missing), 'pro')
    return ['outcome.wins_losses', 'outcome.time_to_outcome'].map((id) => { const b = all.overview.find((x) => x.id === id); return b ? [b.state, b.reason, b.tag?.tag ?? null] : null })
  }
  assert.deepEqual(state(detail), [['ok', null, null], ['ok', null, null]])
  // Every reason the backend gives has words of its own.
  for (const code of ['outcomes_not_exported', 'exchange_sessions_unavailable', 'labels_not_matured', 'oof_predictions_not_exported', 'several_model_roles', 'export_invalid', 'daily_series_not_exported', 'predictions_busy', 'bundle_read_deadline']) {
    const off = { ...detail, winsLosses: null, timeToOutcome: null, unavailable: { ...detail.unavailable, winsLosses: code, timeToOutcome: code } }
    assert.notEqual(reasonText(code), 'No reason given.', code)
    assert.deepEqual(state(off), [['not_evaluated', reasonText(code), null], ['not_evaluated', reasonText(code), null]])
  }
  // The shares do not wait for the time: a calendar that cannot be read takes only the second block.
  const untimed = { ...detail, timeToOutcome: null, unavailable: { ...detail.unavailable, timeToOutcome: 'exchange_sessions_unavailable' } }
  assert.deepEqual(state(untimed), [['ok', null, null], ['not_evaluated', reasonText('exchange_sessions_unavailable'), null]])
  const other = { ...detail, winsLosses: null, timeToOutcome: null, unavailable: { ...detail.unavailable, winsLosses: 'not_this_job', timeToOutcome: 'not_this_job' } }
  assert.deepEqual(state(other), [['not_applicable', reasonText('not_this_job'), null], ['not_applicable', reasonText('not_this_job'), null]])
  assert.notEqual(reasonText('not_this_job'), 'No reason given.')
  // The backend before ENG-1061 names both blocks "not yet" and sends neither field.
  const before = Object.fromEntries(Object.entries(detail).filter(([key]) => key !== 'winsLosses' && key !== 'timeToOutcome')) as unknown as VariantDetail
  const notYet = { ...caps, resultBlocks: caps.resultBlocks.map((b) => (b.id === 'outcome.wins_losses' || b.id === 'outcome.time_to_outcome' ? { ...b, availability: { state: 'not_yet', reason: 'Not served yet.' } } : b)) } as typeof caps
  assert.deepEqual(state(before, notYet), [['not_evaluated', 'Not served yet.', 'Not yet'], ['not_evaluated', 'Not served yet.', 'Not yet']])
  // With no list of blocks at all the page still keeps their place (`RunReport` draws them as Being built).
  assert.deepEqual(state(before, null), [null, null])
  assert.deepEqual(reportLayout(jobBlocks(null, 'barrier'), 'barrier').overview, ['outcome.headline', 'outcome.wins_losses', 'outcome.time_to_outcome'])
})

/* ---------- block states ---------- */

function data(detail: VariantDetail | null, results: TestResults, variant: Variant, missing: string | null = null): BlockData {
  return { results, variant, detail, detailMissing: missing }
}

test('blocks: ok when served, not_applicable, not evaluated with its reason, locked on a plan reason', async () => {
  const { results, variant, detail } = await single({ detail: 'v1' })
  const caps = parseCapabilities(fixtureCapabilities('v1', 'pro'))
  const blocks = jobBlocks(caps, results.job ?? null)
  const of = (id: string) => blocks.find((b) => b.id === id) ?? { id, title: id, place: 'overview' as const, known: true, capability: null }

  assert.equal(resolveBlock(of('outcome.named_episodes'), data(detail, results, variant), 'pro').state, 'ok')
  assert.equal(resolveBlock(of('outcome.headline'), data(detail, results, variant), 'pro').state, 'ok')

  const cash = { ...detail, benchmarks: null, unavailable: { ...detail.unavailable, benchmarks: 'benchmark_is_cash' } }
  const na = resolveBlock({ ...of('context.benchmarks'), capability: null }, data(cash, results, variant), 'pro')
  assert.equal(na.state, 'not_applicable')
  assert.ok(na.reason)

  const notExported = resolveBlock({ ...of('context.regimes'), capability: null }, data(detail, results, variant), 'pro')
  assert.equal(notExported.state, 'not_evaluated')
  assert.ok(notExported.reason)

  const plan = { ...detail, checkFamilies: null, unavailable: { ...detail.unavailable, checkFamilies: 'internal_plan_required' } }
  const locked = resolveBlock({ ...of('honesty.check_families'), capability: null }, data(plan, results, variant), 'free')
  assert.equal(locked.state, 'locked')
  assert.equal(locked.tag, null)

  // A failed detail leaves its blocks not evaluated (partial), never ok.
  const partial = resolveBlock({ ...of('outcome.drawdowns'), capability: null }, data(null, results, variant, 'detail_unread'), 'pro')
  assert.equal(partial.state, 'not_evaluated')
})

test('the leakage audit and when data was known are evidence under Checks, not a tab (FV-38, FV-40): served is drawn, null says why, absent is not served', async () => {
  for (const plan of ['free', 'pro', 'internal'] as const) {
    const caps = parseCapabilities(fixtureCapabilities('v1', plan))
    const { results, variant, detail } = await single({ detail: 'audit' })
    const checks = reportBlocks(caps, data(detail, results, variant), plan).checks
    const of = (id: string) => checks.find((b) => b.id === id)
    // Both evidence under Checks (the audit's page, the timing on Worst fall): not a block tab each, not an Overview block, and no tab of their own.
    assert.equal(of('honesty.leakage_audit')?.state, 'ok', plan)
    assert.equal(of('data.timing')?.state, 'ok', plan)
    const layout = reportLayout([...checks], results.job)
    assert.ok(!layout.tabs.some((t) => t.blockId === 'data.timing' || t.blockId === 'honesty.leakage_audit'))
    assert.ok(!layout.overview.includes('data.timing'))
    assert.equal(layout.checks, true)
    assert.deepEqual(reportTabs(layout).at(-1), { key: 'checks', label: 'Checks' })
    // The retired "Leakage and timing" address falls back to the Overview.
    assert.equal(readReportTab('data', false, layout), 'overview')
  }
  const caps = parseCapabilities(fixtureCapabilities('v1', 'pro'))
  // A run that did not ask for the audit: not evaluated, with the served reason in words.
  const asked = await single({ detail: 'v2' })
  const notAsked = reportBlocks(caps, data(asked.detail, asked.results, asked.variant), 'pro').checks.find((b) => b.id === 'honesty.leakage_audit')!
  assert.equal(notAsked.state, 'not_evaluated')
  assert.equal(notAsked.reason, 'Asked for on thorough runs only.')
  // An older backend that does not serve the members: not served (the page draws them as Being built).
  const older: Record<string, unknown> = { ...asked.detail }
  delete older.leakageAudit
  delete older.timing
  const absent = reportBlocks(caps, data(older as unknown as VariantDetail, asked.results, asked.variant), 'pro').checks
  for (const id of ['honesty.leakage_audit', 'data.timing']) {
    assert.equal(probeBlock(id, data(older as unknown as VariantDetail, asked.results, asked.variant)).reason, 'envelope_not_served', id)
    assert.equal(absent.find((b) => b.id === id)?.state, 'not_evaluated', id)
  }
  // Locked, each keeps its own shape without values.
  assert.ok('rows' in LOCKED_STRUCTURE['honesty.leakage_audit'] && LOCKED_STRUCTURE['honesty.leakage_audit'].rows.length === 5)
  assert.ok('columns' in LOCKED_STRUCTURE['data.timing'] && LOCKED_STRUCTURE['data.timing'].columns.length === 8)
})

test('plans as backend main serves them (ENG-352, de9d824): Free locks the Pro blocks, Pro locks only the luck block', async () => {
  const PRO = 'Shown on the Pro plan and above.'
  const INTERNAL = 'Shown on the internal research plan only.'
  const report = async (plan: Plan) => {
    const { results, variant, detail } = await single({ plan, detail: 'v2' })
    // The backend export at main, adjusted per viewer as `_block_view` does, then read by the page's parser.
    const caps = parseCapabilities(fixtureCapabilities('v1', plan))
    const all = reportBlocks(caps, data(detail, results, variant), plan)
    const blocks = [...all.lead, ...all.overview, ...all.checks, ...all.variants]
    return { results, detail, of: (id: string) => blocks.find((b) => b.id === id)!, locked: blocks.filter((b) => b.state === 'locked').map((b) => b.id).sort() }
  }

  const free = await report('free')
  for (const id of ['honesty.check_families', 'honesty.intervals']) {
    assert.equal(free.of(id).state, 'locked', id)
    assert.equal(free.of(id).capability?.plan, 'pro', id)
    assert.equal(free.of(id).reason, PRO, id)
  }
  assert.equal(free.of('honesty.chance_line').state, 'locked')
  assert.equal(free.of('honesty.chance_line').reason, INTERNAL)
  // Nothing gated is served to Free: no envelope, guards, ranges, chance line or checks.
  assert.equal(free.results.envelope, null)
  assert.equal(free.results.chanceLine, null)
  assert.ok(free.results.variants.every((v) => v.checks === null && v.intervals === null))
  assert.equal(free.detail.checkFamilies, null)

  const pro = await report('pro')
  assert.deepEqual(pro.locked, ['honesty.chance_line'])
  const luck = pro.of('honesty.chance_line')
  assert.equal(luck.capability?.plan, 'internal')
  assert.equal(luck.reason, INTERNAL)
  const shape = LOCKED_STRUCTURE[luck.id]
  assert.ok(shape && 'rows' in shape)
  assert.deepEqual(shape.rows, ['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds', 'Placebo'])
  for (const id of ['honesty.check_families', 'honesty.intervals']) assert.equal(pro.of(id).state, 'ok', id)
  // Pro is served the checks without their luck rows, counted over what is served.
  const families = pro.detail.checkFamilies!
  const luckRows = ['sharpe_above_chance', 'deflated_sharpe', 'other_seeds_agree']
  for (const f of [families.claim, families.stress]) {
    assert.ok(f.checks.every((c) => !luckRows.includes(c.id) && c.hurdleSource !== 'best_of_n_by_chance'))
    assert.equal(f.counts.checks, f.checks.length)
  }
  assert.equal(families.unavailable['claim.sharpeAboveChance'], 'internal_plan_required')
  assert.equal(pro.results.chanceLine, null)
  assert.equal(pro.results.unavailable.chanceLine, 'internal_plan_required')

  const internal = await report('internal')
  assert.deepEqual(internal.locked, [])
  assert.ok(internal.results.chanceLine)
})

test('blocks: served data wins over the catalogue; without capabilities the known order is used', async () => {
  const { results } = await single()
  const none = jobBlocks(null, 'beat')
  assert.deepEqual(none.map((b) => b.id).slice(0, 2), ['outcome.headline', 'outcome.equity'])
  assert.ok(none.every((b) => KNOWN_REPORT_ORDER.includes(b.id) || b.id.startsWith('outcome.')))
  const caps = parseCapabilities(fixtureCapabilities('v1', 'pro'))
  const beat = jobBlocks(caps, 'beat')
  assert.equal(beat[0].id, 'outcome.headline')
  assert.ok(beat.some((b) => b.id === 'outcome.named_episodes'))
  // An id the backend serves that this page does not know is appended and drawn generically.
  const extra = jobBlocks(caps, results.job ?? null, [{ id: 'outcome.new_thing', state: 'ok', reason: null } as never])
  const last = extra[extra.length - 1]
  assert.equal(last.id, 'outcome.new_thing')
  assert.equal(last.known, false)
})

test('blocks: a known id with no probe and no served block is not drawn here, never "not recorded"', async () => {
  const { results, variant, detail } = await single({ detail: 'v1' })
  const block = { id: 'prediction.error_by_size', title: 'Error by size', place: 'overview' as const, known: true, capability: null }
  const r = resolveBlock(block, data(detail, results, variant), 'pro')
  assert.equal(r.state, 'not_evaluated')
  assert.equal(r.reason, 'Not drawn here yet.')
  assert.equal(r.served, null)
  // Served by the backend, it is carried for the generic table instead.
  const served = { id: 'prediction.error_by_size', state: 'ok', reason: null } as never
  const withServed = resolveBlock(block, data({ ...detail, blocks: [served] } as VariantDetail, results, variant), 'pro')
  assert.equal(withServed.state, 'ok')
  assert.ok(withServed.served)
  // A probed block that was not recorded still says so.
  const probed = resolveBlock({ ...block, id: 'context.regimes' }, data({ ...detail, regimes: null, unavailable: {} } as VariantDetail, results, variant), 'pro')
  assert.notEqual(probed.reason, 'Not drawn here yet.')
})

test('blocks: the hold-out is not applicable where the platform does not offer it, unless the ledger gives it content', async () => {
  const { results, variant, detail } = await single({ detail: 'v1' })
  const block = { id: 'honesty.hold_out', title: 'Hold-out', place: 'checks' as const, known: true, capability: null }
  const bare = { ...results, envelope: undefined } as TestResults
  assert.equal(resolveBlock(block, data(detail, bare, variant), 'pro').state, 'ok')
  const off = resolveBlock(block, { ...data(detail, bare, variant), holdOutOffered: false }, 'pro')
  assert.equal(off.state, 'not_applicable')
  assert.ok(off.reason)
  assert.equal(resolveBlock(block, { ...data(detail, bare, variant), holdOutOffered: false, ledger: { at: 1, of: 2 } }, 'pro').state, 'ok')
  assert.equal(resolveBlock(block, { ...data(detail, bare, variant), holdOutOffered: true }, 'pro').state, 'ok')
})

const parsedCaps = () => {
  const caps = parseCapabilities(fixtureCapabilities('v1', 'pro'))
  assert.ok(caps)
  return caps
}

/* ---------- tabs, lead variant, measure ---------- */

test('tabs: addressable, Variants only for a set, anything else is the Overview', () => {
  assert.equal(readReportTab('checks', false), 'checks')
  assert.equal(readReportTab('variants', false), 'overview')
  assert.equal(readReportTab('variants', true), 'variants')
  assert.equal(readReportTab(null, true), 'overview')
  assert.equal(readReportTab('Not a tab!', true), 'overview')
  const beat = reportLayout(jobBlocks(parsedCaps(), 'beat'))
  assert.equal(readReportTab('falls', false, beat), 'falls')
  assert.equal(readReportTab('costs', true, beat), 'costs')
  // The Details tab of the first rebuild is gone: its address opens the Overview.
  assert.equal(readReportTab('details', false, beat), 'overview')
  assert.equal(readReportTab('nope', true, beat), 'overview')
  assert.equal(reportHref('abc', { tab: 'overview' }), '/lab/runs/abc')
  assert.match(reportHref('abc', { tab: 'checks', variant: 'v003' }), /^\/lab\/runs\/abc\?(tab=checks&variant=v003|variant=v003&tab=checks)$/)
})

test('tabs follow each job\'s ResultBlocks row: its Overview blocks, its tabs, then Checks, then Leakage and timing', () => {
  const caps = parsedCaps()
  // Beat a benchmark, as the board draws it: Overview · Worst fall · Trades and costs · Checks; the data
  // story the round-3 board left out (FV-38) is evidence under Checks (FV-40), with no tab of its own.
  const beat = reportLayout(jobBlocks(caps, 'beat'), 'beat')
  assert.deepEqual(beat.overview, ['outcome.headline', 'outcome.equity'])
  assert.deepEqual(reportTabs(beat).map((t) => t.label), ['Overview', 'Worst fall', 'Trades and costs', 'Checks'])
  assert.deepEqual(reportTabs(beat).map((t) => t.key), ['overview', 'falls', 'costs', 'checks'])
  // Blocks no board draws (each year, episodes, regimes, the model's parts) get no block tab; when data was known stands on Worst fall.
  for (const gone of ['outcome.periods', 'outcome.named_episodes', 'context.regimes', 'why.importance', 'data.folds', 'data.timing']) {
    assert.ok(!beat.tabs.some((t) => t.blockId === gone), gone)
  }
  // Every job the ResultBlocks board draws follows its row, whatever order the backend lists.
  const row = (job: string) => { const l = reportLayout(jobBlocks(caps, job), job); return { overview: l.overview, tabs: l.tabs.map((t) => t.blockId), labels: reportTabs(l).map((t) => t.label) } }
  assert.deepEqual(row('beat'), { overview: ['outcome.headline', 'outcome.equity'], tabs: ['outcome.drawdowns', 'tradability.costs'], labels: ['Overview', 'Worst fall', 'Trades and costs', 'Checks'] })
  assert.deepEqual(row('rise'), { overview: ['outcome.headline', 'outcome.equity'], tabs: ['outcome.drawdowns', 'tradability.costs'], labels: ['Overview', 'Worst fall', 'Trades and costs', 'Checks'] })
  // Gain before loss: the headline, Wins and losses + Time to outcome, then Return over time, then the falls and costs of the others (ENG-1061).
  assert.deepEqual(row('barrier'), { overview: ['outcome.headline', 'outcome.wins_losses', 'outcome.time_to_outcome'], tabs: ['outcome.equity', 'outcome.drawdowns', 'tradability.costs'], labels: ['Overview', 'Return over time', 'Worst fall', 'Trades and costs', 'Checks'] })
  assert.deepEqual(row('size').overview, ['prediction.predicted_vs_actual', 'prediction.error_by_size'])
  assert.deepEqual(row('size').tabs, [])
  assert.deepEqual(row('crash').overview, ['risk_event.falls_caught', 'risk_event.false_alarms'])
  assert.deepEqual(row('crash').tabs, ['risk_event.warning_time'])
  assert.deepEqual(row('rank').overview, ['ranking.top_vs_bottom', 'ranking.rank_ic'])
  assert.deepEqual(row('rank').tabs, ['ranking.turnover'])
  // A job the board does not draw falls back to its own order: the first two, then a tab each.
  const unknown = reportLayout(jobBlocks(caps, 'barrier'), 'not_on_the_board')
  assert.deepEqual(unknown.overview, ['outcome.headline', 'outcome.wins_losses'])
  assert.deepEqual(unknown.tabs.map((t) => t.blockId), ['outcome.time_to_outcome', 'outcome.equity', 'outcome.drawdowns', 'tradability.costs'])
  // A new block that a board draws gets a tab with its own words.
  const grown = reportLayout([{ id: 'outcome.headline' }, { id: 'outcome.equity' }, { id: 'ranking.turnover' }, { id: 'honesty.checks' }])
  assert.deepEqual(reportTabs(grown), [{ key: 'overview', label: 'Overview' }, { key: 'turnover', label: 'Turnover' }, { key: 'checks', label: 'Checks' }])
  // A job with no check block has no Checks tab.
  assert.equal(reportLayout([{ id: 'outcome.headline' }, { id: 'outcome.equity' }]).checks, false)
})

test('lead variant: the asked one, else the kept one, else the base one, never the best', () => {
  const v = (id: string, netReturn: number) => ({ id, netReturn }) as unknown as Variant
  const set = { variants: [v('v001', 1), v('v002', 9), v('v003', 3)], dimensions: [{ id: 'conf' }], setResults: { baseVariantId: 'v003' } } as unknown as TestResults
  assert.deepEqual(leadVariant(set, 'v001', 'v002'), { variant: set.variants[0], why: 'asked' })
  assert.equal(leadVariant(set, 'v999', null), null)
  assert.equal(leadVariant(set, null, 'v002')!.why, 'kept')
  assert.equal(leadVariant(set, null, null)!.variant.id, 'v003')
  const noBase = { ...set, setResults: null } as unknown as TestResults
  assert.equal(leadVariant(noBase, null, null)!.variant.id, 'v001')
  const one = { variants: [v('v001', 1)], dimensions: [] } as unknown as TestResults
  assert.equal(leadVariant(one, null, null)!.why, 'single')
})

test('job measure: Beat reads points ahead, Go up its hit rate, the rest return after costs', () => {
  assert.equal(jobMeasure('beat', 'SPY').key, 'excessPoints')
  assert.equal(jobMeasure('rise', 'SPY').key, 'hitRate')
  assert.equal(jobMeasure('barrier', null).key, 'netReturn')
  assert.equal(jobMeasure(null, null).key, 'netReturn')
})

test('a block with other served parts stays open when one part is missing (Codex #209)', async () => {
  const { results, variant, detail } = await single({ detail: 'v1' })
  const base = { results, variant, detail, detailMissing: null }
  // What drove it: the stocks that drove the run are served apart from the model's importance.
  const noImportance = { ...detail, prediction: detail.prediction ? { ...detail.prediction, importanceRanges: null } : null }
  assert.equal(probeBlock('why.importance', { ...base, detail: noImportance, contributions: 0 })?.present, false)
  assert.equal(probeBlock('why.importance', { ...base, detail: noImportance, contributions: 4 })?.present, true)
  // What was tested: the receipt and the settings are served apart from the envelope.
  const noEnvelope = { ...variant, envelope: undefined, values: { horizon: 21 } }
  assert.equal(probeBlock('honesty.envelope', { ...base, variant: noEnvelope })?.present, true)
  const bare = { ...variant, envelope: undefined, values: {} }
  assert.equal(probeBlock('honesty.envelope', { ...base, variant: bare, results: { ...results, receipt: null } })?.present, false)
})

test('every way into the composer from a run names that run, so its settings are the ones shown (BE-41)', () => {
  const [thesis, run] = [fixtureId('thesis:winners'), fixtureId('test:one-1')]
  assert.equal(labHref.newRun(thesis, { again: run }), `/lab/new/money?${new URLSearchParams({ thesis, again: run })}`)
  // With no run named, the page takes the thesis's newest (`composerStart`).
  assert.equal(labHref.newRun(thesis, { again: null }), `/lab/new/money?${new URLSearchParams({ thesis })}`)
  assert.equal(labHref.newRun(thesis, { edit: true }), `/lab/new/money?${new URLSearchParams({ thesis, edit: '1' })}`)
  for (const [file, calls] of [
    ['components/model-lab/run/report/RunReport.tsx', ['labHref.newRun(r.thesisId, { again: r.id })']],
    ['components/model-lab/ResultStates.tsx', ['labHref.newRun(results.thesisId, { again: results.id })']],
    ['components/model-lab/RunProgress.tsx', ['labHref.newRun(run.thesisId, { again: run.testId })']],
    ['components/model-lab/thesis/LatestRun.tsx', ['labHref.newRun(thesisId)', 'labHref.newRun(thesisId, { again: latest?.id })']],
    ['components/model-lab/thesis/RunsBlock.tsx', ['labHref.newRun(thesisId)']],
    ['app/(app)/lab/theses/[id]/page.tsx', ['labHref.newRun(id, { edit: true })', 'labHref.newRun(id, { again: latest?.id })']],
  ] as const) {
    const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8')
    assert.deepEqual([...new Set(source.match(/labHref\.newRun\([^)]*\)/g))], calls, file)
  }
})

test('a fold is plain content from its width up, in every browser: no <details>, no ::details-content', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'components/model-lab/results/Fold.tsx'), 'utf8')
  assert.doesNotMatch(src, /<details|details-content|@supports/)
  // From its width the content is an ordinary block (or leaves no box), whatever the phone state.
  assert.match(src, /wide \? 'md:contents' : 'xl:contents'\) : \(wide \? 'md:block' : 'xl:block'\)/)
  assert.match(src, /wide \? 'md:hidden' : 'xl:hidden'/)
  for (const file of ['components/model-lab/run/report/RunReport.tsx', 'app/(app)/lab/compare/page.tsx', 'components/model-lab/results/ChecksBlocks.tsx', 'components/model-lab/results/SetBlocks.tsx', 'components/model-lab/results/CompareBlocks.tsx']) {
    assert.doesNotMatch(fs.readFileSync(path.join(process.cwd(), file), 'utf8'), /<details|details-content/, file)
  }
})

test('the run day in the h1 and the document title: "Dec 4 run", or null, never "null run"', () => {
  const tests = [{ id: 'a', at: '2026-12-04T10:00:00Z' }, { id: 'b', at: 'not a date' }]
  assert.match(runDayTitle(tests, 'a') ?? '', /^Dec 4(, \d{4})? run$/)
  assert.equal(runDayTitle(tests, 'b'), null)
  assert.equal(runDayTitle(tests, 'missing'), null)
  assert.equal(evidenceDocumentTitle('leak', runDayTitle(tests, 'b') ?? 'Run'), 'Placebo and leakage · Run')
  assert.doesNotMatch(evidenceDocumentTitle('all', runDayTitle(tests, 'b') ?? 'Run'), /null/)
})
