import assert from 'node:assert/strict'
import test from 'node:test'
import { availability, AVAILABILITY_TAGS } from '../lib/model-lab/availability'
import { AVAIL_SHAPE, BLOCK_STATE_WORD, BLOCK_STATES, FAMILY_HUES, familyColor, familyHue } from '../lib/model-lab/frame'
import { LAB_BASE, LAB_NAV, PLACE_BUILT, labHref, labNavFor, labNavItems } from '../lib/model-lab/ia'
import { offersChoice } from '../lib/choice'
import { readRepoFile } from './copy-scan'

/* ---------- availability: one mapping (N-decisions §9) ---------- */

const pro = { plan: 'pro' as const }
const tag = (state: string) => availability({ state, reason: 'One line.' }, pro)?.tag ?? null

test('the capabilities states map to the five tags, each once', () => {
  // The words the capabilities route serves (BE-A: available, not_yet, needs_data, needs_decision, locked_plan).
  assert.deepEqual(
    ['available', 'not_yet', 'needs_data', 'needs_decision', 'locked_plan'].map(tag),
    ['Available', 'Not yet', 'Needs data', 'Needs a decision', 'Locked · plan']
  )
  // The compiler's older words read the same.
  assert.equal(tag('not_available'), 'Not yet')
  assert.equal(tag('needs_engine'), 'Not yet')
  assert.equal(tag('internal_plan_required'), 'Locked · plan')
  // Retired, preview and unknown words are not shown.
  for (const state of ['retired', 'preview', 'something_new', '']) assert.equal(tag(state), null, state)
})

test('only an available entry is selectable, a tag keeps its reason, and Locked · plan never offers an upgrade', () => {
  const locked = availability({ state: 'locked_plan', reason: 'Statistics are on the internal plan.' }, pro)!
  assert.equal(locked.selectable, false)
  assert.equal(locked.upgrade, false)
  assert.equal(locked.reason, 'Statistics are on the internal plan.')
  assert.equal(availability({ state: 'available' }, pro)?.selectable, true)
  // An available entry whose plans leave the viewer out is locked by the plan.
  assert.equal(availability({ state: 'available', plans: ['free'] }, pro)?.tag, 'Locked · plan')
  // A reason other than the plan keeps its own tag.
  assert.equal(availability({ state: 'needs_data', plans: ['free'] }, pro)?.tag, 'Needs data')
})

test('every tag has its own ink shape, as on the round-3 boards', () => {
  assert.deepEqual(Object.keys(AVAIL_SHAPE).sort(), [...AVAILABILITY_TAGS].sort())
  assert.deepEqual(AVAILABILITY_TAGS.map((t) => AVAIL_SHAPE[t]), ['dot', 'half', 'ring', 'diamond', 'square'])
  // Rendered markup (ink only, no action) is checked in tests/model-lab-frame-render.test.mjs.
})

/* ---------- family hues (design-system.md scoped exception; FV-35) ---------- */

test('each family maps to one hue token in both themes, and an unknown family is drawn in ink', () => {
  assert.equal(familyHue('Momentum'), 'momentum')
  assert.equal(familyHue('Volatility'), 'calm')
  assert.equal(familyHue('Liquidity'), 'volume')
  assert.equal(familyHue(' value '), 'value')
  assert.equal(familyHue('Macro'), null)
  assert.equal(familyColor('Quality'), 'var(--fam-quality)')
  assert.equal(familyColor('Macro'), 'var(--text-small)')
  const css = readRepoFile('app/globals.css')
  for (const hue of FAMILY_HUES) {
    // One light value on :root, and the dark value under the system preference and the override.
    assert.equal(css.match(new RegExp(`--fam-${hue}: #[0-9A-F]{6};`, 'g'))?.length, 3, hue)
  }
  assert.match(readRepoFile('docs/design/design-system.md'), /Scoped exception — Model Lab family hues/)
})

/* ---------- block states ---------- */

test('a block has four states, and locked never renders its content or an upgrade', () => {
  assert.deepEqual([...BLOCK_STATES], ['ok', 'not_applicable', 'not_evaluated', 'locked'])
  assert.deepEqual(BLOCK_STATE_WORD, { not_applicable: 'Does not apply', not_evaluated: 'Not evaluated', locked: 'Locked · plan' })
  const source = readRepoFile('components/model-lab/frame/BlockFrame.tsx')
  assert.match(source, /state === 'ok' \? \(\s*children/)
  assert.doesNotMatch(source, /Upgrade|See plans/)
})

/* ---------- information architecture (round-3 HomeMap) ---------- */

test('the Lab nav lists only built places, and Review for an admin; every Lab page lights at most one', () => {
  // Runs (FO-5) and the Feature Lab (FO-8) are built.
  assert.equal(PLACE_BUILT.runs, true)
  assert.equal(PLACE_BUILT.features, true)
  const reader = labNavItems(false)
  assert.deepEqual(reader.map((i) => i.label), [LAB_NAV.home, LAB_NAV.runs, LAB_NAV.newThesis, LAB_NAV.features, LAB_NAV.models])
  assert.deepEqual(reader.map((i) => i.href), [LAB_BASE, '/lab/runs', '/lab/new', '/lab/features', '/lab/models'])
  assert.ok(offersChoice(reader))
  const admin = labNavItems(true)
  assert.deepEqual(admin.map((i) => i.label), [...reader.map((i) => i.label), LAB_NAV.review])
  // Every listed place is built.
  for (const item of admin) assert.equal(PLACE_BUILT[item.place], true, item.label)

  const lit = (path: string) => admin.filter((i) => i.match(path)).map((i) => i.label)
  const cases: [string, string][] = [
    [labHref.home(), LAB_NAV.home],
    [labHref.newThesis(), LAB_NAV.newThesis],
    [labHref.features(), LAB_NAV.features],
    [labHref.feature('ret_20d'), LAB_NAV.features],
    [labHref.featureSets(), LAB_NAV.features],
    [labHref.models(), LAB_NAV.models],
    [labHref.model('x-v001'), LAB_NAV.models],
    [labHref.panels(), LAB_NAV.models],
    [labHref.panel('p1'), LAB_NAV.models],
    [labHref.review(), LAB_NAV.review],
    [labHref.candidate('c1'), LAB_NAV.review],
    [labHref.runs(), LAB_NAV.runs],
    [labHref.run('t1'), LAB_NAV.runs],
    [labHref.thesis('x'), LAB_NAV.runs],
  ]
  for (const [path, label] of cases) assert.deepEqual(lit(path), [label], path)
  // Look-alike paths light nothing in the nav.
  for (const path of ['/lab/runsx', '/lab/featuresx']) assert.deepEqual(lit(path), [], path)
  // Every place name fits the title budget (four words).
  for (const item of admin) assert.ok(item.label.split(/\s+/).length <= 4, item.label)
})

test('the Lab home does not repeat New thesis in the nav line: it is the title action there', () => {
  assert.deepEqual(labNavFor(false, LAB_BASE).map((i) => i.label), [LAB_NAV.home, LAB_NAV.runs, LAB_NAV.features, LAB_NAV.models])
  assert.deepEqual(labNavFor(false, labHref.models()).map((i) => i.label), [LAB_NAV.home, LAB_NAV.runs, LAB_NAV.newThesis, LAB_NAV.features, LAB_NAV.models])
  // With every optional place gone fewer than two remain, and the row would not render.
  assert.ok(offersChoice(labNavFor(false, LAB_BASE)))
})

test('the new places exist as pages that say honestly they are not built yet', () => {
  // Runs (FO-5) says it only while the platform answers 404 (tests/model-lab-home-runs.test.ts); the Feature Lab only when capabilities are not served (FO-8).
  for (const [file, id] of [['components/model-lab/features/FeatureLabParts.tsx', 'lab.features.unpublished']]) {
    const source = readRepoFile(file)
    assert.match(source, new RegExp(`StatePrompt id="${id.replace(/\./g, '\\.')}"`), file)
  }
  for (const file of ['app/(app)/lab/runs/page.tsx', 'app/(app)/lab/features/page.tsx']) assert.match(readRepoFile(file), /<PageFrame/, file)
})
