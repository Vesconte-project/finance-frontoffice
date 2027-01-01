import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { MIN_CHOICES, offersChoice, stepChoice } from '../lib/choice'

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
  // Review is an admin's link on the Lab home; a reader never sees it.
  assert.match(source('app/(app)/lab/page.tsx'), /\{admin \? \(\s*<Link href=\{labHref\.review\(\)\}/)
})

test('a key selects the option it reaches, round the ends and past the disabled ones', () => {
  const KEYS = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'] as const
  const from = (selected: number, isDisabled?: (index: number) => boolean) =>
    // The focus does not decide while an option is selected, wherever it is.
    KEYS.map((key) => [0, 1, 2, -1].map((focused) => stepChoice(key, { count: 3, selected, focused, isDisabled })))
      .map(([first, ...rest]) => {
        for (const other of rest) assert.deepEqual(other, first)
        return `${first!.index}${first!.select ? ' selected' : ''}`
      })
  assert.deepEqual(from(0), ['1 selected', '1 selected', '2 selected', '2 selected', '0', '2 selected'])
  assert.deepEqual(from(1), ['2 selected', '2 selected', '0 selected', '0 selected', '0 selected', '2 selected'])
  assert.deepEqual(from(2), ['0 selected', '0 selected', '1 selected', '1 selected', '0 selected', '2'])
  assert.deepEqual(from(0, (index) => index === 1), ['2 selected', '2 selected', '2 selected', '2 selected', '0', '2 selected'])
  assert.deepEqual(from(1, (index) => index !== 1), Array(6).fill('1'))
  assert.equal(stepChoice('Tab', { count: 3, selected: 0, focused: 0 }), null)
  assert.equal(stepChoice('ArrowRight', { count: 0, selected: -1, focused: -1 }), null)
})

test('while nothing is selected a key only moves the focus: it never makes the first choice', () => {
  const from = (focused: number) => ['ArrowRight', 'ArrowLeft', 'Home', 'End'].map((key) => stepChoice(key, { count: 2, selected: -1, focused }))
  const at = (index: number) => ({ index, select: false })
  assert.deepEqual(from(0), [at(1), at(1), at(0), at(1)])
  assert.deepEqual(from(1), [at(0), at(0), at(0), at(1)])
})

test('a one-item tab row or segmented control renders nothing', () => {
  // Both components ask offersChoice before drawing anything and draw nothing without a choice.
  for (const file of ['components/model-lab/frame/LabTabs.tsx', 'components/ui/SegmentedControl.tsx']) {
    const code = source(file)
    assert.match(code, /import \{ offersChoice(, stepChoice)? \} from '@\/lib\/choice'/, `${file} imports the rule`)
    assert.match(code, /if \(!offersChoice\((items|options)\)\) return null/, `${file} returns nothing without a choice`)
  }
  // The Lab frame has no bar and no row of its own: a page's tab row is LabTabs, and the
  // detail switch and New thesis live on the pages, beside what they change (FV-29, FV-32).
  const layout = source('app/(app)/lab/layout.tsx')
  assert.doesNotMatch(layout, /<DepthSwitch|<Allowance|>New thesis</)
})

test('every list of the browser is the shared one, which keeps a choice made before the page answers', () => {
  const root = join(__dirname, '..', '..')
  const files = ['app', 'components'].flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).map((name) => `${dir}/${name}`)).filter((file) => file.endsWith('.tsx'))
  assert.ok(files.length > 400, `scanned ${files.length} files`)
  assert.deepEqual(files.filter((file) => /<select\b/.test(source(file))), ['components/ui/Select.tsx'])
})

test('no depth modes anywhere in the Model Lab: no Guided / Advanced / Full switch, cookie or prop (FV-38)', () => {
  const root = join(__dirname, '..', '..')
  assert.equal(existsSync(join(root, 'components/model-lab/DepthSwitch.tsx')), false)
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(join(root, dir))) {
      const path = `${dir}/${name}`
      if (statSync(join(root, path)).isDirectory()) walk(path)
      else if (/\.(ts|tsx)$/.test(name)) files.push(path)
    }
  }
  for (const dir of ['app/(app)/lab', 'components/model-lab', 'lib/model-lab']) walk(dir)
  // The scan must have read the pages that carried the switch, or it proves nothing.
  for (const page of ['app/(app)/lab/theses/[id]/page.tsx', 'app/(app)/lab/runs/[id]/page.tsx', 'components/model-lab/thesis/LatestRun.tsx', 'lib/model-lab/context.ts']) {
    assert.ok(files.includes(page), `scanned ${page}`)
  }
  assert.ok(files.length > 100, `scanned ${files.length} files`)
  for (const file of files) {
    const code = source(file)
    assert.doesNotMatch(code, /DepthSwitch|model_lab_depth|DEPTH_COOKIE|resolveDepth|data-full-only|Details show at Full/, file)
    assert.doesNotMatch(code, /\bdepth=\{depth\}|depth !== 'guided'|depth === 'guided'/, file)
  }
})
