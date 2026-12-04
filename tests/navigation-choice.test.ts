import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { MIN_CHOICES, offersChoice } from '../lib/choice'
import { ADMIN_REVIEW_SERVED, LAB_NAV, labHref, labNavItems } from '../lib/model-lab/ia'

// Compiled into .test-build/tests, so the sources are two levels up.
const source = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8')

test('a control with fewer than two options offers no choice (design-system.md, "Navigation")', () => {
  assert.equal(MIN_CHOICES, 2)
  assert.equal(offersChoice([]), false)
  assert.equal(offersChoice(['theses']), false)
  assert.equal(offersChoice(['theses', 'review']), true)
  assert.equal(offersChoice(['guided', 'advanced', 'lab']), true)
})

test('the Model Lab tab row lists Theses and Models for a reader, and Review too for an admin once served', () => {
  const reader = labNavItems(false)
  assert.deepEqual(reader.map((i) => i.label), [LAB_NAV.theses, LAB_NAV.models])
  assert.equal(offersChoice(reader), true)

  const admin = labNavItems(true)
  assert.deepEqual(admin.map((i) => i.label), ADMIN_REVIEW_SERVED ? [LAB_NAV.theses, LAB_NAV.models, LAB_NAV.review] : [LAB_NAV.theses, LAB_NAV.models])
  // Each path lights exactly the collection it belongs to; panels light none.
  const lit = (path: string) => admin.filter((i) => i.match(path)).map((i) => i.label)
  assert.deepEqual(lit(labHref.home()), [LAB_NAV.theses])
  assert.deepEqual(lit(`${labHref.home()}/theses/x`), [LAB_NAV.theses])
  assert.deepEqual(lit(labHref.models()), [LAB_NAV.models])
  assert.deepEqual(lit(labHref.model('x-v001')), [LAB_NAV.models])
  if (ADMIN_REVIEW_SERVED) {
    assert.deepEqual(lit(labHref.review()), [LAB_NAV.review])
    assert.deepEqual(lit(labHref.candidate('x')), [LAB_NAV.review])
  }
  assert.deepEqual(lit(labHref.panels()), [])
})

test('a one-item tab row or segmented control renders nothing', () => {
  // Both components ask offersChoice before drawing anything and draw nothing without a choice.
  for (const file of ['components/model-lab/LabNav.tsx', 'components/ui/SegmentedControl.tsx']) {
    const code = source(file)
    assert.match(code, /import \{ offersChoice \} from '@\/lib\/choice'/, `${file} imports the rule`)
    assert.match(code, /if \(!offersChoice\((items|options)\)\) return null/, `${file} returns nothing without a choice`)
  }
  // The Lab frame has no bar of its own: the tab row is LabNav, and the detail switch
  // and New thesis live on the pages, beside what they change (FV-29).
  const layout = source('app/(app)/lab/layout.tsx')
  assert.doesNotMatch(layout, /<DepthSwitch|<Allowance|>New thesis</)
})
