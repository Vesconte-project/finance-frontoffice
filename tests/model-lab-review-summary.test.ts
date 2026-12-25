import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCapabilities, type Capabilities } from '../lib/model-lab/capabilities'
import { jobOfDoes, startDraft, startOf, trainedFamilies } from '../lib/model-lab/composer-steps'
import { spendText } from '../lib/model-lab/composer-view'
import type { Draft, Quota } from '../lib/model-lab/contract'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { PREPARED_LINK, openFixtureLink } from '../lib/model-lab/fixtures/prepared'
import { SETTINGS_V1 } from '../lib/model-lab/fixtures/settings-v1'
import { FLATTERING, reviewRows } from '../lib/model-lab/review-summary'
import { PREVIEW_QUOTA, PREVIEW_QUOTE } from '../lib/model-lab/run-preview'
import type { SearchDraft } from '../lib/model-lab/search'
import { parseSettings } from '../lib/model-lab/settings'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { parseDraft } from '../lib/model-lab/validate'

/* "What this test uses" and the words of the confirmation (docs/features/model-lab-composer.md). */

const caps: Capabilities = parseCapabilities(structuredClone(CAPABILITIES_V1))
const start = startOf(caps)
const fresh = startDraft(start, { sentence: { ...DEFAULT_SENTENCE, does: 'outperform' }, assets: ['FXA1', 'FXA2'], thesisId: null, reuseTestId: null })
const rows = (draft: SearchDraft, settings: Parameters<typeof reviewRows>[0]['settings'] = null) =>
  reviewRows({ draft, start, capabilities: caps, job: jobOfDoes(caps.jobs, draft.sentence.does), settings })
const ids = (draft: SearchDraft) => rows(draft).map((r) => r.id)
const text = (draft: SearchDraft, id: string) => rows(draft).find((r) => r.id === id)?.text
const CORE = ['job', 'horizon', 'held', 'bench', 'families', 'model', 'conf']
const withValues = (values: Draft['values']): Draft => ({ ...fresh, values: { ...fresh.values, ...values } })

test('a test left where it starts lists its own question and nothing else', () => {
  assert.deepEqual(ids(fresh), CORE)
  assert.equal(text(fresh, 'job'), 'Beat a benchmark')
  assert.equal(text(fresh, 'horizon'), '10 days')
  assert.equal(text(fresh, 'bench'), 'SPY')
  assert.equal(text(fresh, 'conf'), '55%')
})

test('beside the horizon stands what does not sell a stock, never folded away', () => {
  assert.deepEqual(rows(fresh)[2], { id: 'held', label: 'Sells after 10 days', text: 'No', step: null })
  assert.deepEqual(rows(withValues({ horizon: [10, 20] }))[2], { id: 'held', label: 'Sells after 10 or 20 days', text: 'No', step: null })
  const barrier: Draft = { ...withValues({ label: ['barrier'] }), sentence: { ...fresh.sentence, does: 'barrier' } }
  assert.deepEqual(rows(barrier)[2], { id: 'held', label: 'Sells at gain or loss', text: 'No, nor after 10 days', step: null })
  assert.deepEqual(rows({ ...fresh, reuseTestId: '00000000-0000-4000-8000-000000000001' })[2], rows(fresh)[2])
})

test('what makes past results look better reads first, each with its reason', () => {
  const draft = withValues({ cost: [0, 5], slip: [0], exec: ['next_open', 'signal_close'], history: [5] })
  const listed = rows(draft)
  assert.deepEqual(listed.map((r) => r.id), ['cost', 'slip', 'exec', ...CORE, 'history'])
  for (const row of listed.slice(0, 3)) {
    assert.ok(row.note)
    assert.equal(row.step, 'review')
  }
  assert.equal(text(draft, 'cost'), '0 and 5 bps')
  assert.equal(text(draft, 'exec'), 'Next open and Same close')
  assert.ok(listed.slice(3).every((r) => !r.note))
})

test('each such choice is marked and comes before the stocks and the question', () => {
  assert.deepEqual(Object.keys(FLATTERING), ['cost', 'slip', 'exec', 'lag'])
  for (const [id, { value, note }] of Object.entries(FLATTERING)) {
    const listed = rows(withValues({ [id]: [value] }))
    assert.equal(listed[0].id, id)
    assert.equal(listed[0].note, note)
    assert.ok(listed.slice(1).every((r) => !r.note), id)
  }
})

test('Features names every family of the draft, and says when none is chosen', () => {
  const asked = (who: Draft['sentence']['who'], families: string[]): Draft => ({ ...fresh, sentence: { ...fresh.sentence, who }, families })
  // The composer opens every draft with all the families it trains on (`trainedFamilies`).
  assert.equal(text(asked('momentum', trainedFamilies('momentum', ['Volatility'])), 'families'), 'Momentum and Volatility')
  assert.equal(text(asked('liquid', ['Volatility', 'Momentum', 'Liquidity']), 'families'), 'Volatility, Momentum and Liquidity')
  assert.equal(text(asked('lowvol', ['Volatility']), 'families'), 'Volatility')
  assert.equal(text(asked('value', []), 'families'), 'Not chosen')
  // Nothing else is said of a kind of stock.
  for (const who of ['momentum', 'lowvol', 'liquid', 'value', 'earnings'] as const) assert.equal(ids(asked(who, ['Momentum'])).includes('who'), false)
})

test('every value of every setting away from the start is listed, and one kept there is not', () => {
  const seen = new Set<string>()
  for (const section of caps.sections) for (const setting of section.settings) {
    const id = setting.draft?.startsWith('values.') ? setting.draft.slice(7) : null
    if (!id || id === 'label') continue
    // The choices this setting needs before it applies: another job, another portfolio.
    const needs = Object.fromEntries(Object.entries(setting.appliesWhen?.[0] ?? {}).map(([key, allowed]) => [key, [allowed[0] as string]]))
    const values = setting.kind === 'number' ? [setting.min!, setting.max!] : (setting.options ?? []).map((o) => String(o.id))
    for (const value of values) {
      const away = !(start.values[id] ?? [setting.default].flat()).includes(value)
      const mirrored = setting.mirrors === 'sentence.condition' ? { condition: value } : setting.mirrors === 'sentence.benchmark' ? { benchmark: value } : {}
      const does = needs.label?.[0] ?? 'outperform'
      const draft = { ...fresh, sentence: { ...fresh.sentence, does, ...mirrored }, values: { ...fresh.values, label: [does], ...needs, [id]: [value] } } as Draft
      if (away) assert.ok(ids(draft).includes(id), `${id} ${value}`)
      else if (!CORE.includes(id) && Object.keys(needs).length === 0) assert.equal(ids(draft).includes(id), false, `${id} ${value}`)
      seen.add(id)
    }
  }
  for (const id of ['regime', 'topn', 'portfolio', 'gain', 'margin', 'cash']) assert.ok(seen.has(id), id)
  // Left out of the draft, a setting stands at its served default.
  const without = Object.fromEntries(Object.entries(fresh.values).filter(([id]) => id !== 'direction'))
  assert.deepEqual(ids({ ...fresh, values: without }), CORE)
  // Compared values in another order are the same values; one more is a change.
  assert.deepEqual(ids(withValues({ minhold: [0] })), CORE)
  assert.equal(text(withValues({ minhold: [0, 5, 10] }), 'minhold'), '0, 5 and 10 days')
  // A setting nobody serves here is still in the draft, so it is still listed.
  assert.equal(text(withValues({ made_up: [3] }), 'made_up'), '3')
  assert.equal(rows(withValues({ made_up: [3] })).find((r) => r.id === 'made_up')?.step, null)
})

test('the market condition is named whenever the test acts only in one', () => {
  const only = (condition: 'any' | 'calm' | 'volatile'): Draft => ({ ...withValues({ regime: [condition] }), sentence: { ...fresh.sentence, condition } })
  assert.deepEqual(rows(only('volatile')).find((r) => r.id === 'regime'), { id: 'regime', label: 'Market condition', text: 'Volatile', step: 'rules' })
  assert.equal(text(only('calm'), 'regime'), 'Calm')
  assert.deepEqual(ids(only('any')), CORE)
})

test('a setting a new test does not have is listed even at its default', () => {
  const best = withValues({ portfolio: ['top_n'], topn: [5] })
  assert.equal(text(best, 'portfolio'), 'The best few')
  assert.equal(text(best, 'topn'), '5')
  // It belongs to the portfolio, not to the question: the margin of a question that has one is not a change.
  assert.deepEqual(ids(withValues({ margin: [0] })), CORE)
})

test('only what the sentence above the steps says is marked as said there', () => {
  const said = (draft: SearchDraft) => rows(draft).filter((r) => r.said).map((r) => r.id)
  const asked = (does: Draft['sentence']['does'], benchmark: Draft['sentence']['benchmark']): Draft =>
    ({ ...fresh, sentence: { ...fresh.sentence, does, benchmark }, values: { ...fresh.values, label: [does], bench: [benchmark] }, ...(benchmark === 'ticker' ? { benchmarkSymbol: 'FXSPY' } : {}) })
  assert.deepEqual(said(asked('outperform', 'market')), ['job', 'horizon', 'bench', 'model', 'conf'])
  // The sentence names no symbol, and no benchmark at all for the other two jobs.
  for (const [does, benchmark] of [['outperform', 'ticker'], ['rise', 'market'], ['rise', 'ticker'], ['barrier', 'big-tech']] as const) {
    assert.deepEqual(said(asked(does, benchmark)), ['job', 'horizon', 'model', 'conf'], `${does} ${benchmark}`)
    assert.ok(ids(asked(does, benchmark)).includes('bench'))
  }
  // A reused model's sentence names neither the model nor how sure it buys.
  assert.deepEqual(said({ ...fresh, reuseTestId: '00000000-0000-4000-8000-000000000001' }), ['job', 'horizon', 'bench'])
})

test('the choices outside the settings are listed too', () => {
  const draft: Draft = { ...fresh, rigor: 'thorough', holdout: { months: 12 }, sentence: { ...fresh.sentence, who: 'value', benchmark: 'ticker' }, benchmarkSymbol: 'FXSPY', diagnostics: { ...fresh.diagnostics, scout: true, lookahead: false }, families: trainedFamilies('value', []) }
  assert.equal(text(draft, 'rigor'), 'Thorough')
  assert.equal(text(draft, 'holdout'), '12 months')
  assert.equal(text(draft, 'bench'), 'FXSPY')
  assert.equal(text(draft, 'diagnostics'), 'Scouting on and Look-ahead off')
  assert.equal(text(draft, 'families'), 'Value')
  const barrier = { ...fresh, sentence: { ...fresh.sentence, does: 'barrier' as const }, values: { ...fresh.values, label: ['barrier'] } }
  assert.equal(text(barrier, 'gain'), '5%')
  assert.equal(text(barrier, 'loss'), '3%')
  const reused = { ...fresh, reuseTestId: '00000000-0000-4000-8000-000000000001' }
  assert.equal(text(reused, 'model'), 'As trained in the earlier run')
  assert.equal(rows(reused).find((r) => r.id === 'model')?.step, null)
})

test('the model\'s own settings and its search are listed in the catalogue\'s words', () => {
  const settings = parseSettings({ enabled: true, version: SETTINGS_V1.version, catalogue: SETTINGS_V1 })
  assert.ok(settings)
  const other = settings.presets.find((p) => p.id !== settings.defaultPreset)!
  const draft: SearchDraft = {
    ...fresh,
    hyper: { catalogue: settings.version, preset: other.id, values: { 'gbm.max_depth': [4, 6] } },
    search: { catalogue: settings.version, budget: 40, space: { 'gbm.learning_rate': { min: 0.01, max: 0.1 } } },
  }
  const listed = new Map(rows(draft, settings).map((r) => [r.id, r]))
  assert.equal(listed.get('preset')?.text, other.label)
  assert.equal(listed.get('hyper:gbm.max_depth')?.text, '4 and 6')
  assert.match(listed.get('hyper:gbm.max_depth')!.label, / · /)
  assert.equal(listed.get('search')?.text, '40 tries')
  assert.equal(listed.get('search:gbm.learning_rate')?.text, '0.01–0.1')
  // The default preset is where a new test starts; a draft with none runs the library's own.
  const standard = { ...fresh, hyper: { catalogue: settings.version, preset: settings.defaultPreset, values: {} } }
  assert.equal(rows(standard, settings).some((r) => r.id === 'preset'), false)
  assert.equal(rows(fresh, settings).find((r) => r.id === 'preset')?.text, 'Library defaults')
  // Without the catalogue each key still reads as written.
  assert.equal(rows(draft).find((r) => r.id === 'hyper:gbm.max_depth')?.label, 'gbm.max_depth')
})

test('the prepared example is a draft the composer can send', () => {
  const opened = openFixtureLink(PREPARED_LINK, caps)
  assert.ok(opened.outcome === 'ready')
  const { draft } = opened
  assert.equal(draft.thesisId, null)
  assert.equal(draft.registerCandidate, false)
  // As the platform prepares it: the question's group is the first of those asked for.
  const other = openFixtureLink(PREPARED_LINK.replace('Momentum,Volatility', 'Liquidity,Volatility'), caps)
  assert.ok(other.outcome === 'ready')
  assert.deepEqual([other.draft.sentence.who, ...other.draft.families], ['lowvol', 'Volatility', 'Liquidity'])
  assert.equal(parseDraft(JSON.parse(JSON.stringify(draft))).assets.length, 12)
})

test('the confirmation names the price and its part of the balance', () => {
  const quota: Quota = { ...PREVIEW_QUOTA, status: 'available', remaining: 50, limit: 100 }
  const quote = { ...PREVIEW_QUOTE, total: 5 }
  assert.match(spendText(quote, quota), /^5\.0 \w+, 10% of your balance$/)
  assert.match(spendText({ ...quote, total: 0.1 }, quota), /, under 1% of your balance$/)
  // A balance that cannot be read is left out, never guessed.
  assert.doesNotMatch(spendText(quote, { ...quota, status: 'unavailable', remaining: null }), /balance/)
})
