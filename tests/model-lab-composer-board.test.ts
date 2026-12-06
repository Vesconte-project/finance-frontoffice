import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCapabilities, type Capabilities } from '../lib/model-lab/capabilities'
import { BENCH_SUB, BOARD_WORDS, CHECK_BOARD_WORDS, BOARD_CLAIM_ROWS, BOARD_STRESS_ROWS, hitRule, OFF_REASON_FALLBACK, POSITION_SETTINGS, RULE_SETTINGS, catalogueRows, offReason, reportChips, selectedFeatures, walkSchedule, TRADING_DAYS_PER_YEAR } from '../lib/model-lab/composer-board'
import { railValues, settingApplies } from '../lib/model-lab/composer-steps'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { BE40_CATALOGUE, BE40_CATALOGUE_SOURCES } from '../lib/model-lab/fixtures/feature-catalogue'
import { withoutCatalogue } from '../lib/model-lab/fixtures/feature-use'

/*
 * The round-3 composer boards' pure part (lib/model-lab/composer-board.ts), fed the
 * capabilities payload in the backend's raw snake_case shape through the real reader:
 * v1 (catalogue null, as production serves it today) and with BE-40's full catalogue
 * (`FEATURE_CATALOGUE_ENABLED` on, copied from the backend's flag-on export).
 */

const v1 = (): Capabilities => parseCapabilities(structuredClone(CAPABILITIES_V1))
/** The served payload as the backend sends it with `FEATURE_CATALOGUE_ENABLED` off. */
const catalogueOff = (): Capabilities => {
  const raw = structuredClone(CAPABILITIES_V1) as Record<string, unknown>
  withoutCatalogue(raw)
  return parseCapabilities(raw)
}
const withCatalogue = (): Capabilities => {
  const raw = structuredClone(CAPABILITIES_V1) as unknown as Record<string, Record<string, unknown>>
  raw.features = { ...raw.features, catalogue: structuredClone(BE40_CATALOGUE), catalogue_sources: structuredClone(BE40_CATALOGUE_SOURCES) }
  return parseCapabilities(raw)
}

test('catalogue off: the reader gives null and the board draws no bars (Being built)', () => {
  const c = catalogueOff()
  assert.equal(c.features.catalogue, null)
  const rows = selectedFeatures(c.features.baseColumns, c.features.families, ['Momentum'], c.features.catalogue)
  assert.ok(rows.length > c.features.baseColumns.length)
  // Without the catalogue no description is served: every "Measures" cell stays Being built.
  assert.ok(rows.every((r) => r.measures === null))
  assert.deepEqual(rows.slice(0, c.features.baseColumns.length).map((r) => r.family), c.features.baseColumns.map(() => null))
})

test('catalogue on: one row per served source, one tick per served feature, in served order', () => {
  const c = withCatalogue()
  const catalogue = c.features.catalogue
  assert.ok(catalogue)
  assert.equal(catalogue.length, BE40_CATALOGUE.length)
  const inRun = new Set([...c.features.baseColumns, ...(c.features.families.find((f) => f.id === 'Momentum')?.columns ?? [])])
  const rows = catalogueRows(catalogue, inRun)
  assert.equal(rows.reduce((n, r) => n + r.ticks.length, 0), catalogue.length)
  const sources = [...new Set(BE40_CATALOGUE.map((e) => String(e.source)))]
  assert.deepEqual(rows.map((r) => r.source), sources)
  const technical = rows.find((r) => r.source === 'technical')
  assert.ok(technical)
  assert.equal(technical.label, 'Technical')
  // Available counts follow the served availability, not a guess.
  const servedAvailable = BE40_CATALOGUE.filter((e) => e.source === 'technical' && (e.availability as { state: string }).state === 'available').length
  assert.equal(technical.available, servedAvailable)
  assert.equal(technical.available + technical.notYet, technical.ticks.length)
  // "In this run" is the composer's own choice, never the served `in_runs` (runnable today).
  const used = rows.flatMap((r) => r.ticks.filter((t) => t.used).map((t) => t.id))
  assert.ok(used.every((id) => inRun.has(id)))
})

test('catalogue on: selected rows carry the served description', () => {
  const c = withCatalogue()
  const rows = selectedFeatures(c.features.baseColumns, c.features.families, ['Momentum'], c.features.catalogue)
  const described = new Map(BE40_CATALOGUE.map((e) => [String(e.id), e.description] as const))
  for (const r of rows) assert.equal(r.measures, described.has(r.id) ? described.get(r.id) : null)
  assert.ok(rows.some((r) => r.measures !== null))
})

test('report chips: the served result blocks the board names, with one Checks chip', () => {
  const c = v1()
  const beat = c.jobs.find((j) => j.id === 'beat')
  assert.ok(beat)
  const { chips, rest } = reportChips(beat, c.resultBlocks)
  assert.ok(chips.length > 0)
  assert.ok(chips.every((chip) => chip.id === 'checks' || beat.resultBlocks.includes(chip.id)))
  if (beat.resultBlocks.includes('outcome.headline')) assert.equal(chips[0].title, 'Ahead of benchmark')
  assert.equal(chips.filter((chip) => chip.id === 'checks').length, beat.resultBlocks.some((b) => b.startsWith('honesty.')) ? 1 : 0)
  assert.ok(rest >= 0)
})

test('walk schedule: rolling windows from the served settings, newest kept, hold-out sealed', () => {
  const plan = walkSchedule({ historyYears: 5, train: 504, test: 63, embargo: 5, holdoutMonths: 12 })
  assert.ok(plan)
  assert.equal(plan.sealed, TRADING_DAYS_PER_YEAR)
  assert.equal(plan.days, 4 * TRADING_DAYS_PER_YEAR)
  assert.equal(plan.count, Math.floor((plan.days - 504 - 5 - 63) / 63) + 1)
  const last = plan.steps[plan.steps.length - 1]
  assert.ok(last.testTo <= plan.days)
  for (const s of plan.steps) assert.equal(s.testTo - s.learnTo, 5 + 63)
  // Too short a history makes no step at all; nonsense makes no plan.
  assert.equal(walkSchedule({ historyYears: 1, train: 1260, test: 63, embargo: 5, holdoutMonths: null })?.count, 0)
  assert.equal(walkSchedule({ historyYears: 3, train: 0, test: 63, embargo: 5, holdoutMonths: null }), null)
  // At most `cap` steps drawn, the newest.
  const many = walkSchedule({ historyYears: 10, train: 252, test: 21, embargo: 0, holdoutMonths: null, cap: 24 })
  assert.ok(many && many.count > 24 && many.steps.length === 24)
})

/* ---------- Composer0 "Off for this setup", Composer6's words, the rail ---------- */

const labelIn = (caps: Capabilities) => (setting: string, value: string | number | boolean) =>
  caps.sections.flatMap((s) => s.settings).find((x) => x.id === setting)?.options?.find((o) => String(o.id) === String(value))?.label ?? null

test('a setting off for the current choices names the served choice that turns it on', () => {
  const caps = v1()
  const target = caps.sections.find((s) => s.id === 'target')!
  const gain = target.settings.find((s) => s.id === 'gain')!
  // Beat a benchmark: the gain applies only to the barrier job (served applies_when).
  assert.equal(settingApplies(gain, { values: { label: ['outperform'] } }), false)
  assert.equal(offReason(gain.appliesWhen!, labelIn(caps)), 'Only with Gains before it loses')
  // An alternative of two keys, and two alternatives.
  const both = [{ label: ['barrier'], bench: ['market', 'cash'] }, { label: ['rise'] }]
  assert.equal(offReason(both, labelIn(caps)), 'Only with Gains before it loses and The market or Cash, or Price is higher after the hold')
  // A value with no served label is never shown as an id: the caller writes the plain reason.
  assert.equal(offReason([{ label: ['unknown'] }], labelIn(caps)), null)
  assert.equal(OFF_REASON_FALLBACK, 'Not used with these choices.')
})

test('the boards\' words cover every served Rules setting they group, with option words for served option ids only', () => {
  const caps = v1()
  const rules = caps.sections.find((s) => s.id === 'rules')!.settings
  for (const id of [...RULE_SETTINGS, ...POSITION_SETTINGS]) {
    const setting = rules.find((s) => s.id === id)
    assert.ok(setting, `${id} is served under Rules`)
    assert.ok(BOARD_WORDS[id], `${id} has board words`)
    for (const key of Object.keys(BOARD_WORDS[id].options ?? {})) {
      assert.ok(setting.options?.some((o) => String(o.id) === key), `${id}.${key} is a served option`)
    }
  }
})

test('the rail says each step in the boards\' words', () => {
  const rail = railValues({
    job: v1().jobs.find((j) => j.id === 'outperform') ?? null,
    kind: 'list',
    assets: ['AAPL', 'MSFT'],
    sentence: { ...DEFAULT_SENTENCE, horizons: [10, 20] },
    families: ['Momentum'],
    features: 14,
    models: ['Boosting'],
    values: { conf: [55, 60], exitgap: [50] },
    rigor: 'standard',
    holdout: 12,
    total: '2.92',
  })
  assert.equal(rail.target, '10, 20 days')
  assert.equal(rail.features, '14 features')
  assert.equal(rail.model, 'Boosting · sealed year')
  assert.equal(rail.rules, 'In 55, 60% · out 50%')
  assert.equal(rail.review, 'Standard · 2.92')
  assert.match(rail.stocks ?? '', /· 2 stocks$/)
  // Before any stock: the kind of universe alone; before a price: the level alone.
  const bare = railValues({ job: null, kind: 'list', assets: [], sentence: DEFAULT_SENTENCE, families: [], models: [], values: {}, rigor: 'quick' })
  assert.ok(bare.stocks && !bare.stocks.includes('·'))
  assert.equal(bare.review, 'Quick')
  assert.equal(bare.features, null)
})

test('Hit means reads the rule the platform compiles the job to, and nothing for a job without one', () => {
  // finance-backend model_lab_compiler: binary_forward_return above 0, measured against the benchmark for outperform.
  assert.equal(hitRule('outperform', 'SPY', null, null), 'Return minus SPY\u2019s is above 0%')
  assert.equal(hitRule('rise', null, null, null), 'Return over the hold is above 0%')
  assert.equal(hitRule('barrier', null, 8, 4), 'Gains 8% before it loses 4%')
  assert.equal(hitRule('barrier', null, null, 4), null)
  assert.equal(hitRule('fall-less', 'SPY', null, null), null)
})

test('the benchmark cards and the check matrix use board words for every row they draw', () => {
  for (const key of Object.keys(BOARD_WORDS.bench.options ?? {})) assert.ok(BENCH_SUB[key], `${key} has a card line`)
  for (const id of [...BOARD_CLAIM_ROWS, ...BOARD_STRESS_ROWS, 'placebo']) {
    assert.ok(CHECK_BOARD_WORDS[id], `${id} has board words`)
    assert.doesNotMatch(CHECK_BOARD_WORDS[id], /Deflated|hash|Criteria/)
  }
})
