import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import * as JSXRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

// Renders the Lab frame primitives to markup; imports outside the file under test are
// stubbed or loaded from the real source, and an unlisted import fails the test.
function load(file, imports) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] } }, { filename: file })
  return exports
}

const cn = (...args) => args.flat().filter((a) => typeof a === 'string' && a).join(' ')
const Link = ({ href, children, ...rest }) => React.createElement('a', { href, ...rest }, children)
const Tag = ({ children, className }) => React.createElement('span', { className }, children)
const render = (type, props) => renderToStaticMarkup(React.createElement(type, props))

const react = { react: React, 'react/jsx-runtime': JSXRuntime }
const frame = load('lib/model-lab/frame.ts', {})
const availability = load('lib/model-lab/availability.ts', {})
const AvailTag = load('components/model-lab/frame/AvailTag.tsx', {
  ...react, '@/lib/model-lab/availability': availability, '@/lib/model-lab/frame': frame, '@/lib/utils': { cn }, '../ui': { Tag },
}).default
const FamilyMark = load('components/model-lab/frame/FamilyMark.tsx', {
  ...react, '@/lib/model-lab/frame': frame, '@/lib/utils': { cn },
}).default
const StepRail = load('components/model-lab/frame/StepRail.tsx', {
  ...react, 'next/link': Link, 'lucide-react': { Check: () => React.createElement('svg', { 'data-tick': '' }) }, '@/lib/utils': { cn },
}).default

test('StepRail marks the current step, ticks earlier ones, and renders links when steps have an address', () => {
  const steps = [
    { key: 'job', label: 'Job', href: '/lab/new/money?step=job', value: 'Beat a benchmark' },
    { key: 'stocks', label: 'Stocks', href: '/lab/new/money?step=stocks' },
    { key: 'target', label: 'Target', href: '/lab/new/money?step=target' },
  ]
  const html = render(StepRail, { steps, current: 'stocks' })
  assert.match(html, /<nav aria-label="Steps"/)
  assert.equal(html.match(/aria-current="step"/g)?.length, 1)
  assert.match(html, /<a href="\/lab\/new\/money\?step=stocks" aria-current="step"/)
  assert.equal(html.match(/<a href=/g)?.length, 3)
  assert.doesNotMatch(html, /<button/)
  // Only the step before the current one is done: one tick and one ", done".
  assert.equal(html.match(/data-tick/g)?.length, 1)
  assert.equal(html.match(/, done/g)?.length, 1)
  assert.match(html, /Beat a benchmark/)
})

test('StepRail without addresses renders native buttons, disabled until a handler is given', () => {
  const steps = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]
  const inert = render(StepRail, { steps, current: 'a' })
  assert.equal(inert.match(/<button type="button"/g)?.length, 2)
  assert.equal(inert.match(/disabled=""/g)?.length, 2)
  const live = render(StepRail, { steps, current: 'a', onSelect: () => {} })
  assert.doesNotMatch(live, /disabled=""/)
  assert.equal(live.match(/aria-current="step"/g)?.length, 1)
})

test('AvailTag draws each of the five tags once with its own ink shape and no action', () => {
  assert.equal(availability.AVAILABILITY_TAGS.length, 5)
  const shapes = []
  for (const tag of availability.AVAILABILITY_TAGS) {
    const html = render(AvailTag, { tag, reason: 'One line.' })
    assert.ok(html.includes(tag), tag)
    assert.doesNotMatch(html, /<(a|button)\b/, tag)
    assert.match(html, /title="One line\."/)
    assert.match(html, /<span class="sr-only">\. One line\.<\/span>/)
    assert.doesNotMatch(html, /var\(--(up|down|accent)\)/, tag)
    shapes.push(html.match(/data-shape="(\w+)"/)?.[1])
  }
  assert.deepEqual(shapes, ['dot', 'half', 'ring', 'diamond', 'square'])
})

test('FamilyMark puts the hue on the mark only and keeps the name in ink', () => {
  const html = render(FamilyMark, { family: 'Momentum' })
  assert.match(html, /data-family="momentum"/)
  assert.equal(html.match(/var\(--fam-momentum\)/g)?.length, 1)
  assert.match(html, /<span aria-hidden="true" title="Momentum"[^>]*style="border-color:var\(--fam-momentum\)"/)
  // The name sits outside the mark, in the primary ink class.
  assert.match(html, /^<span class="[^"]*text-content-primary/)
  assert.match(html, /<span class="min-w-0 truncate">Momentum<\/span>/)
  // A named child keeps the family for assistive technology; an unknown family is drawn in ink.
  const named = render(FamilyMark, { family: 'Volatility', shape: 'dot', children: 'Calm score' })
  assert.match(named, /data-family="calm"/)
  assert.match(named, /<span class="sr-only">Volatility: <\/span>Calm score/)
  assert.match(named, /style="background:var\(--fam-calm\)"/)
  // A named pair (Compare): A is ink, B the accent; the family's hue is not used.
  const a = render(FamilyMark, { family: 'Beat', tone: 'ink', children: 'A' })
  const b = render(FamilyMark, { family: 'Beat', tone: 'accent', children: 'B' })
  assert.match(a, /data-family="ink"[\s\S]*border-color:var\(--text\)/)
  assert.match(b, /data-family="accent"[\s\S]*border-color:var\(--color-accent\)/)
  const unknown = render(FamilyMark, { family: 'Macro' })
  assert.match(unknown, /data-family="ink"/)
  assert.doesNotMatch(unknown, /--fam-/)
})

/* ---------- Being built, a locked block at full size, the breadcrumb (FOUNDATION) ---------- */

const cssModule = new Proxy({}, { get: (_, key) => (typeof key === 'string' && key !== '__esModule' ? key : undefined) })
const beingBuilt = load('components/ui/BeingBuilt.tsx', { ...react, '@/lib/utils': { cn }, './BeingBuilt.module.css': cssModule })
const BeingBuilt = beingBuilt.default
const MissingValue = ({ reason }) => React.createElement('span', { 'data-missing-value': '' }, reason)
const BlockFrameModule = load('components/model-lab/frame/BlockFrame.tsx', {
  ...react, '@/lib/model-lab/frame': frame, '@/components/ui/MissingValue': MissingValue, '@/lib/utils': { cn }, './AvailTag': AvailTag,
})
const BlockFrame = BlockFrameModule.default
const ia = { LAB_TITLE: 'Model Lab', labHref: { home: () => '/lab' } }
const LabPathModule = load('components/model-lab/LabPath.tsx', { ...react, 'next/link': Link, 'lucide-react': { ChevronRight: () => React.createElement('svg') }, '@/lib/model-lab/ia': ia })

test('BeingBuilt keeps the element at its final size and names the board element it stands in for', () => {
  const chart = render(BeingBuilt, { size: 'chart', height: 220, label: 'Points ahead', element: 'run.equity', children: 'Each day’s lead over SPY, as one line.' })
  assert.match(chart, /data-being-built="run\.equity"/)
  assert.match(chart, /data-board-element="run\.equity"/)
  assert.match(chart, /data-size="chart"/)
  assert.match(chart, /style="--being-built-height:220px"/)
  assert.match(chart, /<h3 class="label">Points ahead<\/h3>/)
  assert.match(chart, />Being built</)
  // The ticker pages' use renders as before: no element, no fixed height.
  const ticker = render(BeingBuilt, { size: 'inline', children: 'Net cash is being added.' })
  assert.match(ticker, /data-being-built="true"/)
  assert.doesNotMatch(ticker, /data-board-element|data-fixed-height|style=/)
  const rail = render(BeingBuilt, { size: 'rail', label: 'Kept models', headingLevel: 'h2', children: 'The models you kept.' })
  assert.match(rail, /data-size="rail"/)
  assert.match(rail, /<h2/)
})

test('BeingBuiltCell and BeingBuiltHead hold a table column or a per-row chart at its size', () => {
  const cell = render(beingBuilt.BeingBuiltCell, { subject: 'Runs', width: 208, height: 28, element: 'home.run-strip' })
  assert.match(cell, /style="width:208px;height:28px"/)
  assert.match(cell, /data-board-element="home\.run-strip"/)
  assert.match(cell, /<span class="sr-only">Runs: <\/span><span class="badge" data-being-built-badge="true">Being built<\/span>/)
  const head = render(beingBuilt.BeingBuiltHead, { children: 'Luck range' })
  assert.match(head, /<span>Luck range<\/span><span class="badge"/)
})

test('a locked block is drawn at full size: label, rows without values, one Locked · plan tag, its reason', () => {
  const secret = 'SECRET-0.88'
  const html = render(BlockFrame, {
    title: 'Could it be luck?', state: 'locked', reason: 'Shown on the internal research plan only.', plan: 'internal',
    structure: { rows: ['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds', 'Placebo'] },
    aside: React.createElement('a', { href: '/x' }, 'Open'),
    children: React.createElement('span', null, secret),
  })
  assert.ok(!html.includes(secret), 'the content of a locked block never renders')
  assert.doesNotMatch(html, /href="\/x"/, 'no action on a locked block')
  assert.match(html, /data-block-state="locked"/)
  // One tag only, as on the board; the plan is named by the reason, never by a second label.
  assert.equal(html.match(/Locked · plan/g)?.length, 1)
  assert.match(html, /data-locked-plan="internal"/)
  assert.doesNotMatch(html, /Internal plan/)
  assert.equal(html.match(/data-locked-row=""/g)?.length, 5)
  assert.equal(html.match(/data-locked-slot=""/g)?.length, 5)
  for (const row of ['Sharpe above chance', 'Placebo']) assert.ok(html.includes(row), row)
  assert.equal(html.match(/Shown on the internal research plan only\./g)?.length, 1)
  // No digits anywhere in the locked body: its slots are shapes, never figures.
  const body = html.slice(html.indexOf('data-locked-body'))
  assert.doesNotMatch(body.replace(/<[^>]+>/g, ''), /\d/)
  // Without a known shape: one plain slot at the block's height, never unnamed rows; a chart keeps its height.
  const plain = render(BlockFrame, { title: 'X', state: 'locked', reason: 'Shown on the Pro plan and above.', plan: 'pro' })
  assert.equal(plain.match(/data-locked-row=""/g), null)
  assert.match(plain, /style="height:160px" data-locked-slot-block=""/)
  assert.match(plain, /Shown on the Pro plan and above\./)
  assert.match(render(BlockFrame, { title: 'Checks', state: 'locked', structure: { slotHeight: 288 } }), /style="height:288px" data-locked-slot-block=""/)
  // Without a reason, the plan's name stands in its place.
  assert.match(render(BlockFrame, { title: 'X', state: 'locked', plan: 'pro' }), /Values shown on the Pro plan\./)
  assert.match(render(BlockFrame, { title: 'Range', state: 'locked', structure: { chartHeight: 160 } }), /style="height:160px" data-locked-chart=""/)
})

test('LabPath roots every Lab breadcrumb at "Model Lab"; the eyebrow is plain text', () => {
  const path = render(LabPathModule.default, { steps: [{ label: 'Recent winners', href: '/lab/theses/t1' }, { label: 'Dec 4 run' }] })
  assert.match(path, /<nav aria-label="Path"/)
  assert.match(path, /<a href="\/lab"[^>]*>Model Lab<\/a>/)
  assert.match(path, /<a href="\/lab\/theses\/t1"[^>]*>Recent winners<\/a>/)
  assert.match(path, /<span aria-current="page" class="block min-w-0 truncate">Dec 4 run<\/span>/)
  // Steps are parted by "/", as on every board; no chevron.
  assert.equal(path.match(/<span aria-hidden="true" class="shrink-0">\/<\/span>/g)?.length, 2)
  assert.doesNotMatch(path, /<svg/)
  // A long step ends in an ellipsis: the text itself is a block that truncates, not an inline-flex wrapper.
  assert.match(path, /<a href="\/lab\/theses\/t1" class="block min-h-6 min-w-0 truncate/)
  const eyebrow = render(LabPathModule.LabEyebrow, {})
  assert.equal(eyebrow, '<p class="text-caption text-content-secondary" data-lab-eyebrow="">Model Lab</p>')
  // Off the home (Models), the eyebrow is the way back to the Lab home.
  assert.match(render(LabPathModule.LabEyebrow, { href: '/lab' }), /<p class="text-caption text-content-secondary" data-lab-eyebrow=""><a href="\/lab"[^>]*>Model Lab<\/a><\/p>/)
})

// The composer's wait-over region, with the phase it holds seeded so each step of a wait can be rendered.
function loadWaitOver(seed, set = () => {}) {
  return load('components/model-lab/composer/WaitOver.tsx', {
    react: { ...React, useState: (initial) => [seed ?? initial, set] },
    'react/jsx-runtime': JSXRuntime,
    '@/lib/state-copy': { COMPOSER_WAIT_COPY: { over: 'You can try again now.' } },
  })
}

test('WaitOver is an empty live region until a counted wait ends, then holds one sentence once', () => {
  const empty = '<span role="status" aria-atomic="true" class="sr-only" data-wait-over=""></span>'
  const said = '<span role="status" aria-atomic="true" class="sr-only" data-wait-over="">You can try again now.</span>'
  const { default: WaitOver, nextWaitPhase, waitOverText } = loadWaitOver()

  // No wait was asked for: the region is there, and silent.
  assert.equal(render(WaitOver, { left: 0 }), empty)
  // Counting down: still silent on every tick, so the seconds are never read out.
  for (const left of [30, 2, 1]) assert.equal(render(loadWaitOver('waiting').default, { left }), empty)

  // The tick that reaches zero puts the sentence in, and records that it was said.
  const moves = []
  assert.equal(render(loadWaitOver('waiting', (phase) => moves.push(phase)).default, { left: 0 }), said)
  assert.deepEqual(moves, ['over'])
  // Later renders at zero change nothing, so nothing is announced twice.
  const again = []
  assert.equal(render(loadWaitOver('over', (phase) => again.push(phase)).default, { left: 0 }), said)
  assert.deepEqual(again, [])
  // A new wait empties the region, so its own end is announced in turn.
  assert.equal(render(loadWaitOver('over').default, { left: 30 }), empty)

  // The whole of one wait, tick by tick: exactly one change of text.
  let phase = 'idle'
  const texts = []
  for (const left of [0, 30, 29, 1, 0, 0, 0]) {
    phase = nextWaitPhase(phase, left)
    texts.push(waitOverText(phase))
  }
  assert.deepEqual(texts, ['', '', '', '', 'You can try again now.', 'You can try again now.', 'You can try again now.'])
  // Nothing here can take focus: no tabindex, no control.
  assert.doesNotMatch(said, /tabindex|<button|<a /)
})

test('the wait-over sentence comes from the copy catalog', () => {
  const source = readFileSync('lib/state-copy.ts', 'utf8')
  assert.match(source, /COMPOSER_WAIT_COPY = \{\n {2}over: 'You can try again now\.',\n\} as const/)
})

/* ---------- the periods of a run (ENG-1570) ---------- */

const missingValue = load('lib/missing-value.ts', {})
const Missing = ({ reason, detail, subject }) => React.createElement('b', { 'data-mark': subject }, `${reason}. ${detail ?? ''}`)
const { FoldPairs, FoldTable, BaseRates } = load('components/model-lab/run/Prediction.tsx', {
  ...react, '@/components/ui/MissingValue': { default: Missing, __esModule: true }, '@/lib/format-date': { formatDayRange: (a, b) => `${a} to ${b}` }, '@/lib/missing-value': missingValue,
  '@/lib/model-lab/input-words': load('lib/model-lab/input-words.ts', { './feature-lab': { isFeatureId: () => true } }),
  '@/lib/model-lab/results-view': {}, '@/lib/model-lab/test-periods': load('lib/model-lab/test-periods.ts', { '../missing-value': missingValue }), '@/lib/utils': { cn },
  './charts': { INK_BAR: null, OUTLINE_BAR: null, Legend: () => null },
})
const pair = (metricName, inSample, outOfSample) => ({ metricName, inSample, outOfSample, gap: outOfSample === null ? null : inSample - outOfSample })
const fold = (foldIndex, patch) => ({
  foldIndex, trainStart: '2024-01-02', trainEnd: '2024-12-20', testStart: '2025-01-02', testEnd: '2025-01-31', status: 'completed', reason: null, trainRows: 900, testRows: 60,
  baseRateInSample: 0.541, baseRateOutOfSample: 0.512, metrics: [pair('accuracy', 0.561, 0.523), pair('roc_auc', 0.611, 0.529)], ...patch,
})
const SCORED = fold(0, {})
const marks = (html) => [...html.matchAll(/<b data-mark="([^"]*)">([^<]*)<\/b>/g)].map((m) => [m[1], m[2]])

test('a period that failed after it was scored is not drawn as a scored one', () => {
  const failed = fold(1, { status: 'failed', reason: 'step_after_learning_failed', metrics: [pair('accuracy', 0.991, 0.111), pair('roc_auc', 0.997, 0.113)], baseRateInSample: 0.777, baseRateOutOfSample: 0.222 })
  const why = 'Not scored. A step after the learning failed.'
  const alone = render(FoldPairs, { folds: [SCORED] })
  const chart = render(FoldPairs, { folds: [SCORED, failed] })
  assert.deepEqual(marks(chart), [['Fold 2 score', why]])
  // It has no part in the scale: the scored period is drawn where it was without it.
  const score = (html) => html.slice(html.indexOf('aria-label="Fold 1: 0.'), html.indexOf('data-gap'))
  assert.ok(score(alone).includes('left:'))
  assert.equal(score(chart), score(alone))
  const table = render(FoldTable, { folds: [SCORED, failed] })
  assert.deepEqual(marks(table), [['Fold 2 scores', why]])
  assert.equal(table.match(/data-fold-not-scored="1"/g)?.length, 1)
  assert.equal(table.match(/<tr/g)?.length, 1 + 3 + 1)
  assert.deepEqual(marks(render(BaseRates, { folds: [SCORED, failed] })), [['Fold 2 base rate', why]])
  for (const html of [chart, table, render(BaseRates, { folds: [SCORED, failed] })]) assert.doesNotMatch(html, /0\.99|0\.11|0\.78|0\.777|0\.22/)
})

test('a period whose outcomes are still to come keeps its numbers in sample and says why the others are missing', () => {
  // As the engine stores it: every in-sample number, and none out of sample.
  const pending = fold(1, { reason: 'no_outcomes_yet', testRows: 0, metrics: [pair('accuracy', 0.562, null), pair('roc_auc', 0.602, null)], baseRateOutOfSample: null })
  const why = 'Not calculated. No outcome has happened yet on its test days.'
  assert.deepEqual(marks(render(FoldPairs, { folds: [SCORED, pending] })), [['Fold 2 score', why]])
  const table = render(FoldTable, { folds: [SCORED, pending] })
  assert.deepEqual(marks(table), [['Fold 2 scores out of sample', why]])
  assert.match(table, /<td rowSpan="3" colSpan="2"[^>]*data-fold-pending="1"/)
  for (const kept of ['0.562', '0.602', '0.541', '900 / 0']) assert.ok(table.includes(kept), kept)
  const rates = render(BaseRates, { folds: [SCORED, pending] })
  assert.deepEqual(marks(rates), [['Fold 2 base rate out of sample', why]])
  assert.match(rates, /0\.54 → <b/)
  // An older backend gives no reason: each missing number says it was not recorded, as before.
  const older = render(FoldTable, { folds: [{ ...pending, reason: undefined }] })
  assert.deepEqual(marks(older).map(([, word]) => word), ['Not recorded. ', 'Not calculated. ', 'Not recorded. ', 'Not calculated. ', 'Not recorded. '])
})

// The Feature Lab catalogue's words around its table, read through the real readers from the engine's fixtures.
const contract = load('lib/model-lab/contract.ts', {})
const stats = load('lib/model-lab/feature-stats.ts', { './contract': contract, './feature-use': { USE_LOCKED_REASON: '' } })
const nothing = () => null
const catalogue = load('components/model-lab/features/CatalogueParts.tsx', {
  ...react, 'next/link': Link, 'lucide-react': { ChevronRight: nothing }, '@/components/ui/BeingBuilt': { default: nothing, BeingBuiltCell: nothing },
  '@/components/ui/MissingValue': nothing, '@/lib/model-lab/board-elements': { boardElement: (id) => ({ 'data-board-element': id }) },
  '@/lib/format-date': { formatMonth: (day) => day }, '@/lib/model-lab/feature-catalogue': load('lib/model-lab/feature-catalogue.ts', { './feature-stats': stats }),
  '@/lib/model-lab/feature-lab': {}, '@/lib/model-lab/ia': {}, '@/lib/model-lab/input-words': load('lib/model-lab/input-words.ts', { './feature-lab': {} }),
  '@/lib/missing-value': { MISSING_REASON: {} }, '@/lib/utils': { cn }, '@/lib/model-lab/phone-fold': {}, './FeatureLabParts': {},
})
const words = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1').trim()
const evidence = () => structuredClone(load('lib/model-lab/fixtures/feature-evidence.ts', {}).FEATURE_EVIDENCE_SYNTHETIC)
const mapFixture = () => structuredClone(load('lib/model-lab/fixtures/feature-map.ts', {}).FEATURE_MAP_SYNTHETIC)

test('what cannot be told apart is the groups of one family, with the bound inside families and never the whole table\'s', () => {
  const served = evidence()
  assert.notEqual(served.shrinkage.within_family_spread.upper_bound.toFixed(3), served.shrinkage.total_spread.upper_bound.toFixed(3))
  assert.equal(render(catalogue.ToldApart, { table: stats.parseFeatureEvidence(served).shrinkage }), '')
  served.shrinkage.within_family_cannot_be_told_apart = true
  served.shrinkage.within_family_spread.upper_bound = 0.0112
  assert.equal(words(render(catalogue.ToldApart, { table: stats.parseFeatureEvidence(served).shrinkage })),
    'Groups of the same family cannot be told apart: the spread between them is below 0.011 (90% bound, all families taken together). All groups together −0.003.')
})

test('the key to the link chart says what the range covers, and what "Stands apart" risks only when a row has the mark', () => {
  const key = (marked) => words(render(catalogue.LinkKey, { shifts: null, horizon: 21, marked }))
  assert.match(key(false), /^Corrected, range about 80–90%, less for the strongest and the marked groups Measured/)
  assert.doesNotMatch(key(false), /Stands apart|chance/i)
  assert.match(key(true), /Stands apart Chance alone marks a group in at most about 1 table of 10/)
})

test('the trust line names the prices the map reads in words, and one without words as served', () => {
  const read = (change = () => {}) => {
    const served = mapFixture()
    change(served)
    return stats.parseFeatureMap(served)
  }
  const html = render(catalogue.TrustLine, { map: read() })
  assert.ok(words(html).includes('Adjusted close · Rank by money traded · Share volume'))
  assert.doesNotMatch(html, /cs_rank_traded_value_20/)
  // The list of names wraps: a tile that cuts it would hide the prices after the first.
  const tile = html.match(/<span class="([^"]*)">Adjusted close · /)
  assert.ok(tile)
  assert.doesNotMatch(tile[1], /truncate|nowrap/)
  const other = read((m) => { m.price_reads[0].column = 'open_price' })
  assert.ok(words(render(catalogue.TrustLine, { map: other })).includes('open_price'))
})

/* ---------- the days of a hold-out on a model's card (ENG-1514) ---------- */

const { HoldOutLog } = load('components/model-lab/models/ModelCardView.tsx', {
  ...react, 'next/link': { default: Link, __esModule: true }, '@/components/ui/MissingValue': { default: Missing, __esModule: true },
  '@/components/model-lab/ui': {}, '@/components/model-lab/run/Checks': {}, '@/components/model-lab/run/TestPeriods': {}, '@/lib/format-date': load('lib/format-date.ts', {}),
  '@/lib/model-lab/counted-days': load('lib/model-lab/counted-days.ts', { './test-periods': load('lib/model-lab/test-periods.ts', { '../missing-value': missingValue }) }),
  '@/lib/model-lab/guards': {}, '@/lib/model-lab/check-policy': {}, '@/lib/model-lab/ia': {}, '@/lib/model-lab/params': {}, '@/lib/model-lab/results-view': { periodsView: () => null },
  '@/lib/model-lab/models': { HOLDOUT_STATUS_WORD: { sealed: 'Sealed', opened: 'Opened' } }, '@/lib/model-lab/results': {},
})

test('a model whose hold-out did not record its days says so, with a count or without one', () => {
  const daysOf = (results, status = 'opened') => {
    const html = render(HoldOutLog, { h: { status, from: '2025-12-01', to: '2026-11-30', opened: null, results } })
    return html.slice(html.indexOf('Days counted</dt>')).replace(/^.*?<dd[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  }
  const unrecorded = { version: 1, sessions: null, counted: null, countedWithoutPrediction: null, afterLastPeriod: null, noPrediction: null }
  const why = 'This run did not record how many trading days its hold-out has, nor which were left out. Returns into the first sessions are not counted.'
  assert.equal(daysOf({ tradingDays: 243, days: unrecorded }), `243 ${why}`)
  assert.equal(daysOf({ tradingDays: null, days: unrecorded }), `Not recorded. ${why}`)
  // An older backend does not say whether the run recorded them: the count alone.
  assert.equal(daysOf({ tradingDays: 243 }), '243')
  assert.match(daysOf(null, 'sealed'), /^Sealed\./)
})
