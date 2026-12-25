import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { accountDeleteRequest } from '../lib/account/requests'
import { accountDeletionRequest } from '../lib/account-deletion'
import { ACCOUNT_DELETION_COPY } from '../lib/state-copy'
import { CONTACT_EMAIL } from '../components/marketing/site-config'

/*
 * The account is deleted by the backend, after 30 days in which its reader can keep it (founder
 * FV-126; tests/account-removals.test.ts). Never by Clerk's own delete, which left a paid plan
 * billing and the account's data in place (FV-21). The email to support stays for a backend that
 * does not delete accounts yet, and for whoever it refuses.
 * Browser QA holds the rendered row (e2e/account-gallery.spec.ts, e2e/account-page.spec.ts).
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
  assert.equal(request.line, `Opens an email to ${CONTACT_EMAIL}, answered within one month.`)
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

test('the email of the account page is the same request as the rest of the site’s', () => {
  const id = 'user_3MsWg4kVAkB2Ra53zPq1ToKDiVL'
  assert.deepEqual(accountDeleteRequest(id), accountDeletionRequest(id))
  assert.match(accountDeleteRequest(id).href, /^mailto:/)
  // The page draws it as a link to that request.
  const users = files().filter(({ text }) => /accountDeleteRequest\(/.test(text)).map(({ file }) => file)
  assert.ok(users.some((file) => file.startsWith('components/account/')), users.join(', '))
})

test('one act ends the account, and one file asks the backend to delete anything', () => {
  const acts = [...read('lib/account/model.ts').matchAll(/\b(?:delete|close|erase)(?:Account|User)\b/gi)].map(([act]) => act)
  assert.deepEqual(acts, ['deleteAccount'])
  const asks = files().filter(({ text }) => /platform\/removals\b/.test(text)).map(({ file }) => file)
  assert.deepEqual(asks, ['lib/removals.ts'])
})

test('no code deletes the Clerk user', () => {
  // Clerk's profile, which has a delete section, is mounted nowhere, and nothing opens it.
  // No code path deletes a user from the browser.
  for (const { file, text } of files()) {
    assert.doesNotMatch(text, /<UserProfile\b|<UserButton\b|openUserProfile\(|mountUserProfile\(/, file)
    assert.doesNotMatch(text, /\buser\??\.delete\(|deleteUser\(|deleteSelf\b/, file)
  }
  // And the section stays hidden on whatever Clerk may still open.
  assert.match(read('lib/clerk-appearance.ts'), /profileSection__danger:\s*\{\s*display:\s*'none'\s*\}/)
})

const root = path.resolve(__dirname, '..', '..')
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')
const files = () => ['app', 'components', 'lib'].flatMap((dir) => [...walk(path.join(root, dir))].map((full) => ({ file: path.relative(root, full), text: fs.readFileSync(full, 'utf8') })))

function* walk(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else if (/\.(tsx?|mjs)$/.test(entry.name)) yield full
  }
}
