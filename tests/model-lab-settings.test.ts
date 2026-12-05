import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { platformBody } from '../lib/model-lab/case'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { SETTINGS_V1 } from '../lib/model-lab/fixtures/settings-v1'
import { defaultValues } from '../lib/model-lab/params'
import {
  formatSetting,
  hyperBlock,
  initialHyper,
  isCustom,
  modelSpec,
  parseSettings,
  settingApplies,
  settingTrackSpec,
  typedSettingValues,
  valuesInForce,
  type HyperState,
  type SettingsCatalogue,
} from '../lib/model-lab/settings'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { parseDraft } from '../lib/model-lab/validate'
import type { Draft } from '../lib/model-lab/contract'

/*
 * B4.8 (ENG-346): the composer draws presets and every model's hyperparameters from
 * the platform's catalogue (`GET /v1/model-lab/settings`), names none itself, and
 * sends the draft's `hyper` block only while the route says `enabled`.
 */

const served = (catalogue: unknown, enabled = true) => ({ enabled, version: 1, sha256: 'ab'.repeat(32), catalogue })
const v1 = (enabled = true) => parseSettings(served(SETTINGS_V1, enabled)) as SettingsCatalogue
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

test('the served v1 catalogue is read in full', () => {
  const catalogue = v1()
  assert.ok(catalogue)
  assert.deepEqual(catalogue.models.map((m) => m.id), ['logit', 'ridge', 'knn', 'svm', 'forest', 'gbm'])
  assert.deepEqual(catalogue.presets.map((p) => p.id), ['standard', 'prudent'])
  assert.equal(catalogue.defaultPreset, 'prudent')
  assert.equal(catalogue.maxValues, 8)
  // Library names survive: they are read raw, never camelized.
  assert.ok(modelSpec(catalogue, 'svm')?.settings.some((s) => s.id === 'C'))
  assert.ok(modelSpec(catalogue, 'knn')?.settings.some((s) => s.id === 'n_neighbors'))
})

test('a new model type and a new setting appear with no frontoffice change', () => {
  const raw = clone(SETTINGS_V1) as unknown as { sections: { models: Record<string, unknown>; presets: { models: Record<string, unknown> }[] }[] }
  const section = raw.sections[0]
  section.models.lgbm = {
    label: 'Light boosting', ml_lab_type: 'lgbm_classifier', tasks: ['binary'],
    settings: [
      { id: 'num_leaves', key: 'num_leaves', label: 'Leaves', hint: 'Leaves per tree.', kind: 'integer', min: 2, max: 256, step: 1, scale: 'log', default: 31 },
      { id: 'boosting', key: 'boosting_type', label: 'Boosting', hint: '', kind: 'choice', options: [{ id: 'gbdt', label: 'Gradient', library: 'gbdt' }, { id: 'dart', label: 'Dart', library: 'dart' }], default: 'gbdt' },
      { id: 'drop_rate', key: 'drop_rate', label: 'Drop rate', hint: 'Dart only.', kind: 'number', min: 0, max: 1, step: 0.01, scale: 'linear', default: 0.1, when: { boosting: ['dart'] } },
    ],
  }
  const gbm = section.models.gbm as { settings: unknown[] }
  gbm.settings.push({ id: 'max_bin', key: 'max_bin', label: 'Bins', hint: 'Histogram bins.', kind: 'integer', min: 16, max: 1024, step: 1, scale: 'log', default: 256 })
  section.presets[1].models.lgbm = { values: { num_leaves: 15 }, reason: 'Fewer leaves for few rows.' }

  const catalogue = parseSettings(served(raw)) as SettingsCatalogue
  assert.ok(catalogue)
  const lgbm = modelSpec(catalogue, 'lgbm')
  assert.deepEqual(lgbm?.settings.map((s) => s.id), ['num_leaves', 'boosting', 'drop_rate'])
  assert.ok(modelSpec(catalogue, 'gbm')?.settings.some((s) => s.id === 'max_bin'))

  // The preset's value is in force, its condition read on the catalogue alone.
  const state = initialHyper(catalogue)
  const leaves = lgbm!.settings[0]
  assert.deepEqual(valuesInForce(catalogue, state, 'lgbm', leaves), [15])
  assert.equal(settingApplies(catalogue, state, 'lgbm', lgbm!.settings[2]), false)
  const dart: HyperState = { ...state, values: { 'lgbm.boosting': ['dart'], 'lgbm.drop_rate': [0.1, 0.3], 'gbm.max_bin': [64] } }
  assert.equal(settingApplies(catalogue, dart, 'lgbm', lgbm!.settings[2]), true)
  assert.deepEqual(hyperBlock(catalogue, dart, ['lgbm', 'gbm']), {
    catalogue: 1, preset: 'prudent', values: { 'lgbm.boosting': ['dart'], 'lgbm.drop_rate': [0.1, 0.3], 'gbm.max_bin': [64] },
  })
})

test('the composer names no hyperparameter of its own', () => {
  const ids = new Set(v1().models.flatMap((m) => m.settings.map((s) => s.id)).filter((id) => id.length > 2))
  for (const file of ['components/model-lab/composer/ModelSettings.tsx', 'lib/model-lab/settings.ts']) {
    const text = fs.readFileSync(path.join(process.cwd(), file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    for (const id of ids) assert.equal(new RegExp(`['"\`.]${id}['"\`]`).test(text), false, `${file} names ${id}`)
  }
})

test('a setting that does not apply is hidden and never sent', () => {
  const catalogue = v1()
  const svm = modelSpec(catalogue, 'svm')!
  const degree = svm.settings.find((s) => s.id === 'degree')!
  const gamma = svm.settings.find((s) => s.id === 'gamma')!
  const state = initialHyper(catalogue)
  assert.equal(settingApplies(catalogue, state, 'svm', degree), false)
  assert.equal(settingApplies(catalogue, state, 'svm', gamma), true)
  const poly: HyperState = { ...state, values: { 'svm.kernel': ['rbf', 'poly'], 'svm.degree': [2, 3] } }
  assert.equal(settingApplies(catalogue, poly, 'svm', degree), true)
  const linear: HyperState = { ...state, values: { 'svm.kernel': ['linear'], 'svm.degree': [2, 3], 'svm.gamma': [0.5] } }
  assert.deepEqual(hyperBlock(catalogue, linear, ['svm'])?.values, { 'svm.kernel': ['linear'] })
})

test('a changed value makes the preset Custom; values of a model the draft does not run stay out', () => {
  const catalogue = v1()
  const state = initialHyper(catalogue)
  assert.equal(isCustom(state), false)
  assert.deepEqual(hyperBlock(catalogue, state, ['gbm']), { catalogue: 1, preset: 'prudent', values: {} })
  const changed: HyperState = { ...state, values: { 'gbm.max_depth': [2, 4], 'knn.n_neighbors': [9] } }
  assert.equal(isCustom(changed), true)
  assert.deepEqual(hyperBlock(catalogue, changed, ['gbm'])?.values, { 'gbm.max_depth': [2, 4] })
})

test('with the flag off, or no catalogue, the draft states no settings', () => {
  assert.equal(hyperBlock(v1(false), initialHyper(v1(false)), ['gbm']), null)
  assert.equal(hyperBlock(null, null, ['gbm']), null)
})

test('a catalogue this site cannot read is left out, not half drawn', () => {
  const bad: Record<string, (c: ReturnType<typeof clone<typeof SETTINGS_V1>>) => unknown> = {
    'other schema': (c) => ({ ...c, schema: 'other' }),
    'version mismatch': (c) => ({ ...c, version: 2 }),
    'no training section': (c) => ({ ...c, sections: [] }),
    'unknown default preset': (c) => ({ ...c, sections: [{ ...c.sections[0], default_preset: 'bold' }] }),
  }
  for (const [name, mutate] of Object.entries(bad)) assert.equal(parseSettings(served(mutate(clone(SETTINGS_V1)))), null, name)
  const badDefault = clone(SETTINGS_V1) as unknown as { sections: { models: { gbm: { settings: { default: unknown }[] } } }[] }
  badDefault.sections[0].models.gbm.settings[0].default = 999
  assert.equal(parseSettings(served(badDefault)), null)
  assert.equal(parseSettings({ detail: 'Not Found' }), null)
  assert.equal(parseSettings(null), null)
})

test('special values and rails come from the catalogue', () => {
  const catalogue = v1()
  const forest = modelSpec(catalogue, 'forest')!
  const depth = forest.settings.find((s) => s.id === 'max_depth')!
  assert.equal(formatSetting(depth, 0), 'No limit')
  assert.equal(formatSetting(depth, 6), '6')
  assert.deepEqual(settingTrackSpec(catalogue, 'forest', depth).presets, [0, 6])
  const knn = modelSpec(catalogue, 'knn')!.settings[0]
  assert.equal(settingTrackSpec(catalogue, 'knn', knn).scale, 'log')
})

const draft = (extra: Record<string, unknown> = {}) => ({
  sentence: { ...DEFAULT_SENTENCE }, assets: ['AAPL', 'MSFT'], rigor: 'standard', values: { ...defaultValues() },
  families: ['Momentum'], diagnostics: { scout: false, decay: true, robust: true, lookahead: true },
  reuseTestId: null, thesisId: null, registerCandidate: false, ...extra,
})

test('the BFF passes a hyper block of the right shape and refuses the rest', () => {
  const hyper = { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [2, 4], 'svm.C': [0.5], 'svm.kernel': ['poly'] } }
  assert.deepEqual(parseDraft(draft({ hyper })).hyper, hyper)
  assert.equal('hyper' in parseDraft(draft()), false)
  for (const bad of [
    { catalogue: 0, preset: 'prudent', values: {} },
    { catalogue: 1, preset: 'a b', values: {} },
    { catalogue: 1, preset: 'prudent', values: { max_depth: [2] } },
    { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [] } },
    { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [1, 2, 3, 4, 5, 6, 7, 8, 9] } },
    { catalogue: 1, preset: 'prudent', values: {}, extra: true },
  ])
    assert.throws(() => parseDraft(draft({ hyper: bad })), undefined, JSON.stringify(bad))
})

test('the platform receives the catalogue keys as they are', () => {
  const body = platformBody({ accountId: 'a', reuseTestId: null, hyper: { catalogue: 1, preset: 'prudent', values: { 'svm.C': [1], 'gbm.max_depth': [3] } } })
  assert.deepEqual(body, { account_id: 'a', reuse_test_id: null, hyper: { catalogue: 1, preset: 'prudent', values: { 'svm.C': [1], 'gbm.max_depth': [3] } } })
})

test('every compared setting value counts in the fixture quote; the flag off refuses settings', async () => {
  resetFixtureWorld()
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  assert.ok((await source.settings())?.enabled)
  const base = await source.quote(draft() as unknown as Draft)
  const swept = await source.quote(draft({ hyper: { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [2, 3, 4] } } }) as unknown as Draft)
  assert.equal(swept.variants, base.variants * 3)
  assert.equal(swept.trainings, base.trainings * 3)
  const off = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, settings: 'off' })
  assert.equal((await off.settings())?.enabled, false)
  await assert.rejects(off.quote(draft({ hyper: { catalogue: 1, preset: 'prudent', values: {} } }) as unknown as Draft))
  assert.equal(await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, settings: 'absent' }).settings(), null)
})

test('a typed setting value keeps its kind, step, range and the catalogue value limit', () => {
  const integer = { kind: 'integer' as const }
  const track = { min: 2, max: 12, step: 1 }
  // An integer setting never sends a fraction: 3.5 becomes a whole step.
  assert.deepEqual(typedSettingValues('3.5', integer, track, 1), [4])
  assert.deepEqual(typedSettingValues('3.4', integer, track, 1), [3])
  // A stepped number snaps to its step.
  assert.deepEqual(typedSettingValues('0.07', { kind: 'number' }, { min: 0.01, max: 0.3, step: 0.05 }, 1), [0.05])
  // Out of range and junk are dropped; nothing usable is null.
  assert.deepEqual(typedSettingValues('1, 13, x, 6', integer, track, 4), [6])
  assert.equal(typedSettingValues('x, 99', integer, track, 4), null)
  assert.equal(typedSettingValues('', integer, track, 4), null)
  // Several values stop at the catalogue's limit (and never pass the BFF's eight), without repeats.
  assert.deepEqual(typedSettingValues('2, 3, 3, 4, 5, 6', integer, track, 3), [2, 3, 4])
  assert.equal(typedSettingValues('2,3,4,5,6,7,8,9,10,11', integer, track, 20)?.length, 8)
  // One value when only one is allowed.
  assert.deepEqual(typedSettingValues('5, 6', integer, track, 1), [5])
})

test('the model-settings box commits only a real edit, never a read-only or untouched one', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'model-lab', 'composer', 'ModelSettings.tsx'), 'utf8')
  const commit = source.slice(source.indexOf('function commit('), source.indexOf('function commit(') + 600)
  assert.match(commit, /const edited = draft !== null/)
  assert.match(commit, /if \(readOnly \|\| !edited\) return/)
  assert.match(commit, /typedSettingValues\(/)
})
