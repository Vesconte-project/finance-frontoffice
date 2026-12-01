import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { accountDeletionRequest } from '../lib/account-deletion'
import { ACCOUNT_DELETION_COPY } from '../lib/state-copy'
import { CONTACT_EMAIL } from '../components/marketing/site-config'

/*
 * Delete account is a request to support (founder FV-21, 2026-12-01): Clerk's
 * self-serve delete left a paid plan billing and the account's data in place.
 * Browser QA holds the rendered tab (e2e/account-page.spec.ts, opt-in signed in).
 */

const words = (text: string) => text.split(/\s+/).filter(Boolean).length

test('the request is an email to support naming the account ID and nothing else', () => {
  const request = accountDeletionRequest('user_3MsWg4kVAkB2Ra53zPq1ToKDiVL')
  const url = new URL(request.href)
  assert.equal(url.protocol, 'mailto:')
  assert.equal(url.pathname, CONTACT_EMAIL)
  assert.deepEqual([...url.searchParams.keys()], ['subject', 'body'])
  assert.equal(url.searchParams.get('subject'), 'Delete my Vesconte account (user_3MsWg4kVAkB2Ra53zPq1ToKDiVL)')
  assert.equal(url.searchParams.get('body'), 'Account ID: user_3MsWg4kVAkB2Ra53zPq1ToKDiVL')
  assert.equal(request.line, `Opens an email to ${CONTACT_EMAIL} with your account ID.`)
})

test('an ID that is not a Clerk user ID is left out, never written into the email', () => {
  for (const id of [null, undefined, '', 'user_', 'user_abc&cc=x@y.z', 'sess_123', 'user_abc def']) {
    const url = new URL(accountDeletionRequest(id).href)
    assert.equal(url.pathname, CONTACT_EMAIL)
    assert.deepEqual([...url.searchParams.keys()], ['subject'], String(id))
    assert.equal(url.searchParams.get('subject'), 'Delete my Vesconte account')
  }
})

test('the words fit the budgets: title and button 1–3 words, the line one short sentence', () => {
  assert.ok(words(ACCOUNT_DELETION_COPY.title) <= 3)
  assert.ok(words(ACCOUNT_DELETION_COPY.action) <= 3)
  const line = accountDeletionRequest('user_1').line
  assert.ok(words(line) <= 14, line)
  assert.equal(line.split(/[.!?](\s|$)/).filter((part) => part.trim()).length, 1)
})

test("Clerk's delete section is hidden on the account page and on every Clerk surface", () => {
  const root = path.resolve(__dirname, '..', '..')
  const view = fs.readFileSync(path.join(root, 'components/account/AccountView.tsx'), 'utf8')
  assert.match(view, /profileSection__danger:\s*styles\.clerkHidden/)
  assert.match(view, /section === 'security' \? <AccountDeletion \/>/)
  const appearance = fs.readFileSync(path.join(root, 'lib/clerk-appearance.ts'), 'utf8')
  assert.match(appearance, /profileSection__danger:\s*\{\s*display:\s*'none'\s*\}/)
  // No code path deletes a user from the browser.
  for (const dir of ['app', 'components', 'lib']) {
    for (const file of walk(path.join(root, dir))) {
      const text = fs.readFileSync(file, 'utf8')
      assert.doesNotMatch(text, /\buser\??\.delete\(|deleteUser\(|<UserButton\b|openUserProfile\(/, path.relative(root, file))
    }
  }
})

function* walk(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else if (/\.(tsx?|mjs)$/.test(entry.name)) yield full
  }
}
