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
  stepIndex,
  stepSearch,
  universePhrase,
} from '../lib/model-lab/composer-steps'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { defaultValues } from '../lib/model-lab/params'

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
  assert.equal(bindingOf({ ...setting(c, 'model'), draft: 'values.nothing_known', mirrors: null }).kind, 'other')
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

/* ---------- starting values ---------- */

test('the starting values are today\'s defaults with the served defaults applied', () => {
  const values = initialValues(caps())
  const defaults = defaultValues()
  assert.deepEqual(Object.keys(values).sort(), Object.keys(defaults).sort())
  assert.deepEqual(values.model, ['gbm'])
  assert.deepEqual(values.history, [3])
})

test('a new draft starts with the available families the draft can carry', () => {
  const c = caps()
  const families = initialFamilies(c)
  assert.ok(families.length > 0)
  for (const id of families) assert.equal(c.features.families.find((f) => f.id === id)?.availability.state, 'available')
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
