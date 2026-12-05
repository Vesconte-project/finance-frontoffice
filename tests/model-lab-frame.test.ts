import assert from 'node:assert/strict'
import test from 'node:test'
import { availability, AVAILABILITY_TAGS } from '../lib/model-lab/availability'
import { AVAIL_SHAPE, BLOCK_STATE_WORD, BLOCK_STATES, FAMILY_HUES, LOCKED_STRUCTURE, familyColor, familyHue, planName } from '../lib/model-lab/frame'
import { ADMIN_REVIEW_SERVED, LAB_BASE, LAB_NAV, LAB_TITLE, PLACE_BUILT, labEntries, labHref, type LabPlace } from '../lib/model-lab/ia'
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
  // A locked block keeps its board shape (FV-37): the luck block's rows, never values; the plan in the reader's words.
  assert.deepEqual(LOCKED_STRUCTURE['honesty.chance_line'], { rows: ['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds', 'Placebo'] })
  assert.equal(planName('internal'), 'Internal plan')
  assert.equal(planName('pro'), 'Pro plan')
  assert.equal(planName('gold'), null)
  assert.equal(planName(null), null)
})

/* ---------- information architecture (round-3 HomeMap: no Lab-wide tab row, FV-32) ---------- */

test('every built Lab place has a way in, without a Lab-wide row; Review only for an admin', () => {
  // Runs (FO-5) and the Feature Lab (FO-8) are built.
  assert.equal(PLACE_BUILT.runs, true)
  assert.equal(PLACE_BUILT.features, true)
  const reader = labEntries(false)
  assert.deepEqual(reader.map((e) => [e.place, e.href, e.from]), [
    ['home', LAB_BASE, ['header']],
    ['runs', '/lab/runs', ['lab-home']],
    ['newThesis', '/lab/new', ['lab-home']],
    ['models', '/lab/models', ['lab-home']],
    // HomeMap lists the Feature Lab among the home's destinations; the composer's Features step links it too.
    ['features', '/lab/features', ['lab-home', 'composer']],
  ])
  const admin = labEntries(true)
  assert.deepEqual(admin.map((e) => e.place), ADMIN_REVIEW_SERVED ? [...reader.map((e) => e.place), 'review'] : reader.map((e) => e.place))
  // Every built place has exactly one way in for an admin; none is listed twice.
  const built = (Object.keys(PLACE_BUILT) as LabPlace[]).filter((p) => PLACE_BUILT[p] && (p !== 'review' || ADMIN_REVIEW_SERVED))
  assert.deepEqual([...admin.map((e) => e.place)].sort(), [...built].sort())
  // Place names fit the title budget (four words), as page titles and breadcrumb steps.
  for (const label of Object.values(LAB_NAV)) assert.ok(label.split(/\s+/).length <= 4, label)
  assert.equal(LAB_TITLE, 'Model Lab')
  assert.equal(labHref.review(), '/lab/review')
})

test('the Lab layout draws no row of places: each page opens with its eyebrow or breadcrumb', () => {
  const layout = readRepoFile('app/(app)/lab/layout.tsx')
  assert.doesNotMatch(layout, /LabNav|<nav\b|<Tabs\b|LabTabs/)
  // The breadcrumb's root is "Model Lab", the way back to the Lab home; PageFrame without a path draws the eyebrow.
  assert.match(readRepoFile('components/model-lab/LabPath.tsx'), /root = \{ label: LAB_TITLE, href: labHref\.home\(\) \}/)
  assert.match(readRepoFile('components/model-lab/frame/PageFrame.tsx'), /path \? <LabPath root=\{path\.root\} steps=\{path\.steps\} \/> : <LabEyebrow href=\{labHref\.home\(\)\} \/>/)
})

test('the new places exist as pages that say honestly they are not built yet', () => {
  // Runs (FO-5) says it only while the platform answers 404 (tests/model-lab-home-runs.test.ts); the Feature Lab only when capabilities are not served (FO-8).
  for (const [file, id] of [['components/model-lab/features/FeatureLabParts.tsx', 'lab.features.unpublished']]) {
    const source = readRepoFile(file)
    assert.match(source, new RegExp(`StatePrompt id="${id.replace(/\./g, '\\.')}"`), file)
  }
  for (const file of ['app/(app)/lab/runs/page.tsx', 'app/(app)/lab/features/page.tsx']) assert.match(readRepoFile(file), /<PageFrame/, file)
})
