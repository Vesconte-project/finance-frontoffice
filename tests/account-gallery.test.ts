import assert from 'node:assert/strict'
import test from 'node:test'
import { fakeAccount, forcedAnswer, SAMPLE_CODE, type ForcedAnswer, TAKEN_EMAIL } from '../app/(app)/qa/account/fake-account'
import { accountAi } from '../lib/account/ai-room'
import type { AccountModel, ActionResult, AiOpen } from '../lib/account/model'
import { ACCOUNT_COPY } from '../lib/account/copy'
import { accountSample, ACCOUNT_STATES, CLOSING_SAMPLES, closingSample, SAMPLE_NOW, type AccountState } from '../lib/qa/account-sample'
import { stateGalleryEnabled } from '../lib/qa/state-gallery'
import { readRepoFile } from './copy-scan'

const PAGES = ['app/(app)/qa/account/page.tsx', 'app/(app)/qa/account/closing/page.tsx', 'app/(app)/qa/account/house/[[...section]]/page.tsx']
const samples = ACCOUNT_STATES.map((state) => [state, accountSample(state)] as const)

/** Every string of a sample, with where it is. The photo is a picture written as text. */
function strings(value: unknown, path = ''): Array<{ path: string; text: string }> {
  if (typeof value === 'string') return path.endsWith('.photoUrl') ? [] : [{ path, text: value }]
  if (value === null || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, inner]) => strings(inner, `${path}.${key}`))
}

const devicesOf = (model: AccountModel) => {
  assert.equal(model.devices.status, 'ready')
  return model.devices.status === 'ready' ? model.devices.value : []
}
/** The state of the two AI reads: the apps, then the keys. */
const aiReads = ({ ai }: AccountModel) => (ai.status === 'ready' ? [ai.connections.status, ai.key.status] : assert.fail())
const planOf = (state: AccountState) => {
  const { plan } = accountSample(state)
  assert.equal(plan.status, 'ready', state)
  return plan.status === 'ready' ? plan.value : assert.fail()
}
const rowStates = (state: AccountState) => planOf(state).rows.map((row) => row.state)
const fieldOf = (result: ActionResult) => (result.ok === false && result.reason === 'field' ? result.field : null)
const account = (state: AccountState, forced: ForcedAnswer | null = null) => fakeAccount(state, { forced, delayMs: 0 })

test('the account gallery is refused on Vercel production, whatever the variable says', () => {
  assert.equal(stateGalleryEnabled({ STATE_GALLERY: 'true', VERCEL_ENV: 'production' }), false)
  assert.equal(stateGalleryEnabled({ STATE_GALLERY: 'true', VERCEL_ENV: 'preview' }), true)
  for (const page of PAGES) {
    const source = readRepoFile(page)
    // The refusal comes before the page reads or draws anything.
    assert.match(source, /export default (?:async )?function \w+\([^\n]*\) \{\n {2}if \(!stateGalleryEnabled\(\)\) notFound\(\)/, page)
    assert.match(source, /robots: \{ index: false, follow: false \}/, page)
    assert.match(source, /export const dynamic = 'force-dynamic'/, page)
  }
})

test('the gallery draws the page the product draws', () => {
  const page = /import AccountPage from '@\/components\/account\/AccountPage'/
  assert.match(readRepoFile('app/(app)/qa/account/AccountStage.tsx'), page)
  assert.match(readRepoFile('components/account/AccountContainer.tsx'), page)
  const closing = /import ClosingPage from '@\/components\/account\/closing\/ClosingPage'/
  assert.match(readRepoFile('app/(app)/qa/account/closing/ClosingStage.tsx'), closing)
  assert.match(readRepoFile('components/account/AccountContainer.tsx'), closing)
})

test('every sample is one consistent account', () => {
  for (const [state, model] of samples) {
    const { person, signIn, devices } = model
    const primary = person.emails.filter((email) => email.primary)
    assert.equal(primary.length, 1, `${state}: one primary email`)
    assert.equal(primary[0].verified, true, `${state}: the primary email is verified`)
    assert.equal(new Set(person.emails.map((email) => email.id)).size, person.emails.length, `${state}: email ids`)
    assert.match(person.id, /^user_[A-Za-z0-9]+$/, state)
    assert.equal(person.name, [person.firstName, person.lastName].filter(Boolean).join(' ') || null, state)
    // A linked address is the Google account's own, and a link that works brings it.
    for (const email of person.emails.filter((candidate) => candidate.linked)) assert.equal(email.address, signIn.google?.email, state)
    if (signIn.google?.verified) assert.ok(person.emails.some((email) => email.linked), `${state}: the Google address is listed`)
    if (devices.status === 'ready') {
      assert.equal(devices.value.filter((device) => device.current).length, 1, `${state}: one current device`)
      assert.equal(devices.value[0].current, true, `${state}: this device comes first`)
      assert.equal(new Set(devices.value.map((device) => device.id)).size, devices.value.length, `${state}: device ids`)
    }
  }
})

test('every watchlist holds invented codes, each once', () => {
  const sizes: Record<string, number> = {}
  for (const [state, { work }] of samples) {
    if (work.watchlist.status !== 'ready') continue
    const tickers = work.watchlist.value
    sizes[state] = tickers.length
    assert.equal(new Set(tickers).size, tickers.length, `${state}: one row for each company`)
    for (const ticker of tickers) assert.match(ticker, /^QA[A-Z]{1,3}$/, `${state}: ${ticker}`)
  }
  assert.deepEqual([sizes.free, sizes.pro, sizes.premium, sizes.long], [0, 14, 31, 1284])
})

test('no sample names a real address, host or IP', () => {
  for (const [state, model] of samples) {
    for (const { path, text } of strings(model)) {
      assert.doesNotMatch(text, /\b\d{1,3}(?:\.\d{1,3}){3}\b/, `${state}${path}: an IPv4 address`)
      assert.doesNotMatch(text, /\b[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){3,}/i, `${state}${path}: an IPv6 address`)
      // The part of an email before the @ also has dots, and is not a host.
      for (const [host] of text.replace(/[^\s@]+@/g, '').matchAll(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi)) {
        assert.match(host, /(?:^|\.)example\.(?:com|org|net)$/, `${state}${path}: ${host}`)
      }
    }
    if (model.person.photoUrl) assert.match(model.person.photoUrl, /^data:image\/svg\+xml,/, `${state}: the photo asks no host`)
  }
})

test('dates are counted from the fixed moment, never after it', () => {
  for (const [state, model] of samples) {
    for (const { path, text } of strings(model)) {
      if (!/At$/.test(path)) continue
      assert.match(text, /^\d{4}-\d{2}-\d{2}T/, `${state}${path}`)
      assert.ok(Date.parse(text) <= Date.parse(SAMPLE_NOW), `${state}${path} is after the sample's now`)
    }
  }
})

test('the plan rows say what each plan opens today', () => {
  const unreleased = ['not-open', 'not-open']
  assert.deepEqual(planOf('free').rows.map((row) => row.key), ['rankings', 'atlas', 'export', 'research', 'lab'])
  assert.deepEqual(rowStates('free'), ['plan', 'plan', 'plan', ...unreleased])
  for (const state of ['pro', 'premium', 'unnamed', 'new-plan'] as const) {
    assert.deepEqual(rowStates(state), ['open', 'open', 'open', ...unreleased], state)
    assert.equal(planOf(state).years, 'all', state)
    assert.equal(planOf(state).inForce, true, state)
  }
  // The one plan that runs the Model Lab today; an admin gives it, so nobody pays for it.
  assert.deepEqual(rowStates('internal'), ['open', 'open', 'open', 'not-open', 'open'])
  assert.deepEqual([planOf('internal').key, planOf('internal').inForce, planOf('internal').years, planOf('internal').billing.hasCustomer], ['internal', true, 'all', false])
  assert.deepEqual([planOf('free').key, planOf('free').inForce, planOf('free').years], ['free', false, 5])
  assert.deepEqual(planOf('free').billing, { ...planOf('pro').billing, hasCustomer: false, confirmedAt: null })
  assert.equal(planOf('unnamed').key, null)
  assert.deepEqual([planOf('past-due').key, planOf('past-due').inForce, planOf('past-due').years], ['pro', false, 5])
  assert.deepEqual(rowStates('past-due'), ['closed', 'closed', 'closed', ...unreleased])
  assert.equal(planOf('past-due').billing.hasCustomer, true)
})

test('each state shows what its name says', () => {
  assert.equal(devicesOf(accountSample('free')).length, 1)
  assert.deepEqual(accountSample('free').work.watchlist, { status: 'ready', value: [] })
  assert.equal(accountSample('free').person.photoUrl, null)
  assert.equal(devicesOf(accountSample('pro')).length, 4)
  assert.equal(accountSample('pro').person.emails.length, 2)
  assert.ok(accountSample('pro').signIn.google?.verified)
  assert.equal(accountSample('plan-failed').plan.status, 'failed')
  assert.equal(accountSample('devices-failed').devices.status, 'failed')
  assert.ok((accountSample('long').person.name ?? '').replace(/[^\p{L}]/gu, '').length >= 40)
  const { devices, plan, work, deletion } = accountSample('loading')
  assert.deepEqual([devices.status, plan.status, work.watchlist.status, deletion.status], ['loading', 'loading', 'loading', 'loading'])
  // Everywhere else the reader deletes the account on the page itself.
  const special: Partial<Record<AccountState, unknown>> = { loading: { status: 'loading' }, 'delete-failed': { status: 'failed' }, 'delete-by-email': { status: 'ready', value: 'support' } }
  for (const [state, model] of samples) assert.deepEqual(model.deletion, special[state] ?? { status: 'ready', value: 'here' }, state)
  // The AI section is in its full state only where the name says so: production has one state.
  for (const [state, model] of samples) assert.equal(model.ai.status, state.startsWith('ai-') ? 'ready' : 'being-built', state)
  const { ai } = accountSample('ai-open')
  assert.ok(ai.status === 'ready' && ai.connections.status === 'ready')
  assert.deepEqual(ai.connections.value.map((connection) => connection.status), ['active', 'blocked'])
  assert.deepEqual((['ai-open', 'ai-apps', 'ai-chat', 'ai-ended', 'ai-reload', 'ai-failed'] as const).map((state) => aiReads(accountSample(state))),
    [['ready', 'connected'], ['ready', 'being-built'], ['being-built', 'none'], ['ready', 'ended'], ['ready', 'connected'], ['failed', 'connected']])
})

test('each side of the AI room says what is so only once it is open to the reader', () => {
  const apps = { status: 'ready', value: [] } as const
  const here = { status: 'connected', until: 1, worksUntil: null } as const
  const room = (value: Partial<AiOpen>, person = 'user_1') => accountAi(person, { status: 'ready', value: { reader: 'user_1', apps: false, chat: null, preparedTests: false, ...value } }, apps, here)
  const BUILDING = { status: 'being-built' }
  const FRAME = 'https://ai.site.example'
  assert.deepEqual(room({}), BUILDING)
  assert.deepEqual(room({ preparedTests: true }), BUILDING)
  assert.deepEqual(room({ apps: true, preparedTests: true }), { status: 'ready', connections: apps, key: BUILDING, preparedTests: true })
  assert.deepEqual(room({ chat: FRAME, preparedTests: true }), { status: 'ready', connections: BUILDING, key: here, preparedTests: false })
  assert.deepEqual(room({ apps: true, chat: FRAME }), { status: 'ready', connections: apps, key: here, preparedTests: false })
  // An answer about somebody else, or none, opens nothing.
  assert.deepEqual(room({ apps: true, chat: FRAME }, 'user_2'), BUILDING)
  for (const status of ['loading', 'failed'] as const) assert.deepEqual(accountAi('user_1', { status }, apps, here), BUILDING)
  assert.match(readRepoFile('components/account/AccountContainer.tsx'), /ai: accountAi\(user\.id, aiOpen, appsRead, aiKey\),/)
})

test('an email is added, verified, made primary and removed', async () => {
  const { actions, read } = account('free')
  assert.equal(fieldOf(await actions.addEmail('not an address')), 'email')
  assert.equal(fieldOf(await actions.addEmail('Ada.Marlow@example.com')), 'email')
  assert.equal(fieldOf(await actions.addEmail(TAKEN_EMAIL)), 'email')
  const answer = await actions.addEmail('Ada.New@example.com')
  const added = read().person.emails.find((email) => email.address === 'ada.new@example.com')
  assert.ok(added && !added.verified && !added.primary)
  assert.deepEqual(answer, { ok: true, emailId: added.id }, 'the answer names the new address')
  assert.deepEqual(await actions.addEmail('ada.new@example.com'), answer, 'an address waiting for its code gets another')
  assert.equal(read().person.emails.length, 2)
  assert.equal(fieldOf(await actions.makePrimary(added.id)), 'email')
  assert.deepEqual(await actions.sendCode(added.id), { ok: true })
  assert.equal(fieldOf(await actions.verifyEmail(added.id, '000000')), 'code')
  assert.deepEqual(await actions.verifyEmail(added.id, SAMPLE_CODE), { ok: true })
  assert.deepEqual(await actions.makePrimary(added.id), { ok: true })
  assert.deepEqual(read().person.emails.map((email) => email.primary), [false, true])
  assert.equal(fieldOf(await actions.removeEmail(added.id)), 'email')
  assert.deepEqual(await actions.removeEmail(read().person.emails[0].id), { ok: true })
  assert.deepEqual(read().person.emails.map((email) => email.address), ['ada.new@example.com'])
  assert.equal(accountSample('free').person.emails.length, 1, 'the sample itself never changes')
})

test('name, password, Google and devices change the account', async () => {
  const { actions, read, subscribe } = account('pro')
  let changes = 0
  const leave = subscribe(() => { changes += 1 })
  await actions.saveName({ firstName: ' Ada ', lastName: '' })
  assert.equal(read().person.name, 'Ada')
  await actions.saveName({ firstName: '', lastName: '' })
  assert.equal(read().person.name, null)
  assert.equal(changes, 2)
  leave()
  await actions.savePhoto(null)
  assert.equal(read().person.photoUrl, null)
  assert.equal(changes, 2, 'a listener that left hears nothing')

  const [current, phone] = devicesOf(read())
  assert.deepEqual(await actions.signOutDevice(current.id), { ok: false, reason: 'failed' })
  assert.deepEqual(await actions.signOutDevice(phone.id), { ok: true })
  assert.equal(devicesOf(read()).length, 3)
  assert.equal(fieldOf(await actions.savePassword({ password: 'short', signOutOthers: true })), 'password')
  assert.equal(devicesOf(read()).length, 3)
  assert.deepEqual(await actions.savePassword({ password: 'a long enough one', signOutOthers: true }), { ok: true })
  assert.deepEqual(devicesOf(read()), [current])

  assert.deepEqual(await actions.unlinkGoogle(), { ok: true })
  assert.equal(read().signIn.google, null)
  assert.equal(read().person.emails.length, 1)
  assert.deepEqual(await actions.linkGoogle(), { ok: true })
  assert.equal(read().person.emails.filter((email) => email.linked).length, 1)

  // The primary address stays when its Google account goes.
  const googleOnly = account('unnamed')
  await googleOnly.actions.unlinkGoogle()
  assert.deepEqual(googleOnly.read().person.emails.map((email) => [email.primary, email.linked]), [[true, false]])
  assert.deepEqual(await account('free').actions.linkGoogle(), { ok: false, reason: 'failed' }, 'Google is off on this account')
})

test('OpenRouter is disconnected, and AI apps are blocked and allowed', async () => {
  const { actions, read } = account('ai-open')
  assert.deepEqual(await actions.disconnectKey(), { ok: true })
  assert.deepEqual(aiReads(read()), ['ready', 'none'])
  assert.deepEqual(await actions.disconnectKey(), { ok: false, reason: 'failed' }, 'nothing is left to disconnect')

  const statuses = () => {
    const { ai } = read()
    return ai.status === 'ready' && ai.connections.status === 'ready' ? ai.connections.value.map((connection) => connection.status) : assert.fail()
  }
  await actions.blockConnection('conn_sample1')
  await actions.allowConnection('conn_sample2')
  assert.deepEqual(statuses(), ['blocked', 'active'])

  // While the section is being built there is nothing in it to change.
  assert.deepEqual(await account('pro').actions.disconnectKey(), { ok: false, reason: 'failed' })
  assert.deepEqual(await account('pro').actions.blockConnection('conn_sample1'), { ok: false, reason: 'failed' })
})

test('a forced answer changes nothing', async () => {
  assert.deepEqual(['1', 'limited', 'cancelled', 'unconfirmed', 'other', undefined].map(forcedAnswer), ['failed', 'limited', 'cancelled', 'unconfirmed', null, null])
  for (const forced of ['failed', 'limited', 'cancelled'] as const) {
    const { actions, read } = account('pro', forced)
    const before = read()
    const refused = { ok: false, reason: forced }
    assert.deepEqual(await actions.saveName({ firstName: 'A', lastName: 'B' }), refused)
    assert.deepEqual(await actions.addEmail('new@example.com'), refused)
    assert.deepEqual(await actions.signOutOthers(), refused)
    assert.deepEqual(await actions.signOut(), refused)
    assert.equal(read(), before)
  }
})

test('deleting the account answers what the product would answer', async () => {
  const { actions, read } = account('pro')
  const before = read()
  assert.deepEqual(await actions.deleteAccount(), { ok: true })
  assert.equal(read(), before, 'the closed account has a page of its own')
  const { refusals, locked, tooOften, unknown } = ACCOUNT_COPY.deletion
  const start = (text: string) => text.split('{email}')[0]
  for (const [forced, message] of [['team', refusals.team_member], ['organization', refusals.organization], ['billing', refusals.billing_record],
    ['locked', locked], ['five', tooOften], ['unknown', unknown]] as const) {
    assert.equal(forcedAnswer(forced), forced)
    const result = await account('pro', forced).actions.deleteAccount()
    assert.ok(result.ok === false && result.reason === 'refused', forced)
    assert.ok(result.message.startsWith(start(message)), `${forced}: ${result.message}`)
  }
  for (const reason of ['failed', 'limited', 'cancelled'] as const) assert.deepEqual(await account('pro', reason).actions.deleteAccount(), { ok: false, reason })
  // These answer the one question; every other action still works.
  assert.deepEqual(await account('pro', 'team').actions.saveName({ firstName: 'A', lastName: 'B' }), { ok: true })
})

test('the closed account has a sample of every state, and its date is the backend’s kind', () => {
  assert.deepEqual([...CLOSING_SAMPLES].sort(), ['due', 'erasing', 'failed', 'locked', 'switching', 'waiting'])
  const waiting = closingSample('waiting')
  assert.ok(waiting.state === 'waiting' && Date.parse(waiting.eraseAfter ?? '') > Date.parse(SAMPLE_NOW))
})

test('a retry loads and then answers', async () => {
  const settled = () => new Promise((done) => setTimeout(done, 5))
  const failed = account('plan-failed')
  failed.actions.retryPlan()
  assert.deepEqual([failed.read().plan.status, failed.read().work.watchlist.status], ['loading', 'loading'])
  await settled()
  assert.deepEqual([failed.read().plan.status, failed.read().work.watchlist.status], ['ready', 'ready'])
  // One request brings both, so either button reads what failed; what had answered stays.
  const list = account('plan-failed')
  list.actions.retryWatchlist()
  await settled()
  assert.deepEqual([list.read().plan.status, list.read().work.watchlist.status], ['ready', 'ready'])
  const whole = list.read()
  list.actions.retryPlan()
  list.actions.retryWatchlist()
  assert.equal(list.read(), whole)

  const deletion = account('delete-failed')
  deletion.actions.retryDeletion()
  assert.equal(deletion.read().deletion.status, 'loading')
  await settled()
  assert.deepEqual(deletion.read().deletion, { status: 'ready', value: 'here' })

  const devices = account('devices-failed')
  devices.actions.retryDevices()
  assert.equal(devices.read().devices.status, 'loading')
  await settled()
  assert.equal(devicesOf(devices.read()).filter((device) => device.current).length, 1)

  const again = account('devices-failed', 'failed')
  again.actions.retryDevices()
  await settled()
  assert.equal(again.read().devices.status, 'failed')

  const ai = account('ai-failed')
  ai.actions.retryAi()
  assert.deepEqual(aiReads(ai.read()), ['loading', 'connected'])
  await settled()
  assert.deepEqual(ai.read().ai, accountSample('ai-open').ai)
  // Nothing failed, so nothing is read again.
  const answered = ai.read()
  ai.actions.retryAi()
  assert.equal(ai.read(), answered)
  const stillFailed = account('ai-failed', 'failed')
  stillFailed.actions.retryAi()
  await settled()
  assert.deepEqual(aiReads(stillFailed.read()), ['failed', 'connected'])
  const beingBuilt = account('pro')
  beingBuilt.actions.retryAi()
  assert.equal(beingBuilt.read(), accountSample('pro'))

  const loading = account('loading')
  loading.actions.retryDevices()
  assert.equal(loading.read().devices.status, 'loading')
})
