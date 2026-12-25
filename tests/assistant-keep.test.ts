import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test, { afterEach, beforeEach } from 'node:test'
import { DAILY_LIMIT, alone, chooseDailyLimit, close, dailyLimit, forgetSecret, hold, noBox, open } from '../components/assistant/frame/box'
import { ProviderError, exchangeCode, readKey } from '../components/assistant/frame/openrouter'
import { FRAME_VERSIONS, LOGIN_KEY, VERSION, parsePageMessage, parsePort, parseReady, portMessage, readyMessage } from '../components/assistant/frame/protocol'
import { chatFrameOrigin, chatSiteOrigin } from '../lib/assistant/addresses'
import { boxOf, boxWas, connectionEnded, connectionHere, disconnect, keepConnection, letGo, readConnection, setConnectionReader, subscribeConnection, unkeptFor } from '../lib/assistant/connection'
import { keyGoesOn } from '../lib/assistant/openrouter'

const DAY = 86_400_000
const KEY = 'sk-or-v1-canary0000000000000000000000000000'
const realFetch = globalThis.fetch

/** A browser: the site's storage, and the cookies of the frame's address, which one of them may refuse. */
const browser = { stored: new Map<string, string>(), takesStorage: true, cookie: '', written: [] as string[], takesCookies: true, listeners: new Set<(event: { key: string | null }) => void>() }
Object.assign(globalThis, {
  window: {
    localStorage: { getItem: (name: string) => browser.stored.get(name) ?? null, setItem: (name: string, value: string) => { if (!browser.takesStorage) throw new Error('No room'); browser.stored.set(name, value) }, removeItem: (name: string) => void browser.stored.delete(name) },
    addEventListener: (_: string, listener: () => void) => browser.listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => browser.listeners.delete(listener),
  },
  document: {
    get cookie() { return browser.cookie },
    set cookie(text: string) {
      browser.written.push(text)
      if (browser.takesCookies) browser.cookie = /Max-Age=0/.test(text) ? '' : text.split(';')[0]
    },
  },
})
/** The browser's locks: each name has one holder at a time, in the order asked. */
const turns = new Map<string, Promise<unknown>>()
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request: (name: string, _: object, work: () => unknown) => {
  const turn = (turns.get(name) ?? Promise.resolve()).then(work)
  turns.set(name, turn.catch(() => {}))
  return turn
} } } })

beforeEach(() => {
  Object.assign(browser, { cookie: '', written: [], takesCookies: true, takesStorage: true })
  browser.stored.clear()
  setConnectionReader(null)
})
afterEach(() => { globalThis.fetch = realFetch })

// ---------- The two addresses ----------

test('each deployment says where the frame and the site are, and production takes neither a Preview nor this computer', () => {
  const both = (frame: string | undefined, site: string | undefined, more = {}) => {
    const env = { ASSISTANT_FRAME_ORIGIN: frame, NEXT_PUBLIC_APP_URL: site, ...more }
    return [chatFrameOrigin(env), chatSiteOrigin(env)]
  }
  const production = { VERCEL_ENV: 'production' }
  assert.deepEqual(both('https://ai.site.example', 'https://www.site.example', production), ['https://ai.site.example', 'https://www.site.example'])
  assert.deepEqual(both('http://ai.site.localhost:3002', 'http://site.localhost:3000/'), ['http://ai.site.localhost:3002', 'http://site.localhost:3000'])
  assert.deepEqual(both('https://frame-abc.vercel.app', 'https://site-abc.vercel.app', { VERCEL_ENV: 'preview' }), ['https://frame-abc.vercel.app', 'https://site-abc.vercel.app'])
  for (const address of ['https://frame-abc.vercel.app', 'http://localhost:3002', 'https://localhost', 'http://ai.site.example']) assert.deepEqual(both(address, address, production), [null, null], address)
  for (const address of [undefined, '', '*', 'https://*', 'https://*.site.example', 'ai.site.example', 'http://ai.site.example', 'https://someone@ai.site.example', 'javascript:1']) assert.equal(both(address, 'https://www.site.example')[0], null, String(address))
  // The frame is never the site itself.
  assert.equal(both('https://www.site.example', 'https://www.site.example')[0], null)
})

// ---------- The versions of the messages ----------

test('the frame knows every message of each version it says it knows, the one before this site’s among them', () => {
  assert.ok(FRAME_VERSIONS.includes(VERSION) && (VERSION === 1 || FRAME_VERSIONS.includes(VERSION - 1)))
  for (const version of FRAME_VERSIONS) {
    const file = `tests/fixtures/assistant-messages-v${version}.json`
    assert.ok(existsSync(file), `${file}: the messages a page of version ${version} sends`)
    for (const message of JSON.parse(readFileSync(file, 'utf8'))) assert.deepEqual(parsePageMessage(message), message, JSON.stringify(message).slice(0, 80))
  }
})

test('the two first messages say their versions and nothing else', () => {
  assert.deepEqual(parseReady(readyMessage()), [...FRAME_VERSIONS])
  assert.equal(parsePort(portMessage()), VERSION)
  for (const value of ['vesconte-assistant-ready', { ...readyMessage(), more: 1 }, { type: 'vesconte-assistant-ready', versions: ['1'] }, null]) assert.equal(parseReady(value), null)
  for (const value of ['vesconte-assistant-port', { ...portMessage(), version: 0 }, { type: 'other', version: 1 }]) assert.equal(parsePort(value), null)
})

// ---------- The box ----------

test('a key comes back out of its box, which says nothing of it, and no two boxes are the same', async () => {
  const held = hold(KEY, null)
  const [one, two] = [await close(held), await close(held)]
  assert.deepEqual(await open(one!), held)
  assert.deepEqual(await open(two!), held)
  assert.notEqual(one, two)
  assert.ok(parsePageMessage({ type: 'open', box: one }))
  assert.ok(parsePageMessage({ type: 'open', box: await close(hold('k'.repeat(400), null)) }), 'the longest key has a box the messages take')
  assert.doesNotMatch(one! + Buffer.from(one!.split('.')[3], 'base64url').toString('latin1'), /canary|sk-or/)
  // One secret for the browser, which each opening keeps for longer.
  assert.equal(new Set(browser.written.map((text) => text.split(';')[0])).size, 1)
  assert.equal(browser.written.length, 5)
  for (const text of browser.written) assert.match(text, /^__Host-vesconte-chat=[\w-]{11}\.[\w-]{43}\.1; Path=\/; Secure; SameSite=Strict; Max-Age=2592000$/)
})

test('a box opens only with the secret that closed it, and whole', async () => {
  const box = (await close(hold(KEY, null)))!
  const secret = browser.cookie
  const [form, id, iv, closed] = box.split('.')
  for (const changed of [['v2', id, iv, closed], [form, 'x'.repeat(11), iv, closed], [form, id, 'x'.repeat(16), closed], [form, id, iv, `x${closed.slice(1)}y`], [form, id, iv, '*'.repeat(20)]])
    assert.equal(await open(changed.join('.')), null)
  browser.cookie = ''
  assert.equal(await open(box), null)
  // Another secret with the same number does not open it either.
  browser.cookie = `__Host-vesconte-chat=${id}.${'A'.repeat(43)}`
  assert.equal(await open(box), null)
  browser.cookie = secret
  assert.equal((await open(box))!.key, KEY)
  await forgetSecret()
  assert.equal(browser.cookie, '')
  assert.equal(await open(box), null)
})

test('a box that is opening while the key is forgotten leaves no secret behind', async () => {
  const box = (await close(hold(KEY, null)))!
  const { subtle } = crypto
  const decrypt = subtle.decrypt.bind(subtle)
  subtle.decrypt = async (...of: Parameters<typeof decrypt>) => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    return decrypt(...of)
  }
  try {
    const opening = open(box)
    await new Promise((resolve) => setTimeout(resolve, 5))
    await forgetSecret()
    await opening
  } finally {
    Reflect.deleteProperty(subtle, 'decrypt')
  }
  assert.equal(browser.cookie, '')
  assert.equal(await open(box), null)
})

test('a secret forgotten in another tab is not used again', async () => {
  const box = (await close(hold(KEY, null)))!
  const { cookie } = browser
  // Another secret is not this one's to delete.
  assert.equal(await forgetSecret('another'), 'another')
  assert.equal(browser.cookie, cookie)
  assert.equal((await open(box))!.key, KEY)
  assert.equal(await forgetSecret(box.split('.')[1]), box.split('.')[1])
  assert.equal(browser.cookie, '')
  browser.cookie = cookie
  assert.equal(await open(box), null)
  // The next key gets a new one.
  const next = (await close(hold(KEY, null)))!
  assert.notEqual(next.split('.')[1], box.split('.')[1])
  assert.equal((await open(next))!.key, KEY)
})

test('a key that comes where the page had no box gets a secret of its own, which tabs that connect at once share', async () => {
  const before = (await close(hold(KEY, null)))!
  noBox()
  const [one, two] = await Promise.all([close(hold(KEY, null)), close(hold(KEY, null))])
  assert.equal(await open(before), null)
  for (const box of [one, two]) assert.equal((await open(box!))!.key, KEY)
})

// ---------- The daily limit ----------

/** A connection in this browser, as a login makes it. */
const connected = async () => (await close(hold(KEY, null)))!
/** What a frame that opens later reads, with nothing of its own. */
const amountKept = () => browser.cookie.split('.')[2]

test('the reader chooses the daily limit from a list, which each connection starts at $1', async () => {
  assert.deepEqual(DAILY_LIMIT, { choices: [0.5, 1, 2, 5, 10], first: 1 })
  const box = await connected()
  assert.equal(dailyLimit(), 1)
  for (const amount of DAILY_LIMIT.choices) {
    await chooseDailyLimit(String(amount))
    assert.deepEqual([dailyLimit(), amountKept()], [amount, String(amount).split('.')[0]])
  }
  for (const text of ['3', '100', '-1', '0', '1e1', '05', ' 5', 'Infinity', 'none', '']) {
    await chooseDailyLimit('5')
    await chooseDailyLimit(text)
    assert.equal(dailyLimit(), 1, text)
  }
  // It is in the secret's own cookie, and the secret is the same.
  assert.equal(new Set(browser.written.map((text) => text.split('.').slice(0, 2).join())).size, 1)
  assert.equal((await open(box))!.key, KEY)
})

test('opening the box keeps the daily limit and renews it with the secret', async () => {
  const box = await connected()
  await chooseDailyLimit('0.5')
  browser.written.length = 0
  assert.equal((await open(box))!.key, KEY)
  assert.equal(dailyLimit(), 0.5)
  assert.equal(browser.written.length, 1)
  assert.match(browser.written[0], /\.0\.5; Path=\/; Secure; SameSite=Strict; Max-Age=2592000$/)
})

test('an amount that is not in the list reads as $1, and the browser stays connected', async () => {
  const box = await connected()
  const secret = browser.cookie.split('.').slice(0, 2).join('.')
  for (const end of ['.3', '.1000', '.no', '.', '', '.5.0', '.5 ', '.0.50']) {
    browser.cookie = secret + end
    assert.equal(dailyLimit(), 1, end)
    assert.equal((await open(box))!.key, KEY, end)
  }
  browser.cookie = `${secret}.10`
  assert.equal(dailyLimit(), 10)
})

test('a new login starts at $1 again, with the browser’s secret or a new one', async () => {
  const box = await connected()
  await chooseDailyLimit('10')
  const next = await connected()
  assert.equal(next.split('.')[1], box.split('.')[1])
  assert.equal(dailyLimit(), 1)
  await chooseDailyLimit('10')
  noBox()
  assert.notEqual((await connected()).split('.')[1], box.split('.')[1])
  assert.equal(dailyLimit(), 1)
})

test('the daily limit goes with the secret, and choosing one brings no secret back', async () => {
  const box = await connected()
  await chooseDailyLimit('5')
  const before = browser.cookie
  await Promise.all([forgetSecret(), chooseDailyLimit('10')])
  assert.equal(browser.cookie, '')
  // Nor where a frame that had read the cookie wrote it once more.
  browser.cookie = before
  await chooseDailyLimit('10')
  assert.equal(browser.cookie, before)
  assert.equal(await open(box), null)
  await connected()
  assert.equal(dailyLimit(), 1)
})

test('choosing the daily limit waits for what else writes the cookie', async () => {
  const box = await connected()
  const { subtle } = crypto
  const decrypt = subtle.decrypt.bind(subtle)
  subtle.decrypt = async (...of: Parameters<typeof decrypt>) => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    return decrypt(...of)
  }
  try {
    const opening = open(box)
    await new Promise((resolve) => setTimeout(resolve, 5))
    await chooseDailyLimit('5')
    await opening
  } finally {
    Reflect.deleteProperty(subtle, 'decrypt')
  }
  assert.equal(dailyLimit(), 5)
})

test('where the browser refuses the cookie, the daily limit is the frame’s own until the next login', async () => {
  browser.takesCookies = false
  assert.equal(await close(hold(KEY, null)), null)
  assert.equal(dailyLimit(), 1)
  await chooseDailyLimit('2')
  assert.equal(dailyLimit(), 2)
  await chooseDailyLimit('3')
  assert.equal(dailyLimit(), 1)
  await chooseDailyLimit('2')
  assert.equal(await close(hold(KEY, null)), null)
  assert.equal(dailyLimit(), 1)
})

test('work of one name waits for the work before it', async () => {
  const order: string[] = []
  const work = (name: string, time: number) => alone('question', async () => {
    order.push(`${name} starts`)
    await new Promise((resolve) => setTimeout(resolve, time))
    order.push(`${name} ends`)
  })
  await Promise.all([work('one', 10), work('two', 0)])
  assert.deepEqual(order, ['one starts', 'one ends', 'two starts', 'two ends'])
})

test('a browser that refuses the cookie makes no box', async () => {
  browser.takesCookies = false
  assert.equal(await close(hold(KEY, null)), null)
})

test('a browser stops using a key at its end or after 30 days, whichever comes first', () => {
  const [now, slack] = [Date.now(), 5_000]
  const after = (worksUntil: number | null) => (hold(KEY, worksUntil).until - now)
  assert.ok(Math.abs(after(null) - LOGIN_KEY.days * DAY) < slack, 'a key without a date')
  assert.ok(Math.abs(after(now + 90 * DAY) - 30 * DAY) < slack)
  assert.equal(after(now + DAY), DAY)
})

// ---------- Whose it is ----------

const until = Date.now() + DAY
const kept = { box: 'v1.a.b.c', until, worksUntil: until + DAY }

test('a box is its reader’s alone, and goes when they leave or somebody else comes', () => {
  setConnectionReader('user_one')
  keepConnection('user_one', kept)
  assert.deepEqual([readConnection('user_one')?.until, boxOf('user_one')], [until, kept.box])
  for (const other of [null, undefined, 'user_two']) assert.deepEqual([readConnection(other), boxOf(other)], [null, null])
  // While the browser does not know who reads, nothing changes; then they are gone.
  setConnectionReader(undefined)
  assert.ok(boxOf('user_one'))
  setConnectionReader(null)
  assert.equal(browser.stored.size, 0)
  keepConnection('user_one', kept)
  setConnectionReader('user_two')
  assert.equal(browser.stored.size, 0)
})

test('a page that finds nobody signed in leaves the box to its reader', () => {
  keepConnection('user_one', kept)
  setConnectionReader(null)
  assert.equal(boxOf(null), null)
  setConnectionReader('user_one')
  assert.equal(boxOf('user_one'), kept.box)
})

test('disconnecting deletes the box and tells every page, in this tab and the others', () => {
  let told = 0
  const end = subscribeConnection(() => { told += 1 })
  keepConnection('user_one', kept)
  disconnect()
  assert.deepEqual([told, browser.stored.size, readConnection('user_one')], [2, 0, null])
  disconnect()
  assert.equal(told, 2)
  for (const key of ['vesconte:assistant-connection', null, 'theme']) browser.listeners.forEach((listener) => listener({ key }))
  assert.equal(told, 4)
  end()
  assert.equal(browser.listeners.size, 0)
})

test('a box that did not open stays, and does not count as connected; one whose key ended goes, which is remembered for its reader', () => {
  keepConnection('user_one', kept)
  boxWas('stuck', kept.box)
  assert.deepEqual([readConnection('user_one'), boxOf('user_one')], [null, kept.box])
  boxWas('opened', kept.box)
  assert.equal(readConnection('user_one')?.until, until)
  assert.equal(readConnection('user_one'), readConnection('user_one'), 'the same reading for React')
  // Another tab made a new one meanwhile.
  boxWas('ended', 'v1.old.b.c')
  assert.ok(readConnection('user_one'))
  boxWas('ended', kept.box)
  assert.deepEqual([readConnection('user_one'), boxOf('user_one'), connectionEnded('user_one'), connectionEnded('user_two')], [null, null, true, false])
  assert.doesNotMatch([...browser.stored.values()].join(), /v1\.a/)
  // It stays when the reader comes back, and goes when they connect again or leave.
  setConnectionReader('user_one')
  assert.ok(connectionEnded('user_one'))
  keepConnection('user_one', kept)
  assert.equal(connectionEnded('user_one'), false)
  boxWas('ended', kept.box)
  setConnectionReader(null)
  assert.equal(browser.stored.size, 0)
})

test('a connection past its end, or that cannot be read, is none', () => {
  keepConnection('user_one', { ...kept, until: Date.now() - 1 })
  assert.deepEqual([readConnection('user_one'), connectionEnded('user_one')], [null, true])
  for (const text of ['{', '[]', '1', '{"reader":"user_one"}', JSON.stringify({ reader: 'user_one', ...kept, until: 'soon' })]) {
    browser.stored.set('vesconte:assistant-connection', text)
    assert.deepEqual([readConnection('user_one'), boxOf('user_one')], [null, null], text)
  }
})

test('a page is told whether this browser is connected and until when, and the same answer is the same object', () => {
  const here = () => connectionHere('user_one')
  const connected = { status: 'connected', until, worksUntil: until + DAY }
  assert.deepEqual(here(), { status: 'none' })
  assert.equal(keepConnection('user_one', kept), true)
  assert.deepEqual(here(), connected)
  assert.equal(here(), here())
  assert.deepEqual([connectionHere('user_two'), connectionHere(null)], [{ status: 'none' }, { status: 'none' }])
  // Nobody can say whether another tab is changing it: it is not shown as connected.
  boxWas('stuck', kept.box)
  assert.deepEqual(here(), { status: 'none' })
  boxWas('opened', kept.box)
  assert.deepEqual(here(), connected)
  boxWas('ended', kept.box)
  assert.deepEqual(here(), { status: 'ended' })
  keepConnection('user_one', { ...kept, until: Date.now() - 1 })
  assert.deepEqual(here(), { status: 'ended' })
  disconnect()
  assert.deepEqual(here(), { status: 'none' })
})

test('where the browser keeps nothing, the connection is this page’s until it is reloaded, and one reader’s', () => {
  const none = { status: 'none' }
  const passing = { status: 'connected', until: null, worksUntil: null }
  let told = 0
  const end = subscribeConnection(() => { told += 1 })
  const connect = { noSecret: () => keepConnection('user_one', { box: null, until, worksUntil: null }), noStorage: () => keepConnection('user_one', { ...kept, worksUntil: null }) }
  for (const [how, make] of Object.entries(connect)) {
    browser.takesStorage = how !== 'noStorage'
    setConnectionReader('user_one')
    assert.equal(make(), false, how)
    assert.deepEqual([connectionHere('user_one'), connectionHere('user_two'), browser.stored.size], [passing, none, 0], how)
    // Nothing for a frame to open, so no other page and no other tab takes it for a connection.
    assert.deepEqual([readConnection('user_one'), boxOf('user_one')], [null, null], how)
    // The same reader, said again.
    setConnectionReader('user_one')
    assert.deepEqual(connectionHere('user_one'), passing, how)
    told = 0
    disconnect()
    assert.deepEqual([connectionHere('user_one'), told], [none, 1], how)
    make()
    letGo()
    assert.equal(unkeptFor('user_one'), null, how)
    make()
    setConnectionReader('user_two')
    setConnectionReader('user_one')
    assert.deepEqual(connectionHere('user_one'), none, how)
    make()
    setConnectionReader(null)
    assert.equal(unkeptFor('user_one'), null, how)
  }
  end()
})

test('what becomes of the key at OpenRouter is said with its date, or without one', () => {
  assert.equal(keyGoesOn(Date.UTC(2027, 0, 20, 12)), 'At OpenRouter the key works until Jan\u00a020,\u00a02027.')
  assert.equal(keyGoesOn(null), 'At OpenRouter the key goes on working.')
})

// ---------- What OpenRouter says of the key ----------

test('the key is read whole or not at all', async () => {
  const data = { limit: 5, limit_remaining: 3.2, usage_daily: 0.1, byok_usage_daily: 0.25, include_byok_in_limit: false, expires_at: '2027-01-23T10:00:00Z', label: 'sk-or-…' }
  const read = (change: object) => {
    globalThis.fetch = (async (url: string, { headers }: { headers: Record<string, string> }) => {
      assert.deepEqual([url, headers.authorization], ['https://openrouter.ai/api/v1/key', `Bearer ${KEY}`])
      return Response.json({ data: { ...data, ...change } })
    }) as unknown as typeof fetch
    return readKey(KEY)
  }
  assert.deepEqual(await read({}), { limit: 5, left: 3.2, today: 0.35, countsLinked: false, worksUntil: Date.parse('2027-01-23T10:00:00Z') })
  assert.deepEqual(await read({ limit: null, limit_remaining: null, expires_at: null }), { limit: null, left: null, today: 0.35, countsLinked: false, worksUntil: null })
  for (const change of [{ usage_daily: undefined }, { usage_daily: '0' }, { byok_usage_daily: null }, { limit: undefined }, { limit_remaining: null }, { include_byok_in_limit: undefined }, { expires_at: 'soon' }, { expires_at: undefined }])
    await assert.rejects(read(change), (error) => error instanceof ProviderError && error.problem === 'failed', JSON.stringify(change))
  globalThis.fetch = (async () => new Response('', { status: 401 })) as typeof fetch
  await assert.rejects(readKey(KEY), (error) => error instanceof ProviderError && error.problem === 'key')
})

test('OpenRouter has 15 seconds to say what the key is, or to give one', async () => {
  const realTimeout = AbortSignal.timeout
  const limits: number[] = []
  AbortSignal.timeout = (time) => {
    limits.push(time)
    return realTimeout.call(AbortSignal, 10)
  }
  globalThis.fetch = ((_: string, { signal }: { signal: AbortSignal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))) as unknown as typeof fetch
  // A timer keeps the test open while its own signals wait.
  const open = setTimeout(() => {}, 5_000)
  try {
    await assert.rejects(readKey(KEY), { name: 'TimeoutError' })
    await assert.rejects(exchangeCode('code', 'verifier'), { name: 'TimeoutError' })
  } finally {
    clearTimeout(open)
    AbortSignal.timeout = realTimeout
  }
  assert.deepEqual(limits, [15_000, 15_000])
})

test('a connection whose date is not one is none', () => {
  disconnect()
  for (const wrong of [1e300, 9e15, 'soon']) for (const dates of [{ until: wrong }, { worksUntil: wrong }]) {
    keepConnection('user_one', { ...kept, ...dates } as typeof kept)
    assert.deepEqual(connectionHere('user_one'), { status: 'none' }, JSON.stringify(dates))
  }
  disconnect()
})
