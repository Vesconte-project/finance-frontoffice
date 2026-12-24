import assert from 'node:assert/strict'
import test from 'node:test'
import { accountAddress, sectionOfPath } from '../lib/account/address'
import {
  accountDevices, accountPerson, accountSignIn, actionRefusal, refusalCode,
  type ClerkDevice, type ClerkEmail, type ClerkExternalAccount, type ClerkPerson,
} from '../lib/account/clerk-model'

/*
 * Clerk's account in the page's own terms (`lib/account/clerk-model.ts`). The shapes are written by
 * hand and invented; `components/account/AccountContainer.tsx` hands the same functions Clerk's
 * real resources, so the type check holds these shapes to the installed ones.
 */

const VERIFIED = { status: 'verified' }
const email = (id: string, emailAddress: string, more: Partial<ClerkEmail> = {}): ClerkEmail => ({ id, emailAddress, verification: VERIFIED, linkedTo: [], ...more })
const google = (more: Partial<ClerkExternalAccount> = {}): ClerkExternalAccount => ({ id: 'eac_1', provider: 'google', emailAddress: 'ada.g@example.com', verification: VERIFIED, ...more })
const ada: ClerkPerson = {
  id: 'user_1',
  firstName: 'Ada',
  lastName: 'Marlow',
  imageUrl: 'https://img.example.com/drawn-by-clerk',
  hasImage: false,
  primaryEmailAddressId: 'idn_2',
  emailAddresses: [
    email('idn_1', 'first@example.com', { verification: { status: 'unverified' } }),
    email('idn_2', 'ada.marlow@example.com'),
    email('idn_3', 'ada.g@example.com', { linkedTo: [{ id: 'eac_1', type: 'oauth_google' }] }),
    email('idn_4', 'never.asked@example.com', { verification: null }),
  ],
  externalAccounts: [],
  passwordEnabled: true,
  createdAt: new Date('2026-03-14T10:00:00Z'),
}

/** As Clerk serves it: the address of the machine is on every session. */
const session = (id: string, activity: Record<string, unknown> = {}, more: Partial<ClerkDevice> = {}): ClerkDevice => {
  const latestActivity = { id: `act_${id}`, browserName: 'Chrome', browserVersion: '143.0', deviceType: 'Macintosh', ipAddress: '192.0.2.10', city: 'Example City', country: 'EX', isMobile: false, ...activity }
  return { id, status: 'active', lastActiveAt: new Date('2026-12-19T14:30:00Z'), latestActivity, ...more }
}

test('the reader: name, addresses with the primary one first, and the day the account was opened', () => {
  const person = accountPerson(ada)
  assert.ok(person)
  assert.equal(person.id, 'user_1')
  assert.equal(person.name, 'Ada Marlow')
  assert.equal(person.openedAt, '2026-03-14T10:00:00.000Z')
  assert.deepEqual(person.emails, [
    { id: 'idn_2', address: 'ada.marlow@example.com', primary: true, verified: true, linked: false },
    { id: 'idn_1', address: 'first@example.com', primary: false, verified: false, linked: false },
    { id: 'idn_3', address: 'ada.g@example.com', primary: false, verified: true, linked: true },
    { id: 'idn_4', address: 'never.asked@example.com', primary: false, verified: false, linked: false },
  ])
})

test('a reader without a name has none, and spaces are not one', () => {
  for (const [firstName, lastName, name] of [[null, null, null], ['  ', '', null], ['Ada', null, 'Ada'], [null, ' Marlow ', 'Marlow']] as const) {
    assert.equal(accountPerson({ ...ada, firstName, lastName })?.name, name)
  }
})

test("only a picture of the reader's own is a photo: the one Clerk draws for everybody is not", () => {
  assert.equal(accountPerson(ada)?.photoUrl, null)
  assert.equal(accountPerson({ ...ada, hasImage: true })?.photoUrl, ada.imageUrl)
})

test('an account without any address is an answer that did not arrive, not a reader without a name', () => {
  assert.equal(accountPerson({ ...ada, firstName: null, lastName: null, emailAddresses: [], createdAt: null }), null)
})

test('ways in: the password and the Google account, a finished link before one that never was', () => {
  assert.deepEqual(accountSignIn(ada), { hasPassword: true, google: null })
  assert.deepEqual(accountSignIn({ passwordEnabled: false, externalAccounts: [google()] }), { hasPassword: false, google: { id: 'eac_1', email: 'ada.g@example.com', verified: true } })
  const unfinished = google({ id: 'eac_0', verification: { status: 'unverified' } })
  assert.equal(accountSignIn({ passwordEnabled: true, externalAccounts: [unfinished, google()] }).google?.id, 'eac_1')
  assert.deepEqual(accountSignIn({ passwordEnabled: true, externalAccounts: [unfinished] }).google, { id: 'eac_0', email: 'ada.g@example.com', verified: false })
  // Both spellings Clerk uses for a provider; another provider is not Google.
  assert.equal(accountSignIn({ passwordEnabled: true, externalAccounts: [google({ provider: 'oauth_google' })] }).google?.id, 'eac_1')
  assert.equal(accountSignIn({ passwordEnabled: true, externalAccounts: [google({ provider: 'github' })] }).google, null)
})

test('a device says what it is and where, and nothing it does not know', () => {
  const devices = accountDevices([
    session('sess_1'),
    session('sess_2', { browserName: 'Safari', deviceType: 'iPhone', city: undefined, isMobile: true }),
    session('sess_3', { browserName: undefined, deviceType: undefined, city: undefined, country: undefined }),
    session('sess_4', { browserName: 'Unknown', deviceType: 'Windows', city: ' ', country: 'EX' }),
  ], 'sess_1')
  assert.deepEqual(devices, [
    { id: 'sess_1', current: true, label: 'Chrome on macOS', kind: 'desktop', place: 'Example City, EX', lastActiveAt: '2026-12-19T14:30:00.000Z' },
    { id: 'sess_2', current: false, label: 'Safari on iPhone', kind: 'phone', place: 'EX', lastActiveAt: '2026-12-19T14:30:00.000Z' },
    { id: 'sess_3', current: false, label: null, kind: 'desktop', place: null, lastActiveAt: '2026-12-19T14:30:00.000Z' },
    { id: 'sess_4', current: false, label: 'Windows', kind: 'desktop', place: 'EX', lastActiveAt: '2026-12-19T14:30:00.000Z' },
  ])
})

test('no IP address crosses into the page', () => {
  const out = JSON.stringify([accountPerson(ada), accountSignIn(ada), accountDevices([session('sess_1'), session('sess_2', { ipAddress: '2001:db8::1' })], 'sess_1')])
  assert.doesNotMatch(out, /192\.0\.2|2001:db8|ip_?address/i)
})

test('an empty list, or one without this device, is a read that failed and never "no devices"', () => {
  assert.equal(accountDevices([], 'sess_1'), null)
  assert.equal(accountDevices([session('sess_2')], 'sess_1'), null)
  assert.equal(accountDevices([session('sess_1')], null), null)
  assert.equal(accountDevices([session('sess_1', {}, { status: 'revoked' })], 'sess_1'), null)
})

test('a session that ended is not a device signed in', () => {
  const open = accountDevices([session('sess_1'), ...['revoked', 'ended', 'expired', 'removed', 'abandoned', 'replaced'].map((status) => session(`sess_${status}`, {}, { status })), session('sess_new', {}, { status: 'pending' })], 'sess_1')
  assert.deepEqual(open?.map(({ id }) => id), ['sess_1', 'sess_new'])
})

/** Clerk's error for a refused request. */
const refused = (code: string, more: { status?: number; paramName?: string; longMessage?: string; message?: string } = {}) =>
  Object.assign(new Error(more.message ?? 'Refused'), {
    status: more.status ?? 422,
    errors: [{ code, message: more.message ?? 'Refused', longMessage: more.longMessage, meta: { paramName: more.paramName } }],
  })

test('closing the identity check is not an error', () => {
  // The re-check throws an error with a code of its own and no list of reasons.
  assert.deepEqual(actionRefusal(Object.assign(new Error('User cancelled'), { code: 'reverification_cancelled' })), { ok: false, reason: 'cancelled' })
})

test('too many tries is told apart from a failure', () => {
  for (const error of [refused('too_many_requests', { status: 429 }), refused('anything_else', { status: 429 }), refused('user_locked', { status: 403 })]) {
    assert.deepEqual(actionRefusal(error), { ok: false, reason: 'limited' })
  }
})

test('a reason about one field is told at that field, in our words', () => {
  for (const [code, field, words] of [
    ['form_code_incorrect', 'code', /code is not right/],
    ['verification_expired', 'code', /Send a new one/],
    ['form_identifier_exists', 'email', /Another account uses/],
    ['last_required_identification_deletion_failed', 'email', /last way to sign in/],
    ['delete_linked_identification_disallowed', 'email', /unlink Google/],
    ['form_password_pwned', 'password', /data leak/],
    ['form_password_length_too_short', 'password', /8/],
    ['image_too_large', 'photo', /10 MB/],
  ] as const) {
    const refusal = actionRefusal(refused(code, { longMessage: 'The words of the service' }))
    assert.equal(refusal.reason, 'field', code)
    assert.ok(refusal.reason === 'field' && refusal.field === field && words.test(refusal.message), code)
  }
  assert.deepEqual(actionRefusal(refused('form_param_format_invalid', { paramName: 'email_address' })).reason, 'field')
})

test('a picture Clerk cannot read is about the picture; the same code elsewhere is only a failure', () => {
  assert.equal(actionRefusal(refused('request_body_invalid', { status: 400 }), 'photo').reason, 'field')
  assert.deepEqual(actionRefusal(refused('request_body_invalid', { status: 400 }), 'name'), { ok: false, reason: 'failed' })
})

test('a rule this page does not know keeps the words of Clerk, at the field it names', () => {
  assert.deepEqual(
    actionRefusal(refused('form_password_no_number', { paramName: 'password', message: 'Short.', longMessage: 'Passwords must contain at least one number.' })),
    { ok: false, reason: 'field', field: 'password', message: 'Passwords must contain at least one number.' },
  )
})

test('anything else failed, without the words of the service', () => {
  for (const error of [refused('internal_error', { status: 500, longMessage: 'trace 123' }), refused('constructor'), refused('x', { paramName: 'toString' }), new Error('Failed to fetch'), 'text', null, undefined, { errors: [] }, { errors: [null] }]) {
    assert.deepEqual(actionRefusal(error), { ok: false, reason: 'failed' })
  }
  assert.equal(refusalCode(refused('verification_already_verified')), 'verification_already_verified')
  assert.equal(refusalCode(new Error('x')), null)
})

test('the addresses of the page, and the ones Clerk’s own profile used here', () => {
  assert.deepEqual(accountAddress(), { section: 'overview', moved: false })
  for (const section of ['security', 'connections', 'plan'] as const) assert.deepEqual(accountAddress([section]), { section, moved: false })
  for (const old of [['billing'], ['billing', 'plans'], ['billing', 'credit-history'], ['billing', 'statement', 'stmt_1'], ['billing', 'payment-attempt', 'pay_1']]) {
    assert.deepEqual(accountAddress(old), { section: 'plan', moved: true }, old.join('/'))
  }
  assert.deepEqual(accountAddress(['api-keys']), { section: 'connections', moved: true })
  for (const none of [['overview'], ['Security'], ['security', 'x'], ['plan', 'x'], ['toString'], ['__proto__'], ['']]) assert.equal(accountAddress(none), null, none.join('/'))
  assert.equal(sectionOfPath('/account'), 'overview')
  assert.equal(sectionOfPath('/account/security/'), 'security')
  assert.equal(sectionOfPath('/account/nothing'), 'overview')
})
