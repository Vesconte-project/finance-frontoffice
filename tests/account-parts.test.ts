import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { AGAIN_AFTER, codeWentTo, secondsToWait } from '../components/account/parts/codes'
import { markSaved, SAVED_FOR, savedWords } from '../components/account/parts/saved'
import { closedBy, NEVER_OPENED, pressed, reopenedBy } from '../components/account/parts/session'
import { readRepoFile, walk } from './copy-scan'

/*
 * What the account page's dialogs remember outside themselves: which opening an answer belongs to,
 * when a code was last sent, and what was just saved (`components/account/parts`).
 */

const parts = walk('components/account/parts', /\.tsx$/).map((file) => [file, readRepoFile(file)] as const)

test('an answer closes or reopens only the opening that asked for it', () => {
  const first = pressed(NEVER_OPENED, false)
  assert.deepEqual(first, { open: true, session: 1 })
  const left = closedBy(first, 1)
  assert.deepEqual(left, { open: false, session: 1 })

  // Closed and answered: the next press is a clean opening, and nothing said about the first one touches it.
  const second = pressed(left, false)
  assert.deepEqual(second, { open: true, session: 2 })
  assert.equal(closedBy(second, 1), second, 'a late success does not close it')
  assert.equal(reopenedBy(closedBy(second, 2), 1).open, false, 'a late failure does not open it')
  assert.equal(closedBy(second, 2).open, false)

  // Closed and still waiting: the press goes back to the same opening, so there is never a second save beside the first.
  const back = pressed(left, true)
  assert.deepEqual(back, { open: true, session: 1 })
  assert.equal(closedBy(back, 1).open, false, 'and its own answer closes it')

  // A failure that arrives after the reader closed the dialog brings back what they typed.
  assert.deepEqual(reopenedBy(left, 1), { open: true, session: 1 })
  assert.equal(reopenedBy(back, 1), back)
  // Waiting is about an opening: before the first there is nothing to go back to.
  assert.deepEqual(pressed(NEVER_OPENED, true), { open: true, session: 1 })
})

test('every dialog that acts binds its action to its opening', () => {
  const acting = parts.filter(([, source]) => /\bsheet\.(?:close|back)\(\)/.test(source) && /\.run\(/.test(source))
  assert.deepEqual(acting.map(([file]) => file.split('/').at(-1)).sort(), ['DeleteAccount.tsx', 'EmailDialogs.tsx', 'KeyDialogs.tsx', 'NameDialog.tsx', 'PasswordDialog.tsx', 'PhotoButton.tsx', 'Sheet.tsx'])
  for (const [file, source] of acting) {
    assert.match(source, /useSheetAction\(sheet\)/, file)
    // Only `useSheetAction` itself runs one that no opening knows of.
    assert.equal(source.match(/= useAccountAction\(/g)?.length ?? 0, file.endsWith('/Sheet.tsx') ? 1 : 0, file)
  }
})

test('one code in 30 seconds to one address, however many times its dialog is opened', () => {
  const at = Date.UTC(2026, 11, 22, 14, 30)
  assert.equal(secondsToWait('ada@example.com', at), 0, 'nothing was sent: it can go now')
  codeWentTo(' Ada@Example.com ', at)
  assert.equal(secondsToWait('ada@example.com', at), AGAIN_AFTER)
  assert.equal(secondsToWait('ada@example.com', at + 1), AGAIN_AFTER)
  assert.equal(secondsToWait('ADA@example.com', at + 12_000), 18)
  assert.equal(secondsToWait('ada@example.com', at + 29_001), 1, 'never 0 before the service would accept it')
  assert.equal(secondsToWait('ada@example.com', at + 30_000), 0)
  assert.equal(secondsToWait('other@example.com', at), 0, 'each address waits for its own')
  // A clock set back does not make the reader wait longer than the rule.
  assert.equal(secondsToWait('ada@example.com', at - 3_600_000), AGAIN_AFTER)
})

test('what was saved stands for a few seconds in the place it is about, and nowhere else', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    assert.equal(savedWords({ topic: 'password' }), null)
    markSaved({ topic: 'password' }, 'Password saved')
    assert.equal(savedWords({ topic: 'password' }), 'Password saved')
    assert.equal(savedWords({ topic: 'name' }), null)

    // Several rows share a topic: each asks for its own, a heading above them for any.
    markSaved({ topic: 'email', id: 'idn_1' }, 'Email verified')
    assert.deepEqual([savedWords({ topic: 'email', id: 'idn_1' }), savedWords({ topic: 'email', id: 'idn_2' }), savedWords({ topic: 'email' })], ['Email verified', null, 'Email verified'])

    // A second change starts the time again, with its own words.
    mock.timers.tick(SAVED_FOR - 1_000)
    markSaved({ topic: 'email', id: 'idn_2' }, 'Primary email changed')
    mock.timers.tick(1_000)
    assert.equal(savedWords({ topic: 'password' }), null)
    assert.deepEqual([savedWords({ topic: 'email', id: 'idn_1' }), savedWords({ topic: 'email', id: 'idn_2' })], [null, 'Primary email changed'])
    mock.timers.tick(SAVED_FOR)
    assert.equal(savedWords({ topic: 'email' }), null)
  } finally {
    mock.timers.reset()
  }
})

test('the page speaks once: what is drawn after a save is for the eye only', () => {
  const drawn = readRepoFile('components/account/parts/JustSaved.tsx')
  assert.match(drawn, /className=\{styles\.justSaved\} aria-hidden="true"/)
  assert.doesNotMatch(drawn, /aria-live|role=/)
  // What is wrong with a field is read when it appears: the focus is often in the field already.
  assert.match(readRepoFile('components/account/parts/Sheet.tsx'), /<p id=\{id\} role="alert" className=\{styles\.finding\}>/)
})

test('the safe answer stops answering once the act is under way', () => {
  const sheet = readRepoFile('components/account/parts/Sheet.tsx')
  const keep = sheet.slice(sheet.indexOf('ref={keepRef}'), sheet.indexOf('{copy.secondary}'))
  assert.match(keep, /aria-disabled=\{action\.pending \|\| undefined\}/)
  assert.match(keep, /if \(!action\.pending\) sheet\.close\(\)/)
})

test('a press refused for being repeated keeps the title that says what did not happen', () => {
  const press = readRepoFile('components/account/parts/PressButton.tsx')
  assert.match(press, /state=\{failed\}/)
  assert.match(press, /detail=\{action\.error && action\.error\.reason !== 'failed' \? action\.error\.message : null\}/)
})

test('every way to the plans on the account page wears the accent (FV-91)', () => {
  assert.match(readRepoFile('components/account/parts/SeePlans.tsx'), /href="\/pricing" className=\{cn\(buttonClass\(\{ variant: 'primary', size: 'md' \}\), styles\.plans/)
  assert.match(readRepoFile('components/account/parts/Parts.module.css'), /\.plans \{\n {2}--btn-primary-bg: var\(--accent\);\n\}/)
})
