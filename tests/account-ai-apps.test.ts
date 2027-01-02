import assert from 'node:assert/strict'
import test from 'node:test'
import { aiApps, STILL_CHANGING_MS, type AiAppsService } from '../lib/account/ai-apps'
import type { AiConnection } from '../lib/account/model'
import { ToolsError, type AiConnection as Served } from '../lib/assistant/tools-client'

/*
 * What the account page says of the reader's AI apps when answers are late, lost or somebody else's.
 * The backend, the clock and who is signed in are stand-ins; the rules are the real ones.
 */
const ONE = '00000000-0000-4000-8000-000000000001'
const TWO = '00000000-0000-4000-8000-000000000002'
type Status = Served['status']
const DATES = { firstSeenAt: '2026-11-28T10:00:00Z', lastUsedAt: '2026-12-21T10:00:00Z' }
const served = (...statuses: Status[]): Served[] => statuses.map((status, index) => ({ id: [ONE, TWO][index], clientHost: ['one.example.com', 'two.example.com'][index], scopes: ['market:read'], status, blockedBy: null, ...DATES }))
const own = (...statuses: Status[]): AiConnection[] => served(...statuses).map(({ id, clientHost, status }) => ({ id, host: clientHost, status, ...DATES }))
const LOST = () => new ToolsError('internal_error', null, null, null, 502)
const refused = (code: ConstructorParameters<typeof ToolsError>[0], status = 409, at: number | null = null) => new ToolsError(code, null, 'ai_0000000000000001', at, status)
const turn = () => new Promise(setImmediate)

function stand({ person = 'user_1' } = {}) {
  const now = {
    person: person as string | null, clock: 0, server: 100, asked: 0, sent: [] as string[],
    /** What the backend holds; null when it cannot be read. */
    holds: ['active', 'blocked'] as Status[] | null,
    press: (): Promise<number | null> => Promise.resolve(++now.server),
    /** When set, the list waits for it. */
    gate: null as Promise<void> | null,
    waits: [] as Array<{ at: number; go: () => void }>,
  }
  const send = (verb: string) => (id: string) => { now.sent.push(`${verb} ${id === ONE ? 1 : 2}`); return now.press() }
  const service: AiAppsService = {
    person: () => now.person,
    client: () => ({
      block: send('block'), allow: send('allow'),
      connectionsRead: async () => {
        now.asked++
        const [readAt, held] = [++now.server, now.holds]
        await now.gate
        if (!held) throw LOST()
        return { ok: true as const, readAt, connections: served(...held) }
      },
    }),
    now: () => now.clock,
    wait: (ms) => new Promise((go) => now.waits.push({ at: now.clock + ms, go })),
  }
  const apps = aiApps(person, service)
  const pass = async (ms: number) => {
    await turn()
    const end = now.clock + ms
    for (;;) {
      const next = now.waits.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at)[0]
      if (!next) break
      now.waits.splice(now.waits.indexOf(next), 1)
      now.clock = Math.max(now.clock, next.at)
      next.go()
      await turn()
    }
    now.clock = end
  }
  const says = () => { const read = apps.read(); return read.status === 'ready' ? read.value.map(({ status }) => status) : read.status }
  const page = (...statuses: Status[]) => apps.served({ reader: person, ok: true, readAt: ++now.server, apps: own(...statuses) })
  return { now, apps, pass, says, page, block: () => apps.actions.blockConnection(ONE), allow: () => apps.actions.allowConnection(TWO) }
}
/** One reader with the page open and its list on it. */
function open() {
  const all = stand()
  const leave = all.apps.shown()
  all.page('active', 'blocked')
  return { ...all, leave }
}

test('a press shows its own answer at once, with nothing read again', async () => {
  const { now, says, block, allow } = open()
  assert.deepEqual([await block(), await allow()], [{ ok: true }, { ok: true }])
  assert.deepEqual([says(), now.asked, now.sent], [['blocked', 'active'], 0, ['block 1', 'allow 2']])
})

test('a list whose reading began before the answer does not undo it, and one read later wins, whatever it says', async () => {
  const { now, apps, says, block, page } = open()
  const before = ++now.server
  await block()
  apps.served({ reader: 'user_1', ok: true, readAt: before, apps: own('active', 'blocked') })
  assert.deepEqual(says(), ['blocked', 'blocked'])
  page('active', 'blocked')
  assert.deepEqual(says(), ['active', 'blocked'])
  // And the older one never comes back.
  apps.served({ reader: 'user_1', ok: true, readAt: before, apps: own('blocked', 'active') })
  assert.deepEqual(says(), ['active', 'blocked'])
})

for (const [verb, other, after] of [['block', 'active', ['blocked', 'blocked']], ['allow', 'blocked', ['active', 'active']]] as const) {
  test(`${verb}: a lost answer is not known until the list shows it done`, async () => {
    const all = open()
    const at = verb === 'block' ? 0 : 1
    all.now.press = () => Promise.reject(LOST())
    let release = () => {}
    all.now.gate = new Promise((resolve) => { release = resolve })
    all.now.holds = [...after]
    assert.deepEqual(await all[verb](), { ok: false, reason: 'unconfirmed' })
    assert.equal((all.says() as string[])[at], 'unconfirmed')
    const read = all.apps.read()
    assert.equal(read.status === 'ready' && read.value[at].asked, verb)
    // It is asked for at once; the other app is as it was.
    await all.pass(0)
    assert.equal(all.now.asked, 1)
    assert.equal((all.says() as string[])[1 - at], at ? 'active' : 'blocked')
    release()
    await all.pass(0)
    assert.deepEqual(all.says(), after)
    assert.notEqual(after[at], other)
  })

  test(`${verb}: a list that shows it not done is believed only once the change had time to finish`, async () => {
    const all = open()
    const at = verb === 'block' ? 0 : 1
    all.now.press = () => Promise.reject(LOST())
    await all[verb]()
    await all.pass(STILL_CHANGING_MS - 1)
    assert.deepEqual([all.now.asked, (all.says() as string[])[at]], [1, 'unconfirmed'])
    await all.pass(1)
    assert.deepEqual([all.now.asked, all.says()], [2, ['active', 'blocked']])
    await all.pass(600_000)
    assert.equal(all.now.asked, 2)
  })
}

test('a list asked for before the loss settles nothing, even one that shows what was asked', async () => {
  const { now, apps, says, block, pass } = open()
  let release = () => {}
  now.gate = new Promise((resolve) => { release = resolve })
  apps.look()
  // Blocked, then allowed again with the answer lost, while a list from when it was still active is on its way.
  await block()
  now.clock = 10
  now.gate = null
  now.holds = null
  now.press = () => Promise.reject(LOST())
  await apps.actions.allowConnection(ONE)
  release()
  await pass(0)
  assert.deepEqual(says(), ['unconfirmed', 'blocked'])
})

test('with nothing to be read the app stays unconfirmed, the asking ends, and coming back starts it again', async () => {
  const { now, apps, says, block, pass } = open()
  now.press = () => Promise.reject(LOST())
  now.holds = null
  await block()
  await pass(600_000)
  assert.deepEqual([now.asked, says()], [4, ['unconfirmed', 'blocked']])
  now.holds = ['active', 'blocked']
  apps.look()
  await pass(0)
  assert.deepEqual([now.asked, says()], [5, ['active', 'blocked']])
})

test('an answer that does not say when it was given confirms nothing', async () => {
  const { now, says, block } = open()
  now.press = () => Promise.resolve(null)
  assert.deepEqual(await block(), { ok: false, reason: 'unconfirmed' })
  assert.deepEqual(says(), ['unconfirmed', 'blocked'])
})

test('a refusal says that nothing changed, unless an earlier press is still unknown', async () => {
  const { now, says, block, pass } = open()
  now.press = () => Promise.reject(refused('ai_access_unavailable', 503))
  assert.deepEqual(await block(), { ok: false, reason: 'failed' })
  // Turned away before the backend's own words: signed out, closed, or an account waiting to be deleted.
  for (const status of [401, 403, 404]) {
    now.press = () => Promise.reject(new ToolsError('internal_error', null, null, null, status))
    assert.deepEqual(await block(), { ok: false, reason: 'failed' }, String(status))
  }
  now.press = () => Promise.reject(refused('busy', 429))
  assert.deepEqual(await block(), { ok: false, reason: 'limited' })
  assert.deepEqual([says(), now.asked], [['active', 'blocked'], 0])
  now.holds = null
  now.press = () => Promise.reject(LOST())
  await block()
  now.press = () => Promise.reject(refused('ai_access_unavailable', 503))
  assert.deepEqual(await block(), { ok: false, reason: 'unconfirmed' })
  now.holds = ['active', 'blocked']
  await pass(STILL_CHANGING_MS)
  assert.deepEqual(await block(), { ok: false, reason: 'failed' })
})

test('the refusals with words of their own are told, and an app that is gone leaves with the next list', async () => {
  const { now, says, block, allow, page } = open()
  now.press = () => Promise.reject(refused('too_many_connections'))
  assert.deepEqual(await allow(), { ok: false, reason: 'refused', message: 'Too many apps are active. Block another one first.' })
  assert.deepEqual(says(), ['active', 'blocked'])
  now.press = () => Promise.reject(refused('connection_not_found', 404, ++now.server))
  assert.deepEqual(await block(), { ok: false, reason: 'refused', message: 'This app is no longer connected to your account.' })
  assert.deepEqual(says(), ['gone', 'blocked'])
  page()
  assert.deepEqual(says(), [])
})

test('who leaves before the answer is lost has nothing asked for elsewhere, and the list read on the way back', async () => {
  const { now, apps, says, block, pass, leave } = open()
  let lose = () => {}
  now.press = () => new Promise((_, reject) => { lose = () => reject(LOST()) })
  const press = block()
  leave()
  lose()
  await press
  await pass(60_000)
  assert.deepEqual([now.asked, says()], [0, ['unconfirmed', 'blocked']])
  now.holds = ['blocked', 'blocked']
  apps.shown()
  // The page may come back with the list it had before.
  apps.served({ reader: 'user_1', ok: true, readAt: 1, apps: own('active', 'blocked') })
  assert.deepEqual(says(), ['unconfirmed', 'blocked'])
  await pass(0)
  assert.deepEqual([now.asked, says()], [1, ['blocked', 'blocked']])
})

test('a list is read again on every return, so what another tab did is shown', async () => {
  const { now, apps, says, pass, leave } = open()
  now.holds = ['blocked', 'blocked']
  apps.look()
  await pass(0)
  assert.deepEqual([now.asked, says()], [1, ['blocked', 'blocked']])
  leave()
  apps.look()
  assert.equal(now.asked, 1)
  now.holds = ['active', 'blocked']
  apps.shown()
  await pass(0)
  assert.deepEqual([now.asked, says()], [2, ['active', 'blocked']])
  // A list that does not come takes nothing away.
  now.holds = null
  apps.look()
  await pass(0)
  assert.deepEqual(says(), ['active', 'blocked'])
})

test('a page without a list asks for none, so a closed room asks for nothing', async () => {
  const { now, apps, says, pass } = stand()
  apps.shown()()
  apps.shown()
  apps.look()
  await pass(60_000)
  assert.deepEqual([now.asked, says()], [0, 'loading'])
})

test('nothing learned for one person is drawn for another', async () => {
  const { now, apps, says, block, pass } = open()
  apps.served({ reader: 'user_2', ok: true, readAt: 10_000, apps: own('blocked', 'active') })
  assert.deepEqual(says(), ['active', 'blocked'])
  let release = () => {}
  now.gate = new Promise((resolve) => { release = resolve })
  now.holds = ['blocked', 'active']
  apps.look()
  now.person = 'user_2'
  release()
  await pass(0)
  assert.deepEqual(says(), ['active', 'blocked'])
  // Nor is anything changed in the other person's name.
  assert.deepEqual(await block(), { ok: false, reason: 'failed' })
  assert.deepEqual([now.sent, now.asked], [[], 1])
})

test('a list that did not come is asked for again by its button alone', async () => {
  const { now, apps, says, pass } = stand()
  apps.shown()
  apps.served({ reader: 'user_1', ok: false })
  assert.equal(says(), 'failed')
  now.holds = null
  apps.actions.retryAi()
  assert.equal(says(), 'loading')
  await pass(300)
  assert.equal(says(), 'loading')
  await pass(100)
  assert.equal(says(), 'failed')
  now.holds = ['active']
  apps.actions.retryAi()
  await pass(400)
  assert.deepEqual([now.asked, says()], [2, ['active']])
})
