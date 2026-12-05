import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { parseCapabilities } from '../lib/model-lab/capabilities'
import { ModelLabError } from '../lib/model-lab/contract'
import { CAPABILITIES_RICH } from '../lib/model-lab/fixtures/capabilities-rich'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { ALWAYS_IN, LATER_PARTS, OUTSIDE_FAMILIES, catalogueView, findFeature, isFeatureId, jobsUsing, lagText, timingWord, vesconteSets } from '../lib/model-lab/feature-lab'
import { LAB_NAV, PLACE_BUILT, labHref, labNavItems } from '../lib/model-lab/ia'
import { STATE_COPY } from '../lib/state-copy'
import { readRepoFile } from './copy-scan'

/*
 * FO-8, the Feature Lab v1 (N-decisions §6): Catalogue, Dossier and Sets, read-only, drawn from
 * the capabilities payload (finance-backend 483d953). The v1 payload serves families, their
 * columns and availability; `features.catalogue` is null, so no definition is drawn.
 */

beforeEach(() => resetFixtureWorld())

type Json = Record<string, unknown>
const v1 = () => parseCapabilities(structuredClone(CAPABILITIES_V1))
const rich = () => parseCapabilities(structuredClone(CAPABILITIES_RICH))

test('the catalogue groups the served features: always-in returns, then each family in served order', () => {
  const view = catalogueView(v1())
  assert.deepEqual(view.groups.map((g) => g.id), [ALWAYS_IN, 'Momentum', 'Quality', 'Value', 'Volatility', 'Liquidity', 'Growth'])
  assert.deepEqual(view.groups.map((g) => g.features.length), [2, 6, 0, 0, 4, 2, 0])
  // Fourteen in runs today: the 12 technical columns of the three working families plus two returns (design FEATURES.runnable_today).
  assert.equal(view.inRuns, 14)
  assert.equal(view.definitionsServed, false)
  assert.equal(view.chooseColumns.state, 'not_yet')
  // Empty families keep their served tag and reason.
  const value = view.groups.find((g) => g.id === 'Value')!
  assert.equal(value.availability.state, 'needs_data')
  assert.equal(value.availability.reason, 'Value measures are not in the research dataset yet.')
  // No definition is invented while the catalogue is not served.
  for (const g of view.groups) for (const f of g.features) assert.equal(f.entry, null, f.id)
})

test('a feature row carries its family, whether runs use it and the family availability', () => {
  const view = catalogueView(v1())
  const ret = findFeature(view, 'ret_20d')!
  assert.deepEqual({ family: ret.family, base: ret.base, inRuns: ret.inRuns, state: ret.availability.state }, { family: 'Momentum', base: false, inRuns: true, state: 'available' })
  const base = findFeature(view, 'daily_return')!
  assert.deepEqual({ family: base.family, base: base.base, inRuns: base.inRuns }, { family: null, base: true, inRuns: true })
  assert.equal(findFeature(view, 'not_a_feature'), null)
})

test('once the catalogue is served, definitions, timing and lag come from it, and entries outside the families get their own group', () => {
  const view = catalogueView(rich())
  assert.equal(view.definitionsServed, true)
  const sma = findFeature(view, 'sma_20')!
  assert.equal(sma.family, null)
  assert.equal(sma.entry?.description, '20-day simple moving average of close.')
  assert.equal(timingWord(sma.entry!.asofTiming), 'At close')
  assert.equal(lagText(sma.entry), 'lag 1d · 20d back')
  const outside = view.groups.find((g) => g.id === OUTSIDE_FAMILIES)!
  assert.equal(outside.kind, 'outside')
  // Every catalogue entry is listed exactly once.
  const ids = view.groups.flatMap((g) => g.features.map((f) => f.id))
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(ids.length, 55)
})

test('timing words: known ones in the reader’s words, others as served, none when absent', () => {
  assert.equal(timingWord('macro_asof_t'), 'Market close')
  assert.equal(timingWord('on_release'), 'on_release')
  assert.equal(timingWord(null), null)
  assert.equal(lagText(null), null)
})

test('the jobs that may use a feature are the available jobs; a feature not in runs is used by none', () => {
  const caps = v1()
  const view = catalogueView(caps)
  const jobs = jobsUsing(caps, findFeature(view, 'rsi_14')!)!
  assert.deepEqual(jobs.usable.map((j) => j.id), caps.jobs.filter((j) => j.availability.state === 'available').map((j) => j.id))
  assert.ok(jobs.usable.length >= 3)
  assert.ok(jobs.waiting.every((j) => j.availability.state !== 'available' && j.availability.reason))
  // A family that is not available brings no job.
  const notYet = { ...findFeature(view, 'rsi_14')!, availability: { state: 'not_yet' as const, reason: 'x', served: 'not_yet' }, inRuns: false }
  assert.deepEqual(jobsUsing(caps, notYet)!.usable, [])
})

test('a conditioned Features step is not guessed: jobsUsing answers null', () => {
  const raw = structuredClone(CAPABILITIES_V1) as Json & { sections: (Json & { settings: Json[] })[] }
  const step = raw.sections.find((s) => s.id === 'features')!
  step.settings.find((s) => s.id === 'families')!.applies_when = [{ label: ['barrier'] }]
  const caps = parseCapabilities(raw)
  assert.equal(jobsUsing(caps, findFeature(catalogueView(caps), 'ret_5d')!), null)
})

test('the sets the composer offers today are the available families with features', () => {
  const sets = vesconteSets(catalogueView(v1()))
  assert.deepEqual(sets.map((s) => s.id), ['Momentum', 'Volatility', 'Liquidity'])
  // At most three family hues on a screen (FV-35): only available families carry one.
  assert.ok(sets.length <= 3)
  // None served: the Sets page shows its one honest state.
  const raw = structuredClone(CAPABILITIES_V1) as Json & { features: Json & { families: Json[] } }
  for (const f of raw.features.families) f.availability = { state: 'not_yet', reason: 'Not yet.' }
  assert.deepEqual(vesconteSets(catalogueView(parseCapabilities(raw))), [])
})

test('feature ids are column names; anything else is not a dossier address', () => {
  assert.ok(isFeatureId('slope_sma_200_20'))
  for (const bad of ['', '../x', 'a b', 'x'.repeat(65), 'ret%2F']) assert.equal(isFeatureId(bad), false, bad)
  assert.equal(labHref.feature('ret_20d'), '/lab/features/ret_20d')
  assert.equal(labHref.featureSets(), '/lab/features/sets')
})

test('the fixture serves the Feature Lab’s states: as served, not served (404) and failing (upstream)', async () => {
  const served = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).capabilities()
  assert.equal(served.features.catalogue, null)
  await assert.rejects(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'absent' }).capabilities(), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  await assert.rejects(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'fail' }).capabilities(), (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')
})

test('Feature Lab is a built place: the nav lists it', () => {
  assert.equal(PLACE_BUILT.features, true)
  assert.ok(labNavItems(false).some((i) => i.label === LAB_NAV.features && i.href === '/lab/features'))
})

test('later parts are tagged, never working UI; statistics are never drawn as numbers', () => {
  assert.ok(LATER_PARTS.length > 0)
  for (const p of LATER_PARTS) assert.ok(p.reason && p.tag !== 'Available', p.name)
  const dossier = readRepoFile('app/(app)/lab/features/[id]/page.tsx')
  // Every statistic block of the board is "Not evaluated" with its tag.
  assert.match(dossier, /STAT_BLOCKS\.map\(\(b\) => <BlockFrame [^>]*state="not_evaluated"/)
  const catalogue = readRepoFile('app/(app)/lab/features/page.tsx')
  assert.match(catalogue, /<NotInVersionOne \/>/)
  // Every state the pages draw has its words in the catalog.
  for (const id of ['lab.features.unpublished', 'lab.features.family.empty', 'lab.features.sets.unpublished']) assert.ok(id in STATE_COPY, id)
})
