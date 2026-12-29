import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCapabilities, type Capabilities, type CapabilitySetting } from '../lib/model-lab/capabilities'
import {
  COMPOSER_STEPS,
  OPEN_SETTINGS_MAX,
  STEP_TITLE,
  bindingOf,
  constraintChoices,
  doesOfJob,
  editorSettings,
  initialFamilies,
  initialValues,
  inlineFindings,
  jobOfDoes,
  jobSelectable,
  kindOfAssets,
  optionAvailability,
  paramFromSetting,
  parseStep,
  runSize,
  sectionOf,
  sendable,
  splitJobs,
  splitSettings,
  startDraft,
  startOf,
  stepIndex,
  stepSearch,
  trainedFamilies,
  universePhrase,
  whoOfFamilies,
  appliedValues,
  childSettings,
  shownValues,
} from '../lib/model-lab/composer-steps'
import { POSITION_SETTINGS } from '../lib/model-lab/composer-board'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { DEFAULT_SENTENCE, WHO_FAMILY, WHO_OPTIONS } from '../lib/model-lab/thesis-sentence'
import { parseDraft } from '../lib/model-lab/validate'
import { FAMILIES, countCombinations, defaultValues, formatParam, formatValue } from '../lib/model-lab/params'

/*
 * FO-3 (N-decisions §10.3): the composer as a stepper, drawn from the capabilities payload.
 * These cover the pure part; the draft keeps today's shape (`validate.ts` covers it).
 */

const caps = (): Capabilities => parseCapabilities(structuredClone(CAPABILITIES_V1))


function setting(c: Capabilities, id: string): CapabilitySetting {
  for (const section of c.sections) {
    const found = section.settings.find((s) => s.id === id)
    if (found) return found
  }
  throw new Error(`no setting ${id}`)
}

/* ---------- steps and the address ---------- */

test('seven steps in rail order, each with a short title', () => {
  assert.deepEqual([...COMPOSER_STEPS], ['job', 'stocks', 'target', 'features', 'model', 'rules', 'review'])
  for (const step of COMPOSER_STEPS) assert.ok(STEP_TITLE[step].split(' ').length <= 4, step)
  assert.equal(stepIndex('review'), 6)
})

test('?step= names a step; anything else opens the job', () => {
  assert.equal(parseStep('stocks'), 'stocks')
  assert.equal(parseStep('review'), 'review')
  assert.equal(parseStep(null), 'job')
  assert.equal(parseStep(undefined), 'job')
  assert.equal(parseStep('advanced'), 'job')
  assert.equal(parseStep('constructor'), 'job')
})

test('a step change keeps every other parameter of the address', () => {
  assert.equal(stepSearch('', 'target'), '?step=target')
  const next = new URLSearchParams(stepSearch('?thesis=abc&edit=1&step=job', 'rules'))
  assert.equal(next.get('thesis'), 'abc')
  assert.equal(next.get('edit'), '1')
  assert.equal(next.get('step'), 'rules')
})

test('every step has its served section', () => {
  const c = caps()
  for (const step of COMPOSER_STEPS) assert.equal(sectionOf(c, step)?.id, step)
})

/* ---------- where a served setting goes ---------- */

test('a mirrored setting binds to the sentence; a values setting to today\'s values; the rest stay apart', () => {
  const c = caps()
  assert.deepEqual(bindingOf(setting(c, 'horizon')), { kind: 'sentence', field: 'horizons', param: 'horizon' })
  assert.deepEqual(bindingOf(setting(c, 'model')), { kind: 'values', param: 'model' })
  assert.deepEqual(bindingOf(setting(c, 'history')), { kind: 'values', param: 'history' })
  // ENG-890 U2: any served values key binds, listed in params.ts or not; a key the draft cannot carry does not.
  assert.deepEqual(bindingOf({ ...setting(c, 'model'), draft: 'values.nothing_known', mirrors: null }), { kind: 'values', param: 'nothing_known' })
  assert.equal(bindingOf({ ...setting(c, 'model'), draft: 'values.Not A Key', mirrors: null }).kind, 'other')
  assert.equal(bindingOf({ ...setting(c, 'model'), draft: null, mirrors: null }).kind, 'other')
})

test('the generic editor leaves out settings with their own control', () => {
  const c = caps()
  const ids = COMPOSER_STEPS.flatMap((step) => editorSettings(sectionOf(c, step)).map((s) => s.id))
  for (const own of ['label', 'universe', 'families', 'rigor', 'holdout']) assert.ok(!ids.includes(own), own)
  assert.ok(ids.includes('model'))
})

test('only an available number or choice with a place in the draft is sendable', () => {
  const c = caps()
  const model = setting(c, 'model')
  assert.equal(sendable(model), true)
  assert.equal(sendable({ ...model, availability: { state: 'not_yet', reason: 'Later.', served: 'not_yet' } }), false)
  assert.equal(sendable({ ...model, example: true }), false)
  assert.equal(sendable({ ...model, draft: null, mirrors: null }), false)
})

test('the editor takes label and bounds from the payload, clamped to what the draft accepts', () => {
  const c = caps()
  const history = setting(c, 'history')
  const def = paramFromSetting(history)
  assert.ok(def && def.kind === 'num')
  assert.equal(def.label, 'How much history')
  assert.equal(def.unit, 'years')
  assert.deepEqual([def.min, def.max], [1, 10])
  // The payload widens the range past params.ts: parseDraft would refuse it, so the bounds clamp.
  const wide = paramFromSetting({ ...history, min: 0, max: 40 })
  assert.ok(wide && wide.kind === 'num')
  assert.deepEqual([wide.min, wide.max], [1, 10])
  const narrow = paramFromSetting({ ...history, min: 2, max: 5 })
  assert.ok(narrow && narrow.kind === 'num')
  assert.deepEqual([narrow.min, narrow.max], [2, 5])
  assert.ok(narrow.presets.every((v) => v >= 2 && v <= 5))
})

test('a choice keeps the served options and their labels', () => {
  const def = paramFromSetting(setting(caps(), 'model'))
  assert.ok(def && def.kind === 'choice')
  assert.deepEqual(def.options.map((o) => o[0]), ['logit', 'ridge', 'knn', 'svm', 'forest', 'gbm'])
  assert.equal(def.options.find((o) => o[0] === 'gbm')?.[1], 'Gradient boosting')
  assert.deepEqual(def.def, ['gbm'])
})

test('an option is tagged as served, and an id the draft cannot carry is "Not yet"', () => {
  const model = setting(caps(), 'model')
  assert.equal(optionAvailability(model, 'gbm').state, 'available')
  assert.equal(optionAvailability(model, 'transformer').state, 'not_yet')
  const extra = {
    ...model,
    options: [...(model.options ?? []), { id: 'lstm', label: 'LSTM', note: null, availability: { state: 'available' as const, reason: null, served: 'available' as const } }],
  }
  assert.equal(optionAvailability(extra, 'lstm').state, 'not_yet')
  const locked = {
    ...model,
    options: (model.options ?? []).map((o) => (o.id === 'svm' ? { ...o, availability: { state: 'locked_plan' as const, reason: 'Pro only.', served: 'locked_plan' as const } } : o)),
  }
  assert.equal(optionAvailability(locked, 'svm').state, 'locked_plan')
})

test('at most six settings open; the rest go under "Every setting"', () => {
  const c = caps()
  const rules = editorSettings(sectionOf(c, 'rules'))
  const { open, more } = splitSettings(rules)
  assert.ok(open.length <= OPEN_SETTINGS_MAX)
  assert.equal(open.length + more.length, rules.length)
  for (const s of open) assert.ok(!more.includes(s))
})

/* ---------- served settings params.ts does not list (ENG-890 U2) ---------- */

test('every served D1 setting is a real control: sendable, with its served bounds, step and options', () => {
  const c = caps()
  for (const id of ['margin', 'direction', 'portfolio', 'topn', 'window']) {
    assert.equal(sendable(setting(c, id)), true, id)
    assert.ok(paramFromSetting(setting(c, id)), id)
  }
  const margin = paramFromSetting(setting(c, 'margin'))
  assert.ok(margin && margin.kind === 'num')
  assert.deepEqual([margin.label, margin.unit, margin.min, margin.max, margin.step, margin.def], ['Beats by at least', '%', 0, 5, 0.25, [0]])
  const topn = paramFromSetting(setting(c, 'topn'))
  assert.ok(topn && topn.kind === 'num')
  assert.deepEqual([topn.label, topn.min, topn.max, topn.step, topn.def, topn.sweep], ['How many to hold', 1, 99, 1, [5], true])
  const window = paramFromSetting(setting(c, 'window'))
  assert.ok(window && window.kind === 'choice')
  assert.deepEqual(window.options, [['rolling', 'Rolling'], ['expanding', 'All history']])
  assert.equal(optionAvailability(setting(c, 'window'), 'expanding').state, 'available')
  assert.equal(optionAvailability(setting(c, 'portfolio'), 'top_n').state, 'available')
})

test('long and short keeps its served tag and reason, never the generic "Not yet"', () => {
  const direction = setting(caps(), 'direction')
  const short = optionAvailability(direction, 'long_short')
  assert.equal(short.state, 'not_yet')
  assert.equal(short.reason, 'Long and short is built, but not open yet.')
  assert.equal(optionAvailability(direction, 'long_only').state, 'available')
})

test('ENG-890 U3: Positions places Direction and Portfolio, and How many to hold sits inside The best few', () => {
  const rules = editorSettings(sectionOf(caps(), 'rules'))
  for (const id of ['direction', 'portfolio', 'topn']) assert.ok((POSITION_SETTINGS as readonly string[]).includes(id), id)
  const children = childSettings(rules.find((s) => s.id === 'portfolio')!, rules)
  assert.deepEqual([...children.keys()], ['top_n'])
  assert.deepEqual(children.get('top_n')!.map((s) => s.id), ['topn'])
  // A setting with no child option, or a sibling that also names another setting, has none.
  assert.equal(childSettings(rules.find((s) => s.id === 'direction')!, rules).size, 0)
  const both = { ...setting(caps(), 'topn'), appliesWhen: [{ portfolio: ['top_n'], model: ['gbm'] }] }
  assert.equal(childSettings(rules.find((s) => s.id === 'portfolio')!, [both]).size, 0)
})

test('a new served setting works with no change here', () => {
  const base = setting(caps(), 'topn')
  const fresh: CapabilitySetting = { ...base, id: 'lookback', draft: 'values.lookback', label: 'Look back', min: 2, max: 30, step: 2, default: [10] }
  assert.equal(sendable(fresh), true)
  const def = paramFromSetting(fresh)
  assert.ok(def && def.kind === 'num')
  assert.deepEqual([def.id, def.min, def.max, def.step, def.def], ['lookback', 2, 30, 2, [10]])
  // A served number without bounds cannot be drawn: it reads as not sendable here, not as a guess.
  assert.equal(paramFromSetting({ ...fresh, min: null }), null)
})

test('a served setting that is off for the other choices is left out of the draft', () => {
  const c = caps()
  const out = appliedValues({ ...initialValues(c), topn: [7, 10], margin: [1], label: ['rise'] }, c, 'standard')
  assert.equal('topn' in out, false)
  assert.equal('margin' in out, false)
  assert.deepEqual(out.window, ['rolling'])
  // Its compared values no longer count as variants once it is left out.
  assert.equal(countCombinations(out), 1)
  const on = { ...initialValues(c), portfolio: ['top_n'], topn: [5, 10], window: ['expanding'], label: ['outperform'], margin: [0.5] }
  assert.deepEqual(appliedValues(on, c, 'standard'), on)
  // Settings params.ts lists keep today's behaviour: gain and loss stay (the sentence mirrors them).
  assert.deepEqual(appliedValues(defaultValues(), c, 'standard'), defaultValues())
})

test('a "Test again" draft without a D1 setting shows its served default, without sending it', () => {
  const c = caps()
  const stored = { ...defaultValues() }
  assert.deepEqual(shownValues(setting(c, 'window'), stored), ['rolling'])
  assert.deepEqual(shownValues(setting(c, 'margin'), stored), [0])
  assert.deepEqual(shownValues(setting(c, 'window'), { ...stored, window: ['expanding'] }), ['expanding'])
  assert.equal('window' in stored, false)
})

test('a compared value of a served setting reads with its served label and unit', () => {
  const c = caps()
  const window = paramFromSetting(setting(c, 'window'))!
  assert.equal(formatValue(window, 'expanding'), 'All history')
  const margin = paramFromSetting(setting(c, 'margin'))!
  assert.equal(formatValue(margin, 0.25), '0.25%')
  assert.equal(formatParam('window', 'expanding'), 'expanding')
  assert.equal(formatParam('horizon', 10), '10 days')
})

/* ---------- starting values ---------- */

test('the starting values are today\'s defaults with the served defaults applied', () => {
  const values = initialValues(caps())
  const defaults = defaultValues()
  // The served D1 settings params.ts does not list start at their served defaults (ENG-890 U2).
  assert.deepEqual(Object.keys(values).sort(), [...Object.keys(defaults), 'direction', 'margin', 'portfolio', 'topn', 'window'].sort())
  assert.deepEqual([values.direction, values.portfolio, values.topn, values.window, values.margin], [['long_only'], ['every_signal'], [5], ['rolling'], [0]])
  assert.deepEqual(values.model, ['gbm'])
  assert.deepEqual(values.history, [3])
})

test('a new draft starts with the available families the draft can carry', () => {
  const c = caps()
  const families = initialFamilies(c)
  assert.ok(families.length > 0)
  for (const id of families) assert.equal(c.features.families.find((f) => f.id === id)?.availability.state, 'available')
})

/** What the platform trains on (finance-backend `model_lab_compiler._families`): the family of `who`, then the draft's. */
const platformTrains = (who: keyof typeof WHO_FAMILY, families: readonly string[]) => new Set([WHO_FAMILY[who], ...families].filter((f) => f !== null))

test('a run trains on the chosen families and no other, whatever the thesis started from', () => {
  const chosen = [...FAMILIES.map((f) => [f]), ['Volatility', 'Liquidity'], ['Liquidity', 'Volatility'], [...FAMILIES]]
  for (const { key: start } of WHO_OPTIONS) {
    for (const families of chosen) assert.deepEqual(platformTrains(whoOfFamilies(start, families), families), new Set(families), `${start}: ${families.join(', ')}`)
  }
})

test('the kind of stock changes only when its family is removed, and comes back with it', () => {
  const start = DEFAULT_SENTENCE.who
  assert.equal(whoOfFamilies(start, ['Volatility', 'Momentum']), 'momentum')
  assert.equal(whoOfFamilies(start, ['Volatility', 'Liquidity']), 'lowvol')
  // The order of the clicks does not decide it.
  assert.equal(whoOfFamilies(start, ['Liquidity', 'Volatility']), 'lowvol')
  assert.equal(whoOfFamilies(start, ['Liquidity']), 'liquid')
  assert.equal(whoOfFamilies('earnings', ['Liquidity']), 'earnings')
})

test('the families a thesis or an earlier run opens with are the ones that train', () => {
  assert.deepEqual(trainedFamilies('momentum', ['Volatility']), ['Momentum', 'Volatility'])
  assert.deepEqual(trainedFamilies('momentum', ['Volatility', 'Momentum']), ['Volatility', 'Momentum'])
  assert.deepEqual(trainedFamilies('earnings', ['Volatility']), ['Volatility'])
})

/* ---------- jobs ---------- */

test('the job sets the sentence verb, and the verb finds its job', () => {
  const c = caps()
  const rise = c.jobs.find((j) => j.id === 'rise')!
  const does = doesOfJob(rise)
  assert.ok(does)
  assert.equal(jobOfDoes(c.jobs, does!)?.id, 'rise')
})

test('only available jobs that map to a verb are selectable; open questions stand apart', () => {
  const c = caps()
  for (const job of c.jobs) {
    if (jobSelectable(job)) {
      assert.equal(job.availability.state, 'available')
      assert.ok(doesOfJob(job))
    }
  }
  const { cards, open } = splitJobs(c.jobs)
  assert.equal(cards.length + open.length, c.jobs.length)
  for (const job of open) assert.equal(job.availability.state, 'needs_decision')
})

/* ---------- served constraints, inline ---------- */

test('ridge on a gain-before-loss target shows the served block inline', () => {
  const c = caps()
  const values = { ...defaultValues(), label: ['barrier'], model: ['ridge'] }
  const findings = inlineFindings(c.constraints, constraintChoices(values, 'standard', 1))
  const model = findings.find((f) => f.setting === 'model')
  assert.ok(model)
  assert.equal(model.effect, 'block')
  assert.match(model.message, /Ridge predicts a return/)
  const gbm = inlineFindings(c.constraints, constraintChoices({ ...values, model: ['gbm'] }, 'standard', 1))
  assert.ok(!gbm.some((f) => f.setting === 'model'))
})

test('an exit below the entry on ridge holds the exitgap_below_conf constraint', () => {
  const c = caps()
  const base = { ...defaultValues(), label: ['rise'], model: ['ridge'] }
  const below = inlineFindings(c.constraints, constraintChoices({ ...base, conf: [55], exitgap: [50] }, 'standard', 1))
  assert.ok(below.some((f) => f.setting === 'exitgap' && f.effect === 'adjust'))
  const above = inlineFindings(c.constraints, constraintChoices({ ...base, conf: [55], exitgap: [60] }, 'standard', 1))
  assert.ok(!above.some((f) => f.setting === 'exitgap'))
})

test('placebo checks on several variants show the rigor adjustment', () => {
  const c = caps()
  const values = defaultValues()
  assert.ok(inlineFindings(c.constraints, constraintChoices(values, 'thorough', 2)).some((f) => f.setting === 'rigor'))
  assert.ok(!inlineFindings(c.constraints, constraintChoices(values, 'thorough', 1)).some((f) => f.setting === 'rigor'))
  assert.ok(!inlineFindings(c.constraints, constraintChoices(values, 'standard', 2)).some((f) => f.setting === 'rigor'))
})

/* ---------- stocks and run size ---------- */

test('the universe reads as a phrase in the sentence', () => {
  assert.equal(universePhrase('one', ['AAPL']), 'AAPL')
  assert.equal(universePhrase('list', []), 'my stocks')
  assert.equal(universePhrase('list', ['AAPL', 'MSFT']), 'AAPL, MSFT')
  assert.equal(universePhrase('list', ['A', 'B', 'C', 'D']), 'my 4 stocks')
  assert.equal(universePhrase('sector', [], 'Technology'), 'Technology')
  assert.equal(universePhrase('sector', ['A', 'B'], 'Technology'), 'Technology · 2 stocks')
  assert.equal(kindOfAssets(['AAPL']), 'one')
  assert.equal(kindOfAssets(['AAPL', 'MSFT']), 'list')
})

test('run size is stocks times the longest history against the served limit', () => {
  const limit = caps().limits.symbolYears
  assert.equal(limit.limit, 662)
  const small = runSize(10, [3], limit)
  assert.deepEqual([small.used, small.over], [30, false])
  assert.ok(small.share > 0 && small.share < 1)
  const big = runSize(100, [3, 10], limit)
  assert.deepEqual([big.years, big.used, big.over, big.share], [10, 1000, true, 1])
  assert.equal(runSize(0, [], limit).used, 0)
})

/* ---------- where a draft starts ---------- */

const START = {
  rigor: 'quick',
  values: { history: [5], cost: [10], topn: [3] },
  families: ['Momentum'],
  hyper: { catalogue: 1, preset: 'prudent', values: {} },
  diagnostics: { scout: false, decay: true, robust: true, lookahead: true },
}
const served = (start: unknown) => parseCapabilities({ ...(CAPABILITIES_V1 as object), start }).start

test('a new test starts from each served default, or from the platform\'s own start when it is given', () => {
  const c = caps()
  // The platform's export has the start it works from, and it is of the settings it serves.
  const { start } = c
  assert.ok(start?.hyper)
  assert.deepEqual(Object.keys(start.values).filter((id) => !Object.hasOwn(initialValues(c), id)), [])
  assert.deepEqual(startOf(c, start), start)
  assert.equal(served(undefined), null)
  const local = startOf(c)
  assert.deepEqual(local, { rigor: 'standard', values: initialValues(c), families: initialFamilies(c), hyper: null, diagnostics: START.diagnostics })
  const own = startOf(c, served(START))
  assert.equal(own.rigor, 'quick')
  assert.deepEqual(own.families, ['Momentum'])
  assert.deepEqual(own.hyper, START.hyper)
  // A setting the served start leaves out keeps its served default.
  assert.deepEqual(own.values, { ...initialValues(c), ...START.values })
})

test('a start that does not fit is no start, and the rest of the payload still reads', () => {
  assert.deepEqual(served({ ...START, hyper: null })?.hyper, null)
  for (const bad of [undefined, null, [], 'x', { ...START, rigor: 'extreme' }, { ...START, values: { history: [] } }, { ...START, values: { 'a.b': [1] } }, { ...START, values: { history: [{}] } }, { ...START, families: [1] }, { ...START, hyper: { preset: 'prudent' } }, { ...START, diagnostics: { scout: false } }]) {
    assert.equal(served(bad), null, JSON.stringify(bad))
  }
})

test('the starting draft is one the platform route takes, with the question and stocks asked for', () => {
  const asked = { sentence: { ...DEFAULT_SENTENCE, does: 'outperform' as const }, assets: ['FXA1', 'FXA2'], thesisId: null, reuseTestId: null }
  const draft = startDraft(startOf(caps()), asked)
  assert.equal('hyper' in draft, false)
  assert.equal(draft.registerCandidate, false)
  assert.deepEqual(parseDraft(JSON.parse(JSON.stringify(draft))).assets, asked.assets)
  assert.deepEqual(startDraft(startOf(caps(), served(START)), asked).hyper, START.hyper)
})

test('an address without a step opens Job, or Review for a prepared test', () => {
  assert.equal(parseStep(null), 'job')
  assert.equal(parseStep(null, 'review'), 'review')
  assert.equal(parseStep('stocks', 'review'), 'stocks')
  assert.equal(parseStep('nowhere', 'review'), 'review')
})
