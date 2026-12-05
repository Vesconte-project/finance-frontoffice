import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { MIN_CHOICES, offersChoice } from '../lib/choice'
import { ADMIN_REVIEW_SERVED, labEntries } from '../lib/model-lab/ia'

// Compiled into .test-build/tests, so the sources are two levels up.
const source = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8')

test('a control with fewer than two options offers no choice (design-system.md, "Navigation")', () => {
  assert.equal(MIN_CHOICES, 2)
  assert.equal(offersChoice([]), false)
  assert.equal(offersChoice(['theses']), false)
  assert.equal(offersChoice(['theses', 'review']), true)
  assert.equal(offersChoice(['guided', 'advanced', 'lab']), true)
})

test('the Model Lab has no places row: each place is reached from where the boards link it (FV-32)', () => {
  // The row that listed Lab home, Runs, New thesis, Feature Lab and Models is gone (round-3 HomeMap).
  assert.doesNotMatch(source('app/(app)/lab/layout.tsx'), /LabNav|<nav\b/)
  const reader = labEntries(false)
  assert.deepEqual(reader.map((e) => e.from), [['header'], ['lab-home'], ['lab-home'], ['lab-home'], ['lab-home', 'composer']])
  // Review is an admin's link on the Lab home, once served; a reader never sees it.
  assert.equal(reader.some((e) => e.place === 'review'), false)
  assert.equal(labEntries(true).some((e) => e.place === 'review' && e.adminOnly === true && e.from.includes('lab-home')), ADMIN_REVIEW_SERVED)
})

test('a one-item tab row or segmented control renders nothing', () => {
  // Both components ask offersChoice before drawing anything and draw nothing without a choice.
  for (const file of ['components/model-lab/frame/LabTabs.tsx', 'components/ui/SegmentedControl.tsx']) {
    const code = source(file)
    assert.match(code, /import \{ offersChoice \} from '@\/lib\/choice'/, `${file} imports the rule`)
    assert.match(code, /if \(!offersChoice\((items|options)\)\) return null/, `${file} returns nothing without a choice`)
  }
  // The Lab frame has no bar and no row of its own: a page's tab row is LabTabs, and the
  // detail switch and New thesis live on the pages, beside what they change (FV-29, FV-32).
  const layout = source('app/(app)/lab/layout.tsx')
  assert.doesNotMatch(layout, /<DepthSwitch|<Allowance|>New thesis</)
})
