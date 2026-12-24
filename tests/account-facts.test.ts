import assert from 'node:assert/strict'
import test from 'node:test'
import { CONTACT_EMAIL } from '../components/marketing/site-config'
import { ACCOUNT_COPY, fillCopy } from '../lib/account/copy'
import {
  addressPieces, billingAccess, closedLine, codeDigits, confirmedLine, connectionFacts, countOf, day, deviceFacts, displayName, emailLabel, emailOptions,
  emailProblem, findEmail, initial, keyLabel, keyOwner, keyProblem, keyStatus, keyText, orderDevices, otherDevices, passwordProblem, photoProblem, planFacts,
  planName, planPlate, primaryEmail, rowStateLabel, signInFacts, STATEMENT_YEARS, yearsLine,
} from '../lib/account/facts'
import type { AccountDevice, AccountEmail, AccountPlanModel, AiConnection, AiKey } from '../lib/account/model'
import { accountDataRequest, accountDeleteRequest } from '../lib/account/requests'
import { ACCOUNT_DELETION_COPY, STATE_COPY, stateCopy, type StateCopy, type StateId } from '../lib/state-copy'
import { readRepoFile, sentences, walk, words } from './copy-scan'

/*
 * What the account page says and what its forms check (`lib/account/facts.ts`, `copy.ts`,
 * `requests.ts`). The page that draws them is walked in `/qa/account/house`.
 */

const email = (address: string, marks: Partial<AccountEmail> = {}): AccountEmail => ({ id: `idn_${address}`, address, primary: false, verified: true, linked: false, ...marks })
const person = (name: string | null, ...emails: AccountEmail[]) => ({ name, emails })
const device = (id: string, marks: Partial<AccountDevice> = {}): AccountDevice => ({
  id, current: false, label: 'Chrome on macOS', kind: 'desktop', place: 'Example City, EX', lastActiveAt: '2026-12-19T14:30:00Z', ...marks,
})
const billing: AccountPlanModel['billing'] = { accountId: 'a', canManage: true, hasCustomer: true, confirmedAt: '2026-12-02T08:00:00Z' }

test('a plan is named only when its name is served, and says whether it is in force', () => {
  assert.deepEqual((['free', 'pro', 'premium', 'internal', null] as const).map((key) => planName({ key })), ['Free', 'Pro', 'Premium', 'Internal', 'Paid plan'])
  assert.equal(yearsLine('all'), 'All years of company statements')
  assert.equal(yearsLine(1), '1 year of company statements')
  assert.deepEqual(STATEMENT_YEARS.map(({ years }) => years), [2, 5, 'all'])
})

test('a row says its state in words', () => {
  assert.deepEqual((['open', 'plan', 'closed', 'not-open', 'unknown'] as const).map(rowStateLabel), ['Open', 'With Pro', 'Closed', 'Not released yet', 'Not known'])
})

const planned = (key: AccountPlanModel['key'], inForce: boolean, hasCustomer = true): AccountPlanModel =>
  ({ key, inForce, years: inForce ? 'all' : 5, rows: [], billing: { ...billing, hasCustomer } })

test('the plate beside the name is the plan, what is not true of it now, or that it could not be read', () => {
  const plate = (plan: AccountPlanModel) => planPlate({ status: 'ready', value: plan })
  assert.equal(planPlate({ status: 'loading' }), null)
  assert.deepEqual(planPlate({ status: 'failed' }), { name: 'Plan not loaded', note: null })
  assert.deepEqual(plate(planned('free', false, false)), { name: 'Free', note: null })
  assert.deepEqual(plate(planned('pro', true)), { name: 'Pro', note: null })
  assert.deepEqual(plate(planned('internal', true, false)), { name: 'Internal', note: null })
  assert.deepEqual(plate(planned(null, true)), { name: 'Paid plan', note: null })
  // Never the plan's name alone while it opens nothing.
  assert.deepEqual(plate(planned('pro', false)), { name: 'Pro', note: 'Not in force' })
  assert.deepEqual(plate(planned(null, false)), { name: 'Paid plan', note: 'Not in force' })
})

test('beside the plan stands what it opens now, in words, whatever the plan', () => {
  const [all, five] = ['All years of company statements', '5 years of company statements']
  assert.deepEqual(planFacts(planned('pro', true)), ['In force', all])
  assert.deepEqual(planFacts(planned(null, true)), ['In force', all])
  assert.deepEqual(planFacts(planned('internal', true, false)), ['In force', all])
  // Free never expires, so it says only what it opens.
  assert.deepEqual(planFacts(planned('free', false, false)), [five])
  // Closed by billing: the sentence beside Manage billing says that, once.
  assert.deepEqual(planFacts(planned('pro', false)), [five])
  // Nobody bills it, so there is no such sentence.
  assert.deepEqual(planFacts(planned('internal', false, false)), ['Not in force', five])
})

test('why a paid plan is closed is said only where billing is the reason', () => {
  assert.equal(closedLine(planned('pro', false)), 'Pro is closed until billing is confirmed.')
  assert.equal(closedLine(planned('premium', false)), 'Premium is closed until billing is confirmed.')
  // Paid and not named: no name is guessed.
  assert.equal(closedLine(planned(null, false)), 'Your paid plan is closed until billing is confirmed.')
  for (const open of [planned('free', false, false), planned('free', false), planned('pro', true), planned(null, true), planned('internal', true, false)]) assert.equal(closedLine(open), null)
  // An admin gave it and nobody bills it, so billing would confirm nothing.
  assert.equal(closedLine(planned('internal', false, false)), null)
})

test('an address breaks after a dot or before its @, and nowhere else', () => {
  assert.deepEqual(addressPieces('ada.marlow@example.com'), ['ada.', 'marlow', '@example.', 'com'])
  for (const address of ['a@b.c', 'ada..marlow@example.com', '.ada@example.com', 'ada+tag@mail.example.com', 'no-sign', '@']) assert.equal(addressPieces(address).join(''), address)
  assert.deepEqual(addressPieces(''), [''])
})

test('billing is offered to who may open it, whatever the plan', () => {
  assert.equal(billingAccess({ billing }), 'portal')
  assert.equal(billingAccess({ billing: { ...billing, canManage: false } }), 'admin')
  assert.equal(billingAccess({ billing: { ...billing, hasCustomer: false } }), 'none')
  assert.equal(confirmedLine({ billing }), 'Billing last confirmed Dec 2, 2026')
  assert.equal(confirmedLine({ billing: { ...billing, confirmedAt: null } }), null)
})

test('dates are to the day in the site format, and a missing one is null, never a dash', () => {
  assert.equal(day('2026-12-22T14:30:00Z'), 'Dec 22, 2026')
  assert.equal(day(null), null)
  assert.equal(day('not a date'), null)
  assert.equal(countOf(1, 'device'), '1 device')
  assert.equal(countOf(3, 'device'), '3 devices')
})

test('a person is shown by their name, or by their primary address', () => {
  const primary = email('ada.marlow@example.com', { primary: true })
  assert.equal(displayName(person('Ada Marlow', primary)), 'Ada Marlow')
  assert.equal(displayName(person(null, email('b@example.com'), primary)), 'ada.marlow@example.com')
  assert.equal(displayName(person('  ')), null)
  assert.equal(primaryEmail(person(null, email('b@example.com'))), null)
  assert.equal(initial(person('Ada Marlow', primary)), 'A')
  assert.equal(initial(person(null, primary)), 'A')
  assert.equal(initial(person('(élodie) 李', primary)), 'É')
  assert.equal(initial(person(null)), '')
})

test('an address carries one mark and only the verbs it can answer', () => {
  assert.equal(emailLabel(email('a@example.com')), null)
  assert.equal(emailLabel(email('a@example.com', { primary: true, linked: true })), 'Primary')
  assert.equal(emailLabel(email('a@example.com', { linked: true })), 'From Google')
  assert.equal(emailLabel(email('a@example.com', { verified: false })), 'Not verified')
  assert.equal(emailLabel(email('a@example.com', { primary: true, verified: false })), 'Primary, not verified')
  assert.deepEqual(emailOptions(email('a@example.com', { primary: true })), { verify: false, change: true, makePrimary: false, remove: false })
  assert.deepEqual(emailOptions(email('a@example.com', { linked: true })), { verify: false, change: false, makePrimary: true, remove: false })
  assert.deepEqual(emailOptions(email('a@example.com', { verified: false })), { verify: true, change: false, makePrimary: false, remove: true })
})

test('the ways in say what signs the reader in', () => {
  const linked = { id: 'g', email: 'ada@example.org', verified: true }
  assert.deepEqual(signInFacts({ hasPassword: true, google: linked }).map((fact) => fact.value), ['Set', 'ada@example.org'])
  assert.deepEqual(signInFacts({ hasPassword: false, google: null }).map((fact) => fact.value), ['Not set'])
  assert.deepEqual(signInFacts({ hasPassword: false, google: null }, true).map((fact) => fact.value), ['Not set', 'Not linked'])
  assert.equal(signInFacts({ hasPassword: true, google: { ...linked, verified: false } })[1].value, 'Link not finished')
})

test('a device is named by what it said, else by its kind, and this one is said to be this one', () => {
  assert.deepEqual(deviceFacts(device('a')), { name: 'Chrome on macOS', place: 'Example City, EX', lastActive: 'Dec 19, 2026', current: false })
  assert.deepEqual(deviceFacts(device('a', { label: null, place: null, current: true })), { name: 'Computer', place: null, lastActive: 'This device', current: true })
  assert.equal(deviceFacts(device('a', { label: ' ', kind: 'phone', lastActiveAt: '' })).name, 'Phone')
  assert.equal(deviceFacts(device('a', { lastActiveAt: '' })).lastActive, null)
  const list = [device('old', { lastActiveAt: '2026-12-01T00:00:00Z' }), device('new', { lastActiveAt: '2026-12-21T00:00:00Z' }), device('this', { current: true })]
  assert.deepEqual(orderDevices(list).map(({ id }) => id), ['this', 'new', 'old'])
  assert.deepEqual(otherDevices({ status: 'ready', value: list }).map(({ id }) => id), ['new', 'old'])
  assert.deepEqual(otherDevices({ status: 'failed' }), [])
})

test('a key is shown by its prefix and last four characters, and by those four to a screen reader', () => {
  const key: AiKey = { provider: 'anthropic', prefix: 'sk-ant-', lastFour: '4f2a', addedAt: '2026-12-20T00:00:00Z', status: 'working' }
  assert.equal(keyText(key), 'sk-ant-••••4f2a')
  assert.equal(keyLabel(key), 'API key ending 4f2a')
  assert.deepEqual(keyStatus(key), { label: 'Working', line: null })
  assert.deepEqual(keyStatus({ provider: 'xai', status: 'refused' }), { label: 'Refused', line: 'xAI refused this key. Replace it.' })
  assert.deepEqual(keyStatus({ provider: 'openai', status: 'no-credit' }), { label: 'No credit left', line: 'Add credit at OpenAI.' })
})

test('a pasted key is checked before it leaves the browser; a sign-in token or an administrator key never does', () => {
  assert.equal(keyOwner('sk-ant-api03-x'), 'anthropic')
  assert.equal(keyOwner('sk-proj-x'), 'openai')
  assert.equal(keyOwner('xai-x'), 'xai')
  assert.equal(keyOwner('AIza'), null)
  assert.equal(keyProblem(' sk-ant-api03-abcdef ', 'anthropic'), null)
  assert.equal(keyProblem('', 'xai'), 'Paste your xAI API key.')
  assert.equal(keyProblem('sk-ant api', 'anthropic'), 'Paste your Anthropic API key.')
  assert.equal(keyProblem('sk-ant-api03-abcdef', 'openai'), 'This is an API key from Anthropic.')
  // Not a start we know: the provider's own check decides.
  assert.equal(keyProblem('something-else', 'openai'), null)
  for (const token of ['sk-ant-oat01-x', 'sk-ant-ort01-x', 'sk-ant-sid01-x', 'sk-ant-admin01-x', 'sk-admin-x']) {
    assert.equal(keyProblem(token, 'anthropic'), 'Use an API key, not a sign-in token or admin key.', token)
  }
})

test('an app says when it was first seen and last used', () => {
  const connection: AiConnection = { id: 'c', host: 'Claude', status: 'active', firstSeenAt: '2026-12-01T00:00:00Z', lastUsedAt: null }
  assert.deepEqual(connectionFacts(connection), { host: 'Claude', status: 'Active', lastUsed: 'Not used yet' })
  assert.equal(connectionFacts({ ...connection, status: 'blocked', lastUsedAt: '2026-12-20T00:00:00Z' }).lastUsed, 'Dec 20, 2026')
})

test('the forms refuse only what the server would refuse', () => {
  assert.equal(photoProblem({ type: 'image/webp', size: 10_000_000 }), null)
  assert.equal(photoProblem({ type: 'image/svg+xml', size: 10 }), 'Use a PNG, JPEG, GIF or WebP file.')
  assert.equal(photoProblem({ type: 'image/png', size: 10_000_001 }), 'Use a file of 10 MB or less.')
  assert.equal(photoProblem({ type: 'image/png', size: 0 }), 'This file is empty. Choose another.')
  assert.equal(passwordProblem('1234567'), 'Use 8 characters or more.')
  assert.equal(passwordProblem('x'.repeat(8)), null)
  assert.equal(passwordProblem('x'.repeat(72)), null)
  assert.equal(passwordProblem('x'.repeat(73)), 'Use 72 characters or fewer.')
  const ada = person('Ada', email('Ada.Marlow@example.com', { primary: true }), email('new@example.com', { verified: false }))
  assert.equal(emailProblem('ada', ada), 'Write a full email address.')
  assert.equal(emailProblem(' ada.marlow@EXAMPLE.com ', ada), 'This address is already on your account.')
  // Added before and never verified: its code can be asked for again.
  assert.equal(emailProblem('new@example.com', ada), null)
  assert.equal(findEmail(ada, 'NEW@example.com')?.id, 'idn_new@example.com')
  assert.equal(codeDigits('Code: 123 456 7'), '123456')
})

test('both requests are an email to support with the account ID and nothing else about the reader', () => {
  const id = 'user_3MsWg4kVAkB2Ra53zPq1ToKDiVL'
  const data = accountDataRequest(id)
  const url = new URL(data.href)
  assert.equal(url.protocol, 'mailto:')
  assert.equal(url.pathname, CONTACT_EMAIL)
  assert.deepEqual([...url.searchParams.entries()], [['subject', `Send me my Vesconte data (${id})`], ['body', `Account ID: ${id}`]])
  assert.equal(data.title, 'A copy of my data')
  assert.equal(data.line, `Opens an email to ${CONTACT_EMAIL}, answered within one month.`)
  for (const wrong of [null, undefined, '', 'user_', 'user_abc&cc=x@y.z', 'sess_1']) {
    assert.equal(accountDataRequest(wrong).href, `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Send me my Vesconte data')}`)
  }
  assert.equal(accountDeleteRequest(id).title, ACCOUNT_DELETION_COPY.title)
  assert.ok(accountDeleteRequest(id).href.includes(id))
})

// `tests/site-copy-lint.test.ts` holds every state to the PromptPanel budgets; the account's own keep these too.
const BANNED = /\b(platform|backend|cron|rather than|we do not|sorry|please|oops|unfortunately|soon|coming|because|so that|in case|welcome|enjoy|subscription)\b/i
const entries = (Object.entries(STATE_COPY) as Array<[StateId, StateCopy]>).filter(([id]) => id.startsWith('account.'))
const FILLED = { name: 'ada.marlow@example.com', count: '3 other devices' }

test('an account state still fits once the reader’s own words are in it, and always has a way out', () => {
  assert.ok(entries.length >= 20, `${entries.length} states`)
  for (const [id] of entries) {
    const entry = stateCopy(id, FILLED)
    assert.ok(words(entry.title).length <= 6, `${id}: title "${entry.title}"`)
    if (entry.description) {
      assert.equal(sentences(entry.description.replaceAll(FILLED.name, 'Claude')).length, 1, `${id}: one sentence`)
      assert.ok(words(entry.description).length <= 14, `${id}: description`)
    }
    // A question before an act always has a way out; a failure has one thing to do.
    if (entry.status === 'warning') assert.ok(id.endsWith('-confirm') && entry.primary && entry.secondary, id)
    if (entry.status === 'error') assert.ok(entry.primary && entry.secondary === undefined, id)
    assert.equal(entry.note, undefined, id)
  }
})

test('every word of the account is short, factual and without the banned phrases', () => {
  const all: string[] = []
  const collect = (value: unknown) => {
    if (typeof value === 'string') all.push(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(collect)
  }
  collect(ACCOUNT_COPY)
  for (const [, { title, description, statusLabel, primary, secondary, section }] of entries) collect([title, description, statusLabel, primary, secondary, section])
  assert.ok(all.length > 150)
  for (const text of all) {
    assert.doesNotMatch(text, BANNED, text)
    assert.doesNotMatch(text, /[!?—&]|e\.g\.|\bwe\b/i, text)
    for (const sentence of sentences(text)) assert.ok(words(sentence).length <= 20, text)
  }
})

test('the AI blocks say what they must, and never offer a subscription as a way in', () => {
  const { app, key } = ACCOUNT_COPY.ai
  // Read by someone already signed in here, so it says where the signing in happens.
  assert.match(app.line, /once you sign in from that app\. It only reads\.$/)
  // It says what the reader does, never what they do not need.
  assert.doesNotMatch(app.line, /token/)
  // Who pays is said before a key is saved, and still said once one is.
  assert.match(key.line, /^Your own API key from Anthropic \(Claude\), OpenAI \(ChatGPT\) or xAI \(Grok\)/)
  assert.match(key.line, /The provider bills you\.$/)
  assert.match(STATE_COPY['account.connection.allow-confirm'].description, /accepts again every permission \{name\} still holds/)
  const facts = key.facts.map((fact) => fact.line).join(' ')
  assert.match(facts, /provider bills you/)
  assert.match(facts, /Checked before it is saved, never shown again/)
  assert.match(facts, /only for Vesconte, with a spending limit/)
  // Nothing is said about where a key is kept until there is a store to describe.
  assert.ok(key.facts.every((fact) => !/storage/i.test(fact.label)))
  assert.match(STATE_COPY['account.key.remove-confirm'].description, /still works at \{name\} until you revoke it there/)
})

test('a brace never reaches the page', () => {
  assert.equal(fillCopy('API key ending {last}', { last: '4f2a' }), 'API key ending 4f2a')
  assert.throws(() => fillCopy('API key ending {last}'))
  assert.throws(() => stateCopy('account.key.remove-confirm'))
  for (const [id] of entries) {
    const entry = stateCopy(id, FILLED)
    assert.doesNotMatch(`${entry.title}${entry.description ?? ''}`, /[{}]/, id)
  }
})

test('the page and every dialog over it are out of the site’s click capture', () => {
  assert.match(readRepoFile('lib/analytics.ts'), /const UNCAPTURED = '\[data-analytics-ignore\], \.analytics-ignore'/)
  assert.match(readRepoFile('components/account/AccountContainer.tsx'), /data-account-root="" data-analytics-ignore=""/)
  for (const file of ['components/account/parts/Sheet.tsx', 'components/account/AccountPlanActions.tsx']) assert.match(readRepoFile(file), /<Dialog\b[\s\S]*?analytics-ignore/, file)
  assert.match(readRepoFile('lib/clerk-appearance.ts'), /modalContent: 'analytics-ignore /)
})

test('a provider key never touches React state, storage, a log or telemetry', () => {
  const source = readRepoFile('components/account/parts/KeyDialogs.tsx')
  assert.doesNotMatch(source, /localStorage|sessionStorage|console\.|track\(|posthog/i)
  // The field is uncontrolled: its value is read once, on saving, and emptied.
  assert.doesNotMatch(source, /onChange=\{\(event/)
  assert.match(source, /autoComplete="off"/)
  assert.match(source, /className="ph-no-capture"/)
  for (const file of walk('components/account/parts', /\.tsx?$/)) assert.doesNotMatch(readRepoFile(file), /@\/lib\/(analytics|telemetry|posthog)/, file)
})
