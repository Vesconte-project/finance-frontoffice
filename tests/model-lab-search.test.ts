import assert from 'node:assert/strict'
import test from 'node:test'
import { platformBody } from '../lib/model-lab/case'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { quoteDraft } from '../lib/model-lab/fixtures/quote'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { SETTINGS_V1 } from '../lib/model-lab/fixtures/settings-v1'
import { defaultValues } from '../lib/model-lab/params'
import {
  initialSearch,
  isSearchBlock,
  searchBlockOf,
  parseSearchCapability,
  rangeText,
  searchBlock,
  searchConflicts,
  searchRow,
  typedRange,
  type SearchCapability,
  type SearchDraft,
  type SearchState,
} from '../lib/model-lab/search'
import { initialHyper, modelSpec, parseSettings, type HyperState, type Setting, type SettingsCatalogue } from '../lib/model-lab/settings'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { parseDraft } from '../lib/model-lab/validate'
import { parseRunSettings } from '../lib/model-lab/run-settings'

/*
 * ENG-836: "Search settings for me" reads the capabilities' `search` (finance-backend ENG-828,
 * ENG-875 #286) and sends the draft's `search` block only while the platform serves it enabled.
 */

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const SERVED = (CAPABILITIES_V1 as { search: Record<string, unknown> }).search
const served = (patch: Record<string, unknown> = {}) => parseSearchCapability({ ...clone(SERVED), ...patch }) as SearchCapability
const catalogue = parseSettings({ enabled: true, version: 1, sha256: 'ab'.repeat(32), catalogue: SETTINGS_V1 }) as SettingsCatalogue
const setting = (model: string, id: string) => modelSpec(catalogue, model)!.settings.find((s) => s.id === id) as Setting
const ON: SearchState = { on: true, budget: 20, space: {} }

test('the served search is read: budgets, default, searchable settings, default ranges and the conflict', () => {
  const search = parseSearchCapability(SERVED)
  assert.ok(search)
  assert.equal(search.enabled, false)
  assert.deepEqual(search.budgets, [10, 20, 40])
  assert.equal(search.defaultBudget, 20)
  assert.equal(search.catalogue, 1)
  assert.deepEqual(Object.keys(search.searchable).sort(), ['forest', 'gbm', 'knn', 'svm'])
  // ENG-875: library names kept as served, log scales, and the settings the default space keeps fixed.
  assert.deepEqual(search.defaults?.gbm.reg_alpha, { min: 1e-8, max: 1, scale: 'log' })
  assert.deepEqual(search.defaults?.forest.ccp_alpha, { fixed: true })
  assert.deepEqual(search.defaults?.svm.C, { min: 0.03125, max: 1000, scale: 'log' })
  assert.match(search.conflict, /cannot also try several values/)
})

test('a search that is absent or does not fit leaves the switch on its tag; a backend before ENG-875 has no default ranges', () => {
  assert.equal(parseSearchCapability(undefined), null)
  assert.equal(parseSearchCapability(null), null)
  assert.equal(parseSearchCapability({ ...clone(SERVED), budgets: [] }), null)
  assert.equal(parseSearchCapability({ ...clone(SERVED), default_budget: 30 }), null)
  assert.equal(parseSearchCapability({ ...clone(SERVED), enabled: 'yes' }), null)
  assert.equal(parseSearchCapability({ ...clone(SERVED), conflict: '' }), null)
  const before = clone(SERVED)
  delete before.space
  assert.equal(parseSearchCapability(before)?.defaults, null)
})

test('the capabilities carry the search, and the fixture serves it on only when asked', async () => {
  const off = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).capabilities()
  assert.equal(off.search?.enabled, false)
  const offSetting = off.sections.flatMap((s) => s.settings).find((s) => s.id === 'search')
  assert.equal(offSetting?.availability.state, 'not_yet')
  const on = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, search: 'on' }).capabilities()
  assert.equal(on.search?.enabled, true)
  assert.equal(on.sections.flatMap((s) => s.settings).find((s) => s.id === 'search')?.availability.state, 'available')
})

test('each row reads as the platform will draw it: default range, kept, narrowed, fixed or conflicting', () => {
  const search = served({ enabled: true })
  const hyper = initialHyper(catalogue)
  assert.deepEqual(searchRow(search, hyper, ON, 'gbm', setting('gbm', 'max_depth')), { mode: 'range', min: 3, max: 9, narrowed: false })
  assert.deepEqual(searchRow(search, hyper, ON, 'forest', setting('forest', 'ccp_alpha')), { mode: 'kept' })
  const kernel = setting('svm', 'kernel')
  assert.deepEqual(searchRow(search, hyper, ON, 'svm', kernel), { mode: 'options', options: kernel.options.map((o) => o.id), narrowed: false })
  // svm `gamma` has a special value and a `when`: never searched.
  assert.deepEqual(searchRow(search, hyper, ON, 'svm', setting('svm', 'gamma')), { mode: 'none' })
  const narrowed: SearchState = { ...ON, space: { 'gbm.max_depth': { min: 4, max: 6 }, 'svm.kernel': { options: ['rbf'] } } }
  assert.deepEqual(searchRow(search, hyper, narrowed, 'gbm', setting('gbm', 'max_depth')), { mode: 'range', min: 4, max: 6, narrowed: true })
  assert.deepEqual(searchRow(search, hyper, narrowed, 'svm', kernel), { mode: 'options', options: ['rbf'], narrowed: true })
  const fixed: HyperState = { ...hyper, values: { 'gbm.max_depth': [4], 'gbm.subsample': [0.5, 0.8] } }
  assert.deepEqual(searchRow(search, fixed, ON, 'gbm', setting('gbm', 'max_depth')), { mode: 'fixed' })
  assert.deepEqual(searchRow(search, fixed, ON, 'gbm', setting('gbm', 'subsample')), { mode: 'conflict' })
  assert.deepEqual(searchConflicts(search, fixed, ON, ['gbm']), ['gbm.subsample'])
  assert.deepEqual(searchConflicts(search, fixed, { ...ON, on: false }, ['gbm']), [])
  assert.deepEqual(searchConflicts(search, fixed, ON, ['knn']), [])
})

test('the draft block: only while on and enabled; only narrowed settings of the run models, never a fixed one', () => {
  const search = served({ enabled: true })
  const hyper: HyperState = { ...initialHyper(catalogue), values: { 'gbm.learning_rate': [0.1] } }
  const state: SearchState = { on: true, budget: 40, space: { 'gbm.max_depth': { min: 4, max: 6 }, 'gbm.learning_rate': { min: 0.01, max: 0.1 }, 'knn.p': { min: 1, max: 2 } } }
  assert.deepEqual(searchBlock(search, state, hyper, catalogue, ['gbm']), { catalogue: 1, budget: 40, space: { 'gbm.max_depth': { min: 4, max: 6 } } })
  assert.deepEqual(searchBlock(search, ON, hyper, catalogue, ['gbm']), { catalogue: 1, budget: 20, space: {} })
  assert.equal(searchBlock(search, { ...state, on: false }, hyper, catalogue, ['gbm']), null)
  // Served off (its feature closed in the backend's catalogue): nothing is sent, whatever the reader did.
  assert.equal(searchBlock(served(), state, hyper, catalogue, ['gbm']), null)
  assert.equal(searchBlock(null, state, hyper, catalogue, ['gbm']), null)
  assert.equal(searchBlock(search, state, hyper, null, ['gbm']), null)
})

test('the start: off at the served default budget; a Test again of a searched run starts on with its own block', () => {
  assert.deepEqual(initialSearch(served()), { on: false, budget: 20, space: {} })
  assert.deepEqual(initialSearch(null), { on: false, budget: 20, space: {} })
  assert.deepEqual(initialSearch(served(), { catalogue: 1, budget: 10, space: { 'gbm.max_depth': { min: 3, max: 5 } } }), { on: true, budget: 10, space: { 'gbm.max_depth': { min: 3, max: 5 } } })
})

test('a typed range is kept inside the edit range, integers whole; anything else is not a range', () => {
  const depth = setting('gbm', 'max_depth')
  assert.deepEqual(typedRange('3-9', depth), { min: 3, max: 9 })
  assert.deepEqual(typedRange(' 2.6 – 5.4 ', depth), { min: 3, max: 5 })
  assert.deepEqual(typedRange('0 to 99', depth), { min: depth.min, max: depth.max })
  assert.equal(typedRange('9-3', depth), null)
  assert.equal(typedRange('4', depth), null)
  assert.equal(typedRange('3, 6', depth), null)
  const alpha = setting('gbm', 'reg_alpha')
  assert.deepEqual(typedRange('1e-8–1', alpha), { min: 1e-8, max: 1 })
  assert.equal(rangeText({ min: 1e-8, max: 1 }), '1e-8–1')
  assert.deepEqual(typedRange(rangeText({ min: 0.001, max: 1 }), setting('gbm', 'learning_rate')), { min: 0.001, max: 1 })
})

test('the BFF takes the block by shape and sends its keys as the catalogue spells them', () => {
  const block = { catalogue: 1, budget: 20, space: { 'svm.C': { min: 0.1, max: 10 }, 'svm.kernel': { options: ['rbf', 'linear'] } } }
  assert.ok(isSearchBlock(block))
  assert.ok(!isSearchBlock({ ...block, extra: true }))
  assert.ok(!isSearchBlock({ ...block, space: { 'svm.C': { min: 10, max: 1 } } }))
  assert.ok(!isSearchBlock({ ...block, space: { 'svm.kernel': { options: [] } } }))
  assert.ok(!isSearchBlock({ ...block, space: { C: { min: 1, max: 2 } } }))
  assert.ok(!isSearchBlock({ ...block, space: { 'svm.C': { min: 1, max: 2, options: ['x'] } } }))
  const draft: SearchDraft = {
    sentence: DEFAULT_SENTENCE, assets: ['AAPL', 'MSFT'], rigor: 'standard',
    values: { ...defaultValues(), horizon: [...DEFAULT_SENTENCE.horizons], label: [DEFAULT_SENTENCE.does], gain: [...DEFAULT_SENTENCE.gains], loss: [...DEFAULT_SENTENCE.losses], regime: [DEFAULT_SENTENCE.condition], bench: [DEFAULT_SENTENCE.benchmark] },
    families: [], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: null, registerCandidate: false,
    search: block,
  }
  assert.deepEqual(parseDraft(clone(draft)).search, block)
  assert.throws(() => parseDraft({ ...clone(draft), search: { ...block, budget: 'twenty' } }))
  const body = platformBody({ accountId: 'a', ...clone(draft) })
  assert.deepEqual(body.search, block)
  assert.equal(body.account_id, 'a')
})

test('the fixture quote prices the search line as budget × 0.8 × training, and refuses a compared searched setting', () => {
  const base: SearchDraft = {
    sentence: DEFAULT_SENTENCE, assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V'], rigor: 'standard',
    values: { ...defaultValues(), horizon: [...DEFAULT_SENTENCE.horizons], label: [DEFAULT_SENTENCE.does], gain: [...DEFAULT_SENTENCE.gains], loss: [...DEFAULT_SENTENCE.losses], regime: [DEFAULT_SENTENCE.condition], bench: [DEFAULT_SENTENCE.benchmark], model: ['gbm'] },
    families: [], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: null, registerCandidate: false,
  }
  const plain = quoteDraft(base, 1000, 'ok', 'Jan 1')
  assert.equal(plain.lines.some((l) => l.key === 'search'), false)
  const searched = quoteDraft({ ...base, search: { catalogue: 1, budget: 20, space: {} } }, 1000, 'ok', 'Jan 1')
  const train = searched.lines.find((l) => l.key === 'training')!.amount
  const line = searched.lines.find((l) => l.key === 'search')
  assert.deepEqual(line && { label: line.label, note: line.note }, { label: 'Search · 20 settings per window', note: 'Each configuration tried counts as a trial' })
  assert.ok(Math.abs(line!.amount - 20 * 0.8 * train) < 1e-9)
  assert.ok(searched.total > plain.total)
  const compared = quoteDraft({ ...base, hyper: { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [3, 6] } }, search: { catalogue: 1, budget: 20, space: {} } }, 1000, 'ok', 'Jan 1')
  assert.ok(compared.findings.some((f) => f.severity === 'block' && f.detail === served().conflict))
})

const THESIS = '0f0e0d0c-0b0a-4908-8706-050403020100'

test('Test again reads the block as the platform dumps it back: null fields of each narrowed setting dropped', () => {
  const served = { catalogue: 1, budget: 40, space: { 'gbm.max_depth': { min: 3, max: 6, options: null }, 'svm.kernel': { min: null, max: null, options: ['rbf'] } } }
  const block = { catalogue: 1, budget: 40, space: { 'gbm.max_depth': { min: 3, max: 6 }, 'svm.kernel': { options: ['rbf'] } } }
  assert.deepEqual(searchBlockOf(served), block)
  assert.equal(searchBlockOf({ ...served, space: { 'gbm.max_depth': { min: null, max: null, options: null } } }), null)
  const draft: SearchDraft = {
    sentence: DEFAULT_SENTENCE, assets: ['AAPL', 'MSFT'], rigor: 'standard',
    values: { ...defaultValues(), horizon: [...DEFAULT_SENTENCE.horizons], label: [DEFAULT_SENTENCE.does], gain: [...DEFAULT_SENTENCE.gains], loss: [...DEFAULT_SENTENCE.losses], regime: [DEFAULT_SENTENCE.condition], bench: [DEFAULT_SENTENCE.benchmark] },
    families: [], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: THESIS, registerCandidate: false,
  }
  const raw = { ...platformBody(clone(draft) as unknown as Record<string, unknown>), search: served }
  const out = parseRunSettings({ test_id: 'r1', thesis_id: THESIS, job: null, draft: raw })
  assert.equal(out.outcome, 'ready')
  assert.deepEqual(out.outcome === 'ready' ? (out.draft as SearchDraft).search : null, block)
  assert.equal(parseRunSettings({ test_id: 'r1', thesis_id: THESIS, job: null, draft: { ...raw, search: null } }).outcome, 'ready')
})
