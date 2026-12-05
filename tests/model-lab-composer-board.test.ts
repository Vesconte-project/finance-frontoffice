import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCapabilities, type Capabilities } from '../lib/model-lab/capabilities'
import { catalogueRows, reportChips, selectedFeatures, walkSchedule, TRADING_DAYS_PER_YEAR } from '../lib/model-lab/composer-board'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { BE40_CATALOGUE, BE40_CATALOGUE_SOURCES } from '../lib/model-lab/fixtures/feature-catalogue'

/*
 * The round-3 composer boards' pure part (lib/model-lab/composer-board.ts), fed the
 * capabilities payload in the backend's raw snake_case shape through the real reader:
 * v1 (catalogue null, as production serves it today) and with BE-40's full catalogue
 * (`FEATURE_CATALOGUE_ENABLED` on, copied from the backend's flag-on export).
 */

const v1 = (): Capabilities => parseCapabilities(structuredClone(CAPABILITIES_V1))
const withCatalogue = (): Capabilities => {
  const raw = structuredClone(CAPABILITIES_V1) as unknown as Record<string, Record<string, unknown>>
  raw.features = { ...raw.features, catalogue: structuredClone(BE40_CATALOGUE), catalogue_sources: structuredClone(BE40_CATALOGUE_SOURCES) }
  return parseCapabilities(raw)
}

test('catalogue off: the reader gives null and the board draws no bars (Being built)', () => {
  const c = v1()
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
  // "In this run" is the composer's own choice, never the served `in_runs`.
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
