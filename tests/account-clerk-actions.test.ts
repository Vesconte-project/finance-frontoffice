import assert from 'node:assert/strict'
import test from 'node:test'
import { ACCOUNT_COPY } from '../lib/account/copy'
import { clerkAccount, type AccountService, type ClerkAddress, type ClerkSession, type ClerkUser } from '../lib/account/clerk-actions'
import type { AccountDevice, Read } from '../lib/account/model'

/*
 * What the account page does through Clerk (`lib/account/clerk-actions.ts`), over a stand-in that
 * keeps Clerk's three habits: a new user object after every change, a list of sessions remembered
 * for as long as that object lives (an empty one after a failed read included), and a change
 * answered as made while there is no connection.
 */

type Row = { id: string; address: string; verified: boolean }
const refusal = (code: string, status = 422) => Object.assign(new Error(code), { status, errors: [{ code, message: code }] })
const closed = () => Object.assign(new Error('closed'), { code: 'reverification_cancelled' })

function stand(options: { others?: string[] } = {}) {
  const now = {
    online: true,
    open: ['this', ...(options.others ?? ['phone', 'old'])],
    /** Sessions Clerk says it ended and did not. */
    stuck: new Set<string>(),
    rows: [{ id: 'idn_1', address: 'ada.marlow@example.com', verified: true }] as Row[],
    listFails: 0,
    /** Clerk asks who the reader is; what they do about it. `open` leaves the window standing. */
    check: null as 'pass' | 'close' | 'open' | null,
    /** Clerk's one window. A second change that needs it takes it over, and the first is never answered. */
    window: null as { pass(): void; close(): void } | null,
    windows: 0,
    refuse: {} as Record<string, Error | undefined>,
    calls: [] as string[],
    drawn: [] as Array<Read<readonly AccountDevice[]>>,
    server: 0,
    user: null as ClerkUser | null,
  }
  function act(name: string) {
    now.calls.push(name)
    const refused = now.refuse[name.split(' ')[0]]
    if (refused) throw refused
  }
  /** Clerk's answer to a change carries the account: a new object. */
  const answered = () => { now.user = user() }
  const address = (row: Row): ClerkAddress => ({
    id: row.id,
    emailAddress: row.address,
    verification: { status: row.verified ? 'verified' : 'unverified' },
    linkedTo: [],
    async prepareVerification() { act(`code ${row.id}`); answered() },
    async attemptVerification({ code }) {
      act(`verify ${row.id} ${code}`)
      now.rows = now.rows.map((each) => each.id === row.id ? { ...each, verified: true } : each)
      answered()
      return address({ ...row, verified: true })
    },
    async destroy() { act(`remove ${row.id}`); now.rows = now.rows.filter((each) => each.id !== row.id); answered() },
  })
  function user(): ClerkUser {
    let remembered: Promise<readonly ClerkSession[]> | null = null
    return {
      id: 'user_1', firstName: 'Ada', lastName: 'Marlow', imageUrl: '', hasImage: false, primaryEmailAddressId: 'idn_1', passwordEnabled: true, createdAt: null,
      emailAddresses: now.rows.map(address),
      externalAccounts: [],
      async reload() { act('reload'); answered() },
      async update(params) { act(`update ${JSON.stringify(params)}`); answered() },
      async setProfileImage() { act('photo') },
      async createEmailAddress({ email }) { act(`add ${email}`); const id = `idn_${now.rows.length + 1}`; now.rows.push({ id, address: email, verified: false }); answered(); return { id } },
      async updatePassword(params) { act(`password ${params.signOutOfOtherSessions}`); if (params.signOutOfOtherSessions) now.open = ['this']; answered() },
      async createExternalAccount() { act('google'); return { verification: null } },
      getSessions() {
        return remembered ??= (async () => {
          now.calls.push('list')
          if (now.listFails > 0) { now.listFails -= 1; return [] }
          return now.open.map((id): ClerkSession => ({
            id, status: 'active', lastActiveAt: new Date('2026-12-19T14:30:00Z'), latestActivity: {},
            async revoke() { act(`end ${id}`); if (!now.stuck.has(id)) now.open = now.open.filter((each) => each !== id) },
          }))
        })()
      },
    }
  }
  now.user = user()
  const service: AccountService = {
    user: () => now.user,
    sessionId: () => 'this',
    signOut: async () => { act('sign-out') },
    async recheck(change) {
      if (now.check === 'close') throw closed()
      if (now.check === 'pass') { now.calls.push('checked'); now.check = null }
      if (now.check === 'open') {
        await new Promise<void>((resolve, reject) => {
          now.windows += 1
          now.window = {
            pass: () => { now.window = null; now.check = null; resolve() },
            close: () => { now.window = null; reject(closed()) },
          }
        })
      }
      return change()
    },
    online: () => now.online,
    showDevices: (devices) => { now.drawn.push(devices) },
    readServer: () => { now.server += 1 },
    apps: { blockConnection: async (id) => { act(`block ${id}`); return OK }, allowConnection: async (id) => { act(`allow ${id}`); return OK }, retryAi: () => { act('apps') } },
    forgetKey: async () => { act('forget-key') },
    google: { open: false, back: () => 'https://example.com/account', go: () => assert.fail('left the page') },
    deletion: {
      fetcher: async (path, init) => { act(`${init?.method ?? 'GET'} ${path}`); return Response.json({}, { status: 201 }) },
      ownAccount: async () => { act('own-account') },
      freshToken: async () => { act('token') },
      leave: () => { now.calls.push('leave') },
    },
  }
  const account = clerkAccount(service)
  const listed = () => {
    const last = now.drawn.at(-1)
    return last?.status === 'ready' ? last.value.map(({ id }) => id) : last?.status
  }
  return { now, ...account, listed }
}

const OK = { ok: true } as const
const FAILED = { ok: false, reason: 'failed' }

test('the list of devices is read again after it failed, though Clerk remembers the empty answer', async () => {
  const { now, actions, readDevices, listed } = stand()
  now.listFails = 1
  await readDevices()
  assert.equal(listed(), 'failed')
  actions.retryDevices()
  assert.equal(listed(), 'loading')
  await new Promise(setImmediate)
  assert.deepEqual(listed(), ['this', 'phone', 'old'])
  assert.deepEqual(now.calls, ['list', 'reload', 'list'])
})

test('a device is signed out only when it is gone from a new list', async () => {
  const { now, actions, readDevices, listed } = stand()
  await readDevices()
  assert.deepEqual(await actions.signOutDevice('phone'), OK)
  assert.deepEqual(listed(), ['this', 'old'])
  now.stuck.add('old')
  assert.deepEqual(await actions.signOutDevice('old'), FAILED)
  assert.deepEqual(listed(), ['this', 'old'])
  assert.deepEqual(await actions.signOutDevice('nobody'), FAILED)
})

test('a device that left meanwhile is signed out, whatever Clerk answered', async () => {
  const { now, actions, readDevices } = stand()
  await readDevices()
  now.open = ['this', 'old']
  now.refuse.end = refusal('resource_not_found', 404)
  assert.deepEqual(await actions.signOutDevice('phone'), OK)
})

test('signing out the others fails if any is still open, one that signed in meanwhile included', async () => {
  const one = stand()
  await one.readDevices()
  one.now.stuck.add('old')
  assert.deepEqual(await one.actions.signOutOthers(), FAILED)
  assert.deepEqual(one.listed(), ['this', 'old'])
  one.now.stuck.clear()
  assert.deepEqual(await one.actions.signOutOthers(), OK)
  assert.deepEqual(one.listed(), ['this'])
  assert.ok(!one.now.calls.includes('end this'))

  const two = stand()
  await two.readDevices()
  two.now.open.push('new')
  assert.deepEqual(await two.actions.signOutOthers(), FAILED)
  assert.deepEqual(two.listed(), ['this', 'new'])
})

test('when the list cannot be read again, each answer stands and the list says it did not load', async () => {
  const { now, actions, readDevices, listed } = stand()
  await readDevices()
  now.listFails = 1
  assert.deepEqual(await actions.signOutOthers(), OK)
  assert.equal(listed(), 'failed')
})

test('a closed identity check changes nothing and is cancelled', async () => {
  const { now, actions, readDevices } = stand()
  now.rows.push({ id: 'idn_2', address: 'second@example.com', verified: true })
  await now.user?.reload()
  await readDevices()
  now.calls.length = 0
  now.check = 'close'
  for (const press of [
    () => actions.signOutDevice('phone'), () => actions.signOutOthers(), () => actions.addEmail('new@example.com'), () => actions.makePrimary('idn_2'),
    () => actions.removeEmail('idn_2'), () => actions.savePassword({ password: 'a long one', signOutOthers: true }), () => actions.unlinkGoogle(),
  ]) assert.deepEqual(await press(), { ok: false, reason: 'cancelled' })
  assert.deepEqual(now.calls, [])
  now.check = 'pass'
  assert.deepEqual(await actions.makePrimary('idn_2'), OK)
  assert.deepEqual(now.calls, ['checked', 'update {"primaryEmailAddressId":"idn_2"}'])
})

test('two changes that both need the identity check are both answered, by one check', async () => {
  const { now, actions, readDevices, listed } = stand()
  now.rows.push({ id: 'idn_2', address: 'second@example.com', verified: true })
  await now.user?.reload()
  await readDevices()
  now.check = 'open'
  const presses = [actions.signOutDevice('phone'), actions.signOutDevice('old'), actions.makePrimary('idn_2')]
  await new Promise(setImmediate)
  assert.equal(now.windows, 1)
  now.window?.pass()
  assert.deepEqual(await Promise.all(presses), [OK, OK, OK])
  assert.equal(now.windows, 1)
  assert.deepEqual(now.open, ['this'])
  assert.deepEqual(listed(), ['this'])
})

test('closing the identity check lets go of every change that waited for it, and of none after it', async () => {
  const { now, actions, readDevices } = stand()
  await readDevices()
  now.check = 'open'
  const presses = [actions.signOutDevice('phone'), actions.signOutDevice('old')]
  await new Promise(setImmediate)
  now.window?.close()
  const cancelled = { ok: false, reason: 'cancelled' }
  assert.deepEqual(await Promise.all(presses), [cancelled, cancelled])
  assert.equal(now.windows, 1)
  assert.deepEqual(now.open, ['this', 'phone', 'old'])

  const again = actions.signOutDevice('phone')
  await new Promise(setImmediate)
  assert.equal(now.windows, 2)
  now.window?.pass()
  assert.deepEqual(await again, OK)
})

test('a change that is refused does not hold the one that waited for it', async () => {
  const { now, actions } = stand()
  now.rows.push({ id: 'idn_2', address: 'second@example.com', verified: true })
  await now.user?.reload()
  now.refuse.add = refusal('internal_error', 500)
  assert.deepEqual(await Promise.all([actions.addEmail('new@example.com'), actions.makePrimary('idn_2')]), [FAILED, OK])
})

test('a name and a photo need no identity check', async () => {
  const { now, actions } = stand()
  now.check = 'close'
  assert.deepEqual(await actions.saveName({ firstName: ' Ada ', lastName: '' }), OK)
  assert.deepEqual(await actions.savePhoto(null), OK)
  // Clerk answers a picture without the account, so it is asked for.
  assert.deepEqual(now.calls, ['update {"firstName":"Ada","lastName":""}', 'photo', 'reload'])
})

test('an address is added, sent a code and verified; one still waiting is not added twice', async () => {
  const { now, actions } = stand()
  now.refuse.code = refusal('too_many_requests', 429)
  assert.deepEqual(await actions.addEmail(' New@example.com '), { ok: false, reason: 'limited' })
  now.refuse = {}
  const added = await actions.addEmail('new@example.com')
  assert.deepEqual(added, { ok: true, emailId: 'idn_2' })
  assert.deepEqual(now.calls, ['add New@example.com', 'code idn_2', 'code idn_2'])
  now.refuse.verify = refusal('form_code_incorrect')
  assert.equal((await actions.verifyEmail('idn_2', '111111') as { field?: string }).field, 'code')
  // Verified in another window: what the reader wanted.
  now.refuse.verify = refusal('verification_already_verified', 400)
  assert.deepEqual(await actions.verifyEmail('idn_2', '424242'), OK)
})

test('a code asked for an address verified meanwhile says so, and the account is read again', async () => {
  const { now, actions } = stand()
  now.rows.push({ id: 'idn_2', address: 'new@example.com', verified: false })
  await now.user!.reload()
  now.rows[1].verified = true
  now.calls.length = 0
  now.refuse.code = refusal('verification_already_verified', 400)
  assert.deepEqual(await actions.sendCode('idn_2'), { ok: false, reason: 'field', field: 'email', message: ACCOUNT_COPY.email.noCode })
  assert.deepEqual(now.calls, ['code idn_2', 'reload'])
  assert.equal(now.user!.emailAddresses[1].verification?.status, 'verified')
})

test('the password honours the choice about the other devices, and the list is read again', async () => {
  const { now, actions, readDevices, listed } = stand()
  await readDevices()
  assert.deepEqual(await actions.savePassword({ password: 'a long one', signOutOthers: false }), OK)
  assert.deepEqual(now.open, ['this', 'phone', 'old'])
  assert.deepEqual(await actions.savePassword({ password: 'a long one', signOutOthers: true }), OK)
  await new Promise(setImmediate)
  assert.deepEqual(listed(), ['this'])
  assert.deepEqual(now.calls.filter((call) => call.startsWith('password')), ['password false', 'password true'])
})

test('without a connection nothing is said to have been made, though Clerk would say so', async () => {
  const { now, actions, readDevices, listed } = stand()
  await readDevices()
  now.online = false
  now.calls.length = 0
  for (const press of [
    () => actions.saveName({ firstName: 'Ada', lastName: '' }), () => actions.addEmail('new@example.com'), () => actions.savePassword({ password: 'a long one', signOutOthers: true }),
    () => actions.signOutDevice('phone'), () => actions.signOutOthers(), () => actions.signOut(),
  ]) assert.deepEqual(await press(), FAILED)
  assert.deepEqual(now.calls, [])
  await readDevices()
  assert.equal(listed(), 'failed')
})

test('Google is not linked while it is off', async () => {
  const { now, actions } = stand()
  assert.deepEqual(await actions.linkGoogle(), FAILED)
  assert.deepEqual(now.calls, [])
})

test('the key of the reader’s AI is forgotten by this browser, offline too, and nobody is asked', async () => {
  const { now, actions } = stand()
  now.online = false
  assert.deepEqual(await actions.disconnectKey(), OK)
  assert.deepEqual([now.calls, now.server], [['forget-key'], 0])
})

test('the AI apps are changed and read again by their own service, and Clerk is asked for nothing', async () => {
  const { now, actions } = stand()
  assert.deepEqual([await actions.blockConnection('1'), await actions.allowConnection('2')], [OK, OK])
  actions.retryAi()
  assert.deepEqual([now.calls, now.server], [['block 1', 'allow 2', 'apps'], 0])
})

test('signing out says so when Clerk refuses, and the plan is read again by the server', async () => {
  const { now, actions } = stand()
  now.refuse['sign-out'] = refusal('internal_error', 500)
  assert.deepEqual(await actions.signOut(), FAILED)
  now.refuse = {}
  assert.deepEqual(await actions.signOut(), OK)
  actions.retryPlan()
  assert.equal(now.server, 1)
})

test('the account is asked for from the reader’s own session, and the page leaves only once it is closed', async () => {
  const { now, actions } = stand()
  assert.deepEqual(await actions.deleteAccount(), OK)
  assert.deepEqual(now.calls, ['own-account', 'POST /api/platform/removals', 'leave'])

  // Neither offline nor in an organization's session that will not change does the ask go out.
  now.calls.length = 0
  now.refuse['own-account'] = refusal('organization_not_found', 404)
  assert.deepEqual(await actions.deleteAccount(), FAILED)
  now.online = false
  assert.deepEqual(await actions.deleteAccount(), FAILED)
  assert.deepEqual(now.calls, ['own-account'])
})

test('whether the account can be deleted here is read again with the rest of the server’s answers', () => {
  const { now, actions } = stand()
  actions.retryDeletion()
  assert.equal(now.server, 1)
})
