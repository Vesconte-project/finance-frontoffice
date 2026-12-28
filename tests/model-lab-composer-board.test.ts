import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCapabilities, type Capabilities } from '../lib/model-lab/capabilities'
import { ModelLabError } from '../lib/model-lab/contract'
import { CALENDAR_DAYS_PER_YEAR, aboutTime, calendarDaysText, servedSettingText } from '../lib/model-lab/calendar-days'
import { BENCH_SUB, BOARD_WORDS, CHECK_BOARD_WORDS, BOARD_CLAIM_ROWS, BOARD_STRESS_ROWS, benchmarkBlock, classesGloss, hitRule, onlyForOtherJob, jobFactCell, OFF_REASON_FALLBACK, POSITION_SETTINGS, RULE_SETTINGS, catalogueRows, offReason, reportChips, selectedFeatures, walkSchedule, aboutTests, gapText, holdOutNotKept, learnsText, testsText } from '../lib/model-lab/composer-board'
import { railValues, settingApplies } from '../lib/model-lab/composer-steps'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { inputWords } from '../lib/model-lab/input-words'
import { BE40_CATALOGUE, BE40_CATALOGUE_SOURCES } from '../lib/model-lab/fixtures/feature-catalogue'
import { withoutCatalogue } from '../lib/model-lab/fixtures/feature-use'
import { CREDIT_UNIT, quoteDraft } from '../lib/model-lab/fixtures/quote'
import { defaultValues, formatParam, paramById } from '../lib/model-lab/params'
import type { SearchDraft } from '../lib/model-lab/search'
import { modelCardPrice, modelCardView } from '../lib/model-lab/model-card'
import type { Quote } from '../lib/model-lab/contract'

/*
 * The round-3 composer boards' pure part (lib/model-lab/composer-board.ts), fed the
 * capabilities payload in the backend's raw snake_case shape through the real reader:
 * without the catalogue (null, as an older backend serves it) and with BE-40's full catalogue
 * (copied from the backend's export).
 */

const v1 = (): Capabilities => parseCapabilities(structuredClone(CAPABILITIES_V1))
/** The served payload as an older backend sends it, without the catalogue. */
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

test('catalogue on: selected rows say what each input measures in plain words, or the served description without them', () => {
  const c = withCatalogue()
  const rows = selectedFeatures(c.features.baseColumns, c.features.families, ['Momentum'], c.features.catalogue)
  const described = new Map(BE40_CATALOGUE.map((e) => [String(e.id), e.description] as const))
  assert.ok(rows.length > 0)
  for (const r of rows) assert.equal(r.measures, inputWords(r.id), r.id)
  const slope = rows.find((r) => r.id === 'slope_sma_200_20_pct')
  assert.equal(slope?.measures, 'Slope of the 200-day average, as a share of its level')
  // An input with no words here: the served description. One the catalogue has no description of: none, as before.
  const macro = [{ ...c.features.families[0], id: 'Other', columns: ['vix', 'ret_5d'] }]
  const catalogue = c.features.catalogue!.map((e) => (e.id === 'ret_5d' ? { ...e, description: null } : e))
  assert.deepEqual(selectedFeatures([], macro, ['Other'], catalogue).map((r) => r.measures), [described.get('vix'), null])
})

test('job facts: the served measure, classes and benchmark role, a reasoned mark when null, Being built from an older backend', () => {
  const jobs = Object.fromEntries(v1().jobs.map((j) => [j.id, j]))
  const row = (id: string) => (['measure', 'classes', 'benchmark_role'] as const).map((f) => jobFactCell(jobs[id], f))
  assert.deepEqual(row('beat'), [
    { kind: 'value', text: 'Points ahead of the benchmark, after costs' },
    { kind: 'value', text: '2' },
    { kind: 'value', text: 'Sets the target' },
  ])
  assert.deepEqual(row('rise').map((c) => (c.kind === 'value' ? c.text : c.kind)), ['Return after costs', '2', 'Judges the result'])
  assert.deepEqual(row('barrier').map((c) => (c.kind === 'value' ? c.text : c.kind)), ['Return after costs', '3', 'Judges the result'])
  assert.equal(classesGloss(jobs.barrier, 3), 'Gain, loss or neither')
  assert.equal(classesGloss(jobs.rise, 2), 'Yes or no')
  // Signal: no benchmark, and no model, so no classes; never a guessed value.
  const [measure, classes, role] = row('signal')
  assert.equal(role.kind === 'value' && role.text, 'Not used')
  assert.equal(measure.kind, 'missing')
  assert.equal(classes.kind === 'missing' && classes.word, 'No model')
  for (const cell of row('size')) assert.equal(cell.kind === 'missing' && cell.word, 'Not built yet')
  // A backend before #277 serves none of the three: every cell stays Being built.
  const raw = structuredClone(CAPABILITIES_V1) as { jobs: Record<string, unknown>[] }
  for (const job of raw.jobs) for (const key of ['measure', 'classes', 'benchmark_role', 'unavailable']) delete job[key]
  const old = parseCapabilities(raw)
  for (const job of old.jobs) {
    assert.equal(job.facts, null)
    for (const f of ['measure', 'classes', 'benchmark_role'] as const) assert.deepEqual(jobFactCell(job, f), { kind: 'being-built' })
  }
})

test('job facts: an unknown benchmark role reads as missing, a malformed fact is upstream', () => {
  const raw = structuredClone(CAPABILITIES_V1) as { jobs: Record<string, unknown>[] }
  raw.jobs[0].benchmark_role = 'some_new_role'
  const beat = parseCapabilities(raw).jobs[0]
  assert.equal(beat.facts?.benchmarkRole, null)
  assert.equal(jobFactCell(beat, 'benchmark_role').kind, 'missing')
  // A reason code this site does not know still reads as a reasoned missing value.
  const odd = structuredClone(CAPABILITIES_V1) as { jobs: Record<string, unknown>[] }
  odd.jobs[0].measure = null
  odd.jobs[0].unavailable = { measure: 'ranking_has_no_classes' }
  const cell = jobFactCell(parseCapabilities(odd).jobs[0], 'measure')
  assert.equal(cell.kind === 'missing' && cell.word, 'Not known')
  // A malformed fact is an upstream error, as every value the reader reads strictly.
  const upstream = (e: unknown) => e instanceof ModelLabError && e.code === 'upstream'
  for (const [key, value] of [['classes', 'two'], ['classes', 1], ['measure', 'excess_points'], ['unavailable', ['measure']]] as const) {
    const bad = structuredClone(CAPABILITIES_V1) as { jobs: Record<string, unknown>[] }
    bad.jobs[0][key] = value
    assert.throws(() => parseCapabilities(bad), upstream, `${key}: ${JSON.stringify(value)}`)
  }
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

test('walk schedule: calendar days, the gap inside the learning window, newest kept, the hold-out apart', () => {
  const count = (historyYears: number, train: number, holdoutMonths: number | null, embargo = 5) => walkSchedule({ historyYears, train, test: 63, embargo, holdoutMonths })?.count
  // The tests the platform makes with these settings (ENG-1723).
  assert.equal(count(3, 504, null), 9)
  assert.equal(count(4, 504, 12), 9)
  assert.equal(count(3, 252, 12), 7)
  // The gap is taken from the end of the learning window, so it moves no test.
  assert.equal(count(3, 504, null, 0), 9)
  assert.equal(count(3, 504, null, 60), 9)
  const plan = walkSchedule({ historyYears: 5, train: 504, test: 63, embargo: 5, holdoutMonths: 12 })
  assert.ok(plan)
  assert.equal(CALENDAR_DAYS_PER_YEAR, 365)
  assert.equal(plan.sealed, 365)
  assert.equal(plan.days, 4 * 365)
  assert.equal(plan.count, Math.floor((plan.days - 504) / 63))
  assert.ok(plan.steps[plan.steps.length - 1].testTo <= plan.days)
  // One test after the other: each starts where its learning ends, and where the test before it ended.
  plan.steps.forEach((s, i) => {
    assert.equal(s.testTo - s.learnTo, 63)
    assert.equal(s.learnTo - s.learnFrom, 504)
    if (i) assert.equal(s.learnTo, plan.steps[i - 1].testTo)
  })
  // Too short a history makes no step at all; nonsense makes no plan.
  assert.equal(count(1, 1260, null), 0)
  assert.equal(walkSchedule({ historyYears: 3, train: 0, test: 63, embargo: 5, holdoutMonths: null }), null)
  // At most `cap` steps drawn, the newest.
  const many = walkSchedule({ historyYears: 10, train: 252, test: 21, embargo: 0, holdoutMonths: null, cap: 24 })
  assert.ok(many && many.count > 24 && many.steps.length === 24)
})

test('how it is tested in words: calendar days for learning and tests, trading days for the gap only', () => {
  const plan = walkSchedule({ historyYears: 3, train: 504, test: 63, embargo: 5, holdoutMonths: null })!
  assert.equal(aboutTests(plan.count), 'About 9 tests, one after the other.')
  assert.equal(aboutTests(1), 'About 1 test.')
  assert.equal(learnsText(plan), 'Learns from 504 calendar days, about 17 months')
  assert.equal(learnsText({ ...plan, expanding: true }), 'Learns from the first day')
  assert.equal(testsText(plan), 'Tests on 63 calendar days, about 9 weeks')
  assert.equal(gapText(plan.embargo), 'Gap of 5 trading days before each test')
  assert.equal(gapText(1), 'Gap of 1 trading day before each test')
  assert.equal(gapText(0), 'No gap before each test')
  assert.deepEqual([BOARD_WORDS.train, BOARD_WORDS.test, BOARD_WORDS.embargo], [
    { label: 'Learns from', hint: 'Calendar days each step learns on.' },
    { label: 'Tests on', hint: 'Calendar days each step is tested on.' },
    // The exact name stays beside the plain word, for a reader who looks for it.
    { label: 'Gap (embargo)', hint: 'Last trading days before each test, not used to learn.' },
  ])
  // The fallback words of the same three settings: the same units.
  for (const id of ['train', 'test']) assert.match(paramById(id)!.hint, /^Calendar days /)
  assert.equal(paramById('embargo')!.hint, BOARD_WORDS.embargo.hint)
})

test('about how long a number of calendar days is: weeks, then months, then half years, and nothing under six weeks', () => {
  const words: readonly (readonly [number, string | null])[] = [
    [1, null], [21, null], [41, null],
    [42, 'about 6 weeks'], [63, 'about 9 weeks'], [89, 'about 13 weeks'],
    // 252 days are not a year: that is a year of trading days.
    [90, 'about 3 months'], [126, 'about 4 months'], [252, 'about 8 months'], [365, 'about 12 months'], [504, 'about 17 months'], [729, 'about 24 months'],
    [730, 'about 2 years'], [756, 'about 2 years'], [900, 'about 2.5 years'], [1260, 'about 3.5 years'], [2520, 'about 7 years'],
  ]
  for (const [days, about] of words) assert.equal(aboutTime(days), about, String(days))
  // Never far from the days themselves: within a tenth in weeks, a sixth in months and an eighth in years.
  const unit = { weeks: [7, 0.1], months: [365 / 12, 1 / 6], years: [365, 1 / 8] } as const
  for (let days = 42; days <= 2520; days += 1) {
    const [, n, of] = /^about ([\d.]+) (weeks|months|years)$/.exec(aboutTime(days)!)!
    const [length, off] = unit[of as keyof typeof unit]
    assert.ok(Math.abs(Number(n) * length - days) / days <= off, `${days}: ${aboutTime(days)}`)
  }
  // Nothing typed yet, or not a number.
  for (const none of [0, -5, NaN]) assert.equal(aboutTime(none), null)
  assert.equal(calendarDaysText(252), '252 calendar days, about 8 months')
  assert.equal(calendarDaysText(21), '21 calendar days')
  assert.equal(calendarDaysText(1), '1 calendar day')
})

test('the learning window and the test length are calendar days wherever they are read; the horizon and the gap are not', () => {
  assert.equal(formatParam('train', 252), '252 calendar days, about 8 months')
  assert.equal(formatParam('test', 21), '21 calendar days')
  for (const id of ['horizon', 'embargo']) assert.equal(formatParam(id, 60), '60 days')
  // The platform's label of the same value, and one it may word another way.
  assert.equal(servedSettingText('train', '252 days'), formatParam('train', 252))
  assert.equal(servedSettingText('test', '1 day'), '1 calendar day')
  assert.equal(servedSettingText('train', 'All history'), 'All history')
  for (const id of ['horizon', 'embargo', 'smooth']) assert.equal(servedSettingText(id, '60 days'), '60 days')
})

test('a hold-out asked for is not kept when the quote prices lines and none is its own', () => {
  const line = (key?: string) => ({ ...(key ? { key } : {}), label: 'A line', amount: 1, note: null })
  assert.equal(holdOutNotKept({ lines: [line('training'), line('checks')] }), true)
  assert.equal(holdOutNotKept({ lines: [line('training'), line('holdout')] }), false)
  // An older backend names no line, and before a quote nothing is known.
  assert.equal(holdOutNotKept({ lines: [line(), line()] }), false)
  assert.equal(holdOutNotKept({ lines: [] }), false)
  assert.equal(holdOutNotKept(null), false)
  // The synthetic quote keeps the platform's rule: 3 years of prices cannot learn 504 days, test 63 and keep 12 months apart; 4 can.
  const draft: SearchDraft = {
    sentence: DEFAULT_SENTENCE, assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V'], rigor: 'standard', values: { ...defaultValues(), train: [504], test: [63] }, families: ['Momentum'],
    diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, holdout: { months: 12 }, reuseTestId: null, thesisId: null, registerCandidate: false,
  }
  const quoted = (history: number) => quoteDraft({ ...draft, values: { ...draft.values, history: [history] } }, 1000, 'ok', 'Jan 1')
  assert.equal(holdOutNotKept(quoted(3)), true)
  assert.ok(quoted(3).findings.some((f) => /keeps no hold-out/.test(f.detail)))
  assert.equal(holdOutNotKept(quoted(4)), false)
})

test('walk schedule: "All history" keeps the same steps, each learning from the first day (ENG-890 U3)', () => {
  const args = { historyYears: 5, train: 504, test: 63, embargo: 5, holdoutMonths: null }
  const rolling = walkSchedule(args)!
  const expanding = walkSchedule({ ...args, expanding: true })!
  assert.equal(expanding.expanding, true)
  assert.equal(rolling.expanding, false)
  assert.deepEqual(expanding.steps.map((s) => [s.learnTo, s.testTo]), rolling.steps.map((s) => [s.learnTo, s.testTo]))
  for (const s of expanding.steps) assert.equal(s.learnFrom, 0)
  assert.ok(rolling.steps.some((s) => s.learnFrom > 0))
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
  assert.equal(rail.model, 'Boosting · 12 mo kept apart')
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
  // ENG-890: the margin joins the rule only when above 0.
  assert.equal(hitRule('outperform', 'SPY', null, null, 0.5), 'Return minus SPY\u2019s is above 0.5%')
  assert.equal(hitRule('outperform', 'SPY', null, null, 0), 'Return minus SPY\u2019s is above 0%')
  assert.equal(hitRule('rise', null, null, null, 2), 'Return over the hold is above 0%')
  // Compared margins: each one, in order (ENG-890 U3 review F5).
  assert.equal(hitRule('outperform', 'SPY', null, null, [0.5, 1]), 'Return minus SPY\u2019s is above 0.5% or 1%')
  assert.equal(hitRule('outperform', 'SPY', null, null, []), 'Return minus SPY\u2019s is above 0%')
})

test('ENG-890: the benchmark block takes its words and place from the served benchmark_role only', () => {
  const jobs = Object.fromEntries(v1().jobs.map((j) => [j.id, j]))
  const beat = benchmarkBlock(jobs.beat)
  assert.equal(beat?.role, 'defines_target')
  assert.equal(beat?.place, 'hit')
  assert.deepEqual([beat?.words.label, beat?.words.hint], ['Beat', 'Sets what counts as a hit.'])
  for (const id of ['rise', 'barrier']) {
    const block = benchmarkBlock(jobs[id])
    assert.equal(block?.place, 'after')
    assert.deepEqual([block?.words.label, block?.words.hint], ['Compared with', 'For the report. A hit stays the same.'])
    assert.equal(block?.words.options?.cash, 'Nothing')
  }
  assert.equal(benchmarkBlock(jobs.signal), null)
  assert.equal(benchmarkBlock(null), null)
  // The role decides, not the job id: Go up served as defines_target reads "Beat".
  const raw = structuredClone(CAPABILITIES_V1) as { jobs: Record<string, unknown>[] }
  const rise = raw.jobs.find((j) => j.id === 'rise')!
  rise.benchmark_role = 'defines_target'
  assert.equal(benchmarkBlock(parseCapabilities(raw).jobs.find((j) => j.id === 'rise')!)?.words.label, 'Beat')
  // An older backend (no facts) or an unknown role: no block, never a guess.
  rise.benchmark_role = 'some_new_role'
  assert.equal(benchmarkBlock(parseCapabilities(raw).jobs.find((j) => j.id === 'rise')!), null)
  // "Judge against" is retired.
  assert.equal(BOARD_WORDS.bench, undefined)
})

test('ENG-1005: maxexp shows its served label, gross exposure, and its hint counts shorts', () => {
  const maxexp = v1().sections.flatMap((s) => s.settings).find((s) => s.id === 'maxexp')!
  assert.equal(maxexp.label, 'Maximum gross exposure')
  assert.equal(BOARD_WORDS.maxexp.label, undefined)
  assert.match(BOARD_WORDS.maxexp.hint, /longs plus shorts/)
})

test('ENG-890: a setting whose applies_when names only the job belongs to another job; one naming another setting does not', () => {
  const target = v1().sections.find((s) => s.id === 'target')!
  assert.equal(onlyForOtherJob(target.settings.find((s) => s.id === 'gain')!.appliesWhen), true)
  assert.equal(onlyForOtherJob([{ label: ['outperform'] }, { label: ['barrier'] }]), true)
  assert.equal(onlyForOtherJob([{ bench: ['ticker'] }]), false)
  assert.equal(onlyForOtherJob([{ label: ['barrier'], bench: ['market'] }]), false)
  assert.equal(onlyForOtherJob(null), false)
  assert.equal(onlyForOtherJob([]), false)
})

test('the benchmark cards and the check matrix use board words for every row they draw', () => {
  for (const role of ['beat', 'rise'] as const) {
    const job = v1().jobs.find((j) => j.id === role)!
    for (const key of Object.keys(benchmarkBlock(job)?.words.options ?? {})) assert.ok(BENCH_SUB[key], `${key} has a card line`)
  }
  for (const id of [...BOARD_CLAIM_ROWS, ...BOARD_STRESS_ROWS, 'placebo']) {
    assert.ok(CHECK_BOARD_WORDS[id], `${id} has board words`)
    assert.doesNotMatch(CHECK_BOARD_WORDS[id], /Deflated|hash|Criteria/)
  }
})

/* ---------- ENG-892: the model cards' served facts and one-variant price ---------- */

type RawOption = Record<string, unknown>
/** The v1 payload with each `model` option rewritten; the fixture is finance-backend's export after #285. */
function withModelOptions(rewrite: (o: RawOption) => RawOption): Capabilities {
  const raw = structuredClone(CAPABILITIES_V1) as { sections: { id: string; settings: { id: string; options: RawOption[] | null }[] }[] }
  for (const section of raw.sections) for (const setting of section.settings) {
    if (setting.id === 'model' && setting.options) setting.options = setting.options.map(rewrite)
  }
  return parseCapabilities(raw)
}
/** The facts finance-backend `model_lab_model_facts` serves; a model left out is not described. */
const withModelFacts = (facts: Record<string, unknown>) =>
  withModelOptions((o) => ({ ...o, ...((facts[String(o.id)] as object | undefined) ?? { what_it_does: null, flexibility: null, facts_reason: 'not_described' }) }))
/** A backend before #285: the options carry no facts at all. */
const beforeFacts = () => withModelOptions((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !['what_it_does', 'flexibility', 'facts_reason'].includes(k))))
const modelOptions = (c: Capabilities) => c.sections.flatMap((s) => s.settings).find((s) => s.id === 'model')!.options!
const quote = (extra: Partial<Quote>): Quote => ({ unit: CREDIT_UNIT, lines: [], total: 3, naiveTotal: 3, variants: 1, trainings: 1, ruleSets: 1, simulations: 1, findings: [], ...extra })

test('ENG-892: an older payload keeps every model fact Being built; a served one reads as served', () => {
  for (const option of modelOptions(beforeFacts())) {
    assert.equal(option.whatItDoes, undefined)
    const view = modelCardView(option, { kind: 'loading' })
    assert.equal(view.whatItDoes.kind, 'being-built')
    assert.equal(view.flexibility.kind, 'being-built')
  }
  const served = modelOptions(withModelFacts({ gbm: { what_it_does: 'Adds small trees.', flexibility: { level: 5, max: 5 }, facts_reason: null } }))
  const gbm = served.find((o) => o.id === 'gbm')!
  assert.deepEqual(modelCardView(gbm, { kind: 'loading' }).whatItDoes, { kind: 'value', value: 'Adds small trees.' })
  assert.deepEqual(modelCardView(gbm, { kind: 'loading' }).flexibility, { kind: 'value', value: { level: 5, max: 5 } })
  // A payload with one fact and not the other: the missing one reads as not known, not Being built.
  const partial = modelCardView(modelOptions(withModelOptions((o) => ({ ...o, what_it_does: 'x' }))).find((o) => o.id === 'gbm')!, { kind: 'loading' })
  assert.equal(partial.whatItDoes.kind, 'value')
  assert.equal(partial.flexibility.kind, 'value')
  const onlyLine = modelCardView(modelOptions(withModelOptions((o) => ({ id: o.id, label: o.label, availability: o.availability, note: o.note, what_it_does: 'x' }))).find((o) => o.id === 'gbm')!, { kind: 'loading' })
  assert.deepEqual(onlyLine.flexibility, { kind: 'missing', word: 'Not known', detail: 'No reason given.' })
  // The fixture is the served export: every model is described on the 1 to 5 scale.
  for (const option of modelOptions(v1())) {
    assert.ok(option.whatItDoes)
    assert.equal(option.flexibility?.max, 5)
  }
  // A model the backend does not describe: both null with its closed reason, never Being built.
  const logit = modelCardView(served.find((o) => o.id === 'logit')!, { kind: 'loading' })
  assert.deepEqual(logit.whatItDoes, { kind: 'missing', word: 'Not known', detail: 'This model is not described yet.' })
  assert.equal(logit.flexibility.kind, 'missing')
})

test('ENG-892: a flexibility off its own scale reads as not known, never fails the catalogue', () => {
  for (const flexibility of [{ level: 6, max: 5 }, { level: 0, max: 5 }, { level: 2.5, max: 5 }, 'high']) {
    const gbm = modelOptions(withModelFacts({ gbm: { what_it_does: 'x', flexibility, facts_reason: null } })).find((o) => o.id === 'gbm')!
    assert.equal(gbm.flexibility, null)
    assert.deepEqual(modelCardView(gbm, { kind: 'loading' }).flexibility, { kind: 'missing', word: 'Not known', detail: 'No reason given.' })
  }
})

test('ENG-892: the price of one variant comes from the quote per model, with its reason when null', () => {
  const perModel = [{ model: 'gbm', amount: 6.9, reason: null }, { model: 'ridge', amount: null, reason: 'not_for_this_draft' }]
  assert.deepEqual(modelCardPrice('gbm', quote({ perModel, perModelUnavailable: null }), 'ready'), { kind: 'value', value: '6.9 coins' })
  assert.deepEqual(modelCardPrice('ridge', quote({ perModel }), 'ready'), { kind: 'missing', word: 'Not calculated', detail: 'This model cannot run with this draft.' })
  // An older quote has no `per_model`: Being built in place.
  assert.deepEqual(modelCardPrice('gbm', quote({}), 'ready'), { kind: 'being-built' })
  // A signal test trains no model.
  assert.deepEqual(modelCardPrice('gbm', quote({ perModel: null, perModelUnavailable: 'no_model_trained' }), 'ready'), { kind: 'missing', word: 'Not calculated', detail: 'No model was trained in this run.' })
  // A model the quote does not list is not known, never 0.
  assert.equal(modelCardPrice('knn', quote({ perModel }), 'ready').kind, 'missing')
  // A quote on its way: the previous draft's figure is not shown as this one's.
  assert.deepEqual(modelCardPrice('gbm', quote({ perModel }), 'loading'), { kind: 'loading' })
  // A per_model that is not a list reads as not known, never a crash.
  assert.equal(modelCardPrice('gbm', quote({ perModel: {} as never }), 'ready').kind, 'missing')
  // No quote on screen: on its way, failed, or not asked for.
  assert.deepEqual(modelCardPrice('gbm', null, 'loading'), { kind: 'loading' })
  assert.deepEqual(modelCardPrice('gbm', null, 'failed'), { kind: 'missing', word: 'Not loaded', detail: 'The price did not load.' })
  assert.equal(modelCardPrice('gbm', null, 'idle').kind, 'missing')
})
