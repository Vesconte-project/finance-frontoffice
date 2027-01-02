import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { earlyInputScript, WORTH } from '../lib/early-input'

// Compiled into .test-build/tests, so the sources are two levels up.
const ROOT = join(__dirname, '..', '..')
const source = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const files = ['app', 'components'].flatMap((folder) => readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' }).map((name) => `${folder}/${name}`)).filter((file) => file.endsWith('.tsx')).sort()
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
  'components/model-lab/life/BringIn.tsx': [2, 'sends forecasts, which can be paid; downloads an empty file'],
  'components/model-lab/life/DownloadForecasts.tsx': [1, 'downloads'],
  'components/model-lab/life/StopForecasts.tsx': [1, 'stops the forecasts of a model'],
  'components/model-lab/life/StopTest.tsx': [1, 'stops a run'],
  'components/model-lab/models/ProposeModel.tsx': [1, 'proposes a model'],
  'components/model-lab/question/answer/AskWith.tsx': [1, 'sends what was asked for to the team'],
  'components/model-lab/question/answer/ResultActions.tsx': [2, 'keeps an answer, deletes it'],
  'components/model-lab/question/answer/RunState.tsx': [1, 'stops a run'],
  'components/model-lab/question/ask/Known.tsx': [1, 'starts a run, which spends'],
  'components/model-lab/question/ask/StopPanel.tsx': [1, 'sends what was asked for to the team'],
  'components/model-lab/question/final-test/FinalTest.tsx': [2, 'starts a final test, which spends; stops it'],
  'components/model-lab/run/CopyValue.tsx': [1, 'copies, which a browser allows only to a press'],
  'components/model-lab/run/HoldOutRunning.tsx': [1, 'cancels a hold-out'],
  'components/model-lab/run/KeepVariant.tsx': [1, 'keeps a variant'],
  'components/model-lab/thesis/ShareWithAdmins.tsx': [1, 'shares a thesis'],
  'components/research/NativeComparison.tsx': [4, 'subscribes, opens the subscription, cancels a comparison, downloads'],
  'components/watched/OpenCompany.tsx': [1, 'takes the company out of the watchlist'],
}
/**
 * Every other button, by file: how many there are that a press can wait for, as they open, choose, show, move or try again. Nothing here
 * guesses what a button does from its words. Whoever adds one says it: the mark if it acts for good, otherwise one more in this list.
 * These do send something, and can wait all the same: the star of a company that is not in the watchlist, alerts that were read
 * (AlertsInbox), what brings a deleted thing back (RemovalNotice), and what opens a dialog, which asks (AskHoldOut, OpenHoldOut, DeleteAction).
 */
const CAN_WAIT = JSON.parse(source('tests/buttons-that-can-wait.json')) as Readonly<Record<string, number>>
/** A button, or a component that is called one. */
const BUTTON = /<(?:button|(?:[A-Z]\w*)?(?:Button|Trigger))\b/g
const canWait = (file: string) => (source(file).match(BUTTON)?.length ?? 0) - marks(file)
/** What no button without the mark does in its own file, whoever counted it. */
const FOR_GOOD = /\bsignOut\(|location\.(?:assign|replace|href = )|navigator\.clipboard|window\.open\(|['"`]DELETE['"`]|\.takeOut\(/

/** Files that act for good and have no marked button of their own. */
const ACTS_ELSEWHERE: Readonly<Record<string, string>> = {
  'app/(app)/qa/account/AccountStage.tsx': 'the account of the tests, with the buttons of Trigger',
  'components/account/AccountContainer.tsx': 'has no button: those of the account are of Trigger',
  'components/account/parts/DeviceActions.tsx': 'its buttons are of Trigger',
  'components/assistant/AssistantPanel.tsx': 'goes to a test that was prepared, from a panel that React has opened',
}

test('every button that acts at once for good carries the mark, and only those', () => {
  assert.ok(files.length > 300, `scanned ${files.length} files`)
  assert.deepEqual(Object.fromEntries(files.filter(marks).map((file) => [file, marks(file)])), Object.fromEntries(Object.entries(IN_PERSON).map(([file, [count]]) => [file, count])))
  assert.match(source('components/account/parts/Trigger.tsx'), /data-in-person=\{opens \? undefined : ''\}/, 'what opens a dialog can wait')
  assert.match(source('components/WatchlistButton.tsx'), /data-in-person=\{inWatchlist \? '' : undefined\}/, 'the star of a company that is not in the list can wait')
})

test('every other button is counted, so that a new one is not forgotten', () => {
  const counted = Object.fromEntries(files.filter((file) => canWait(file) > 0).map((file) => [file, canWait(file)]))
  assert.deepEqual(counted, CAN_WAIT, 'a button came or went: one that deletes, pays, spends, signs out, sends, stops, copies or downloads takes data-in-person, any other is counted in tests/buttons-that-can-wait.json')
})

test('a file that acts for good has a marked button', () => {
  assert.deepEqual(files.filter((file) => FOR_GOOD.test(source(file)) && !IN_PERSON[file]), Object.keys(ACTS_ELSEWHERE))
})

test('the script of the head is small, holds no end of a script, and keeps the one length of time', () => {
  const script = earlyInputScript()
  assert.ok(script.length < 800, `${script.length} bytes`)
  assert.doesNotMatch(script, /<\//)
  assert.equal(WORTH, 5_000)
  assert.ok(script.includes(`duration:${WORTH}`))
  assert.doesNotMatch(source('components/early-input/early-input.ts'), /[1-9]0_?000|[1-9]_000/, 'said in one place')
})
