import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { earlyInputScript, WORTH } from '../lib/early-input'

// Compiled into .test-build/tests, so the sources are two levels up.
const ROOT = join(__dirname, '..', '..')
const source = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const files = readdirSync(join(ROOT, 'components'), { recursive: true, encoding: 'utf8' }).map((name) => `components/${name}`).filter((file) => file.endsWith('.tsx'))
const marks = (file: string) => source(file).match(/data-in-person=/g)?.length ?? 0

/**
 * A press made before the page answers is passed on to its button later (components/early-input). None of these may act later than the
 * reader's own press: they delete, pay, spend, sign out, send or stop something, copy or download. Each carries `data-in-person`.
 */
const IN_PERSON: Readonly<Record<string, [marks: number, what: string]>> = {
  'components/WatchlistButton.tsx': [1, 'takes the company out of the watchlist; to put it in can wait'],
  'components/account/AccountPlanActions.tsx': [1, 'the billing portal'],
  'components/account/parts/Trigger.tsx': [1, 'every control of the account that acts at once: signs out here or on a device, keeps the account'],
  'components/model-lab/Composer.tsx': [1, 'starts a run, which spends'],
  'components/model-lab/RunProgress.tsx': [1, 'cancels a run'],
  'components/model-lab/models/ProposeModel.tsx': [1, 'proposes a model'],
  'components/model-lab/run/CopyValue.tsx': [1, 'copies, which a browser allows only to a press'],
  'components/model-lab/run/HoldOutRunning.tsx': [1, 'cancels a hold-out'],
  'components/model-lab/run/KeepVariant.tsx': [1, 'keeps a variant'],
  'components/model-lab/thesis/ShareWithAdmins.tsx': [1, 'shares a thesis'],
  'components/research/NativeComparison.tsx': [4, 'subscribes, opens the subscription, cancels a comparison, downloads'],
  'components/watched/OpenCompany.tsx': [1, 'takes the company out of the watchlist'],
}
/** These act too, and carry no mark: why a press can wait for them. */
const CAN_WAIT: Readonly<Record<string, string>> = {
  'components/account/AccountContainer.tsx': 'has no button of its own: those of the account are the marked ones of Trigger',
  'components/model-lab/AlertsInbox.tsx': 'says that alerts were read',
  'components/model-lab/LinkArrival.tsx': 'opens the prepared test of a link, and starts nothing',
  'components/model-lab/RemovalNotice.tsx': 'brings back what was deleted; what deletes is in a dialog',
  'components/model-lab/run/AskHoldOut.tsx': 'its button opens a dialog, which asks',
  'components/model-lab/run/OpenHoldOut.tsx': 'its button opens a dialog, which asks',
  'components/stocks/StockDataExportButton.tsx': 'its button opens a dialog, whose form downloads',
}

test('every button that acts at once for good carries the mark, and only those', () => {
  assert.ok(files.length > 300, `scanned ${files.length} files`)
  assert.deepEqual(Object.fromEntries(files.filter(marks).map((file) => [file, marks(file)])), Object.fromEntries(Object.entries(IN_PERSON).map(([file, [count]]) => [file, count])))
  assert.match(source('components/account/parts/Trigger.tsx'), /data-in-person=\{opens \? undefined : ''\}/, 'what opens a dialog can wait')
  assert.match(source('components/WatchlistButton.tsx'), /data-in-person=\{inWatchlist \? '' : undefined\}/, 'the star of a company that is not in the list can wait')
})

test('a file that sends, copies, downloads or opens a window says whether its button can be pressed early', () => {
  const ACTS = /method: '(POST|PUT|PATCH|DELETE)'|navigator\.clipboard|window\.open\(|\.download = |actions\.takeOut\(|\b(changeWatchlist|deleteThing|bringBack|keepAccount)\(/
  assert.deepEqual(files.filter((file) => !file.startsWith('components/assistant/frame/') && ACTS.test(source(file)) && !IN_PERSON[file]).sort(), Object.keys(CAN_WAIT).sort())
})

test('the script of the head is small, holds no end of a script, and keeps the one length of time', () => {
  const script = earlyInputScript()
  assert.ok(script.length < 800, `${script.length} bytes`)
  assert.doesNotMatch(script, /<\//)
  assert.equal(WORTH, 5_000)
  assert.ok(script.includes(`duration:${WORTH}`))
  assert.doesNotMatch(source('components/early-input/early-input.ts'), /[1-9]0_?000|[1-9]_000/, 'said in one place')
})
