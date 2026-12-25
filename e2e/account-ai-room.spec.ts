import { build, type Plugin } from 'esbuild'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

/*
 * The AI room of the account page on a signed-in reader: the real page, container and requests, in a
 * small site of their own. The sign-in, the router and the server's part of the page stand in for the
 * site's, so a test decides what is open, when a list comes and which answers are lost. How the room
 * looks in each state is `/qa/account`; the page on a real account is `account-page.spec.ts`.
 */
const FRAMEWORK: Record<string, string> = {
  'next/navigation': `
    export const usePathname = () => location.pathname
    const router = { refresh() { window.refreshes = (window.refreshes ?? 0) + 1 }, replace() {}, push() {}, prefetch() {} }
    export const useRouter = () => router
    export const useSearchParams = () => new URLSearchParams()`,
  'next/link': `
    import { createElement } from 'react'
    export default ({ prefetch, scroll, replace, ...props }) => createElement('a', props)`,
  '@clerk/nextjs': `
    import { useCallback, useRef, useSyncExternalStore } from 'react'
    const people = {}
    const person = (id) => people[id] ??= { id, firstName: 'Ada', lastName: 'Marlow', imageUrl: '', hasImage: false, primaryEmailAddressId: 'idn_1', passwordEnabled: true, createdAt: new Date('2026-03-14T10:00:00Z'),
      emailAddresses: [{ id: 'idn_1', emailAddress: 'ada.marlow@example.com', verification: { status: 'verified' }, linkedTo: [] }], externalAccounts: [], getSessions: async () => [] }
    const listeners = new Set()
    const clerk = { status: 'ready', on() {}, off() {}, user: person('user_1'), session: { id: 'sess_1', getToken: async () => clerk.user.id } }
    window.signIn = (id) => { clerk.user = person(id); listeners.forEach((listener) => listener()) }
    export const useClerk = () => clerk
    export const useUser = () => ({ isLoaded: true, user: useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener) }, () => clerk.user) })
    // One function for as long as the page is there, as Clerk's own is.
    export const useReverification = (change) => { const last = useRef(change); return useCallback((...args) => last.current(...args), []) }
    export const useAuth = () => ({ getToken: clerk.session.getToken })`,
}

const SITE = `
  import { useState } from 'react'
  import { createRoot } from 'react-dom/client'
  import AccountContainer from '@/components/account/AccountContainer'
  import { ScrollRuntimeProvider } from '@/components/motion/ScrollRuntime'
  import { keepConnection } from '@/lib/assistant/connection'

  // What the assistant does once the reader connected OpenRouter in its frame.
  window.connect = (reader, made) => keepConnection(reader, made)

  const later = (value) => value === 'never' ? new Promise(() => {}) : Promise.resolve(value)
  const sent = ({ open, apps, deletion = 'never' }) => ({
    plan: later('never'), watchlist: later({ status: 'ready', value: ['QAC'] }), deletion: later(deletion), aiOpen: later(open), aiApps: later(apps),
  })
  function Site() {
    const [props, setProps] = useState(() => sent(window.first))
    const [shown, setShown] = useState(true)
    window.serve = (next) => setProps(sent(next))
    window.show = setShown
    return <ScrollRuntimeProvider>{shown ? <AccountContainer {...props} /> : <h1>Another page</h1>}</ScrollRuntimeProvider>
  }
  createRoot(document.getElementById('site')).render(<Site />)`

const standIns: Plugin = {
  name: 'stand-ins',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^(?:next\/(?:navigation|link)|@clerk\/nextjs)$/ }, ({ path }) => ({ path, namespace: 'framework' }))
    onLoad({ filter: /.*/, namespace: 'framework' }, ({ path }) => ({ contents: FRAMEWORK[path], resolveDir: process.cwd() }))
  },
}

const site = build({
  stdin: { contents: SITE, resolveDir: process.cwd(), loader: 'tsx' }, plugins: [standIns],
  bundle: true, write: false, format: 'iife', outdir: 'out', tsconfig: 'tsconfig.json', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, logLevel: 'silent',
}).then(({ outputFiles }) => ({ js: outputFiles.find(({ path }) => path.endsWith('.js'))!.text, css: outputFiles.find(({ path }) => path.endsWith('.css'))?.text ?? '' }))

type Status = 'active' | 'blocked' | 'expired'
const HOSTS = ['assistant.example.com', 'notebook.example.com']
const DATES = { firstSeenAt: '2026-11-28T10:00:00Z', lastUsedAt: '2026-12-21T10:00:00Z' }
const id = (index: number) => `00000000-0000-4000-8000-00000000000${index}`
const list = (readAt: number, statuses: readonly Status[], reader = 'user_1') => ({ reader, ok: true, readAt, apps: statuses.map((status, index) => ({ id: id(index), host: HOSTS[index], status, ...DATES })) })
const sides = (value: object, reader = 'user_1') => ({ status: 'ready', value: { reader, apps: false, chat: null, preparedTests: false, ...value } })
/** The chat's frame, which here only answers what it is told. */
const FRAME = 'https://ai.site.example'
const FRAME_PAGE = `<!doctype html><script>
  addEventListener('message', ({ ports: [port] }) => {
    port.onmessage = async ({ data }) => { await fetch('/told/' + data.type); if (data.type === 'forget') port.postMessage({ type: 'forget', here: true, worksUntil: null }) }
  })
  parent.postMessage({ type: 'vesconte-assistant-ready', versions: [1] }, '*')
</script>`
const APPS = sides({ apps: true })

/** One backend for every tab of the browser: what it holds, and what becomes of its answers. */
async function browser(context: BrowserContext) {
  const { js, css } = await site
  const backend = {
    apps: ['active', 'blocked'] as Status[],
    clock: 100,
    sent: [] as string[],
    /** What the chat's frame was told. */
    told: [] as string[],
    reads: 0,
    /** `lost`: done, and the answer never comes. `undone`: it never arrives. `held`: the answer waits. `closed`: the account was deleted meanwhile. */
    press: 'answers' as 'answers' | 'lost' | 'undone' | 'held' | 'closed',
    list: 'answers' as 'answers' | 'dead',
    release: () => {},
  }
  await context.route('**/*', async (route) => {
    const { pathname, origin } = new URL(route.request().url())
    if (origin === FRAME) {
      if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: FRAME_PAGE })
      backend.told.push(pathname.replace('/told/', ''))
      return route.fulfill({ body: '' })
    }
    const change = /\/ai\/connections\/[0-9a-f-]+(\d)\/(block|allow)$/.exec(pathname)
    if (change) {
      const [, index, verb] = change
      const how = backend.press
      backend.sent.push(`${verb} ${index}`)
      if (how === 'closed') return route.fulfill({ status: 403, json: { detail: 'account_closing' } })
      if (how !== 'undone') backend.apps[Number(index)] = verb === 'block' ? 'blocked' : 'active'
      if (how === 'held') await new Promise<void>((resolve) => { backend.release = resolve })
      if (how === 'lost' || how === 'undone') return route.abort()
      return route.fulfill({ json: { status: backend.apps[Number(index)] }, headers: { 'x-as-of': String(++backend.clock) } }).catch(() => {})
    }
    if (pathname.endsWith('/ai/connections')) {
      backend.reads++
      if (backend.list === 'dead') return route.abort()
      return route.fulfill({ headers: { 'x-as-of': String(++backend.clock) }, json: { connections: backend.apps.map((status, index) => ({ id: id(index), clientHost: HOSTS[index], status, scopes: ['market:read'], blockedBy: null, ...DATES })) } })
    }
    if (pathname === '/site.js') return route.fulfill({ contentType: 'text/javascript', body: js })
    if (pathname === '/site.css') return route.fulfill({ contentType: 'text/css', body: css })
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><meta charset="utf-8"><title>Account</title><link rel="stylesheet" href="/site.css"><div id="site"></div><script src="/site.js"></script></html>' })
  })
  return backend
}

type Sent = Readonly<{ open: object | 'never'; apps: object | null | 'never'; deletion?: object }>
async function open(page: Page, sent: Sent = { open: APPS, apps: list(1, ['active', 'blocked']) }) {
  await page.addInitScript((first) => { (window as unknown as { first: unknown }).first = first }, sent)
  await page.goto('/account/connections')
  const room = page.locator('#connections')
  await expect(room).toBeVisible()
  const call = <Args extends unknown[]>(name: string) => (...args: Args) => page.evaluate(([what, given]) => { (window as unknown as Record<string, (...all: unknown[]) => void>)[what as string](...given as unknown[]) }, [name, args] as const)
  const row = (index: number) => room.locator('li', { hasText: HOSTS[index] })
  const dialog = page.locator('dialog[open]')
  return {
    room, row, dialog,
    show: call<[boolean]>('show'), serve: call<[Sent]>('serve'), signIn: call<[string]>('signIn'), connect: call<[string, object]>('connect'),
    refreshes: () => page.evaluate(() => (window as unknown as { refreshes?: number }).refreshes ?? 0),
    /** The verb of the row, then the same in its question. */
    press: async (index: number, verb: 'Block' | 'Allow again') => {
      await row(index).getByRole('button', { name: verb }).click()
      await dialog.locator('[data-account-confirm]').click()
    },
    /** The reader comes back to this tab. */
    back: () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) }),
  }
}

test('closed, the room is the one drawn before anyone knows who reads, and asks for nothing', async ({ page, context }) => {
  const backend = await browser(context)
  const { room, serve, back } = await open(page, { open: 'never', apps: 'never' })
  await expect(page.getByRole('heading', { name: 'Ada Marlow' }).or(page.getByText('Ada Marlow')).first()).toBeVisible()
  const before = await room.innerHTML()
  await expect(room).toHaveAttribute('data-coming', 'true')
  await expect(room.getByText('Being built')).toHaveCount(1)
  // Closed, or an answer that could not be read, or one about somebody else.
  for (const answer of [sides({}), sides({ preparedTests: true }), { status: 'failed' }]) {
    await serve({ open: answer, apps: null })
    await back()
    await page.waitForTimeout(100)
    expect(await room.innerHTML()).toBe(before)
  }
  await expect(room.getByRole('button')).toHaveCount(0)
  expect([backend.reads, backend.sent]).toEqual([0, []])
})

test('each side opens on its own, and says only what it can do', async ({ page, context }) => {
  await browser(context)
  const { room, serve } = await open(page)
  const badge = (title: string) => room.getByRole('heading', { name: title }).getByText('Being built')
  await expect(room.getByText('Active', { exact: true })).toBeVisible()
  await expect(badge('Your own AI')).toBeVisible()
  await expect(room).not.toContainText(/Anthropic|OpenAI|xAI/)
  await expect(badge('Your AI app')).toHaveCount(0)
  await expect(room).toContainText('It only reads.')

  await serve({ open: sides({ chat: FRAME }), apps: null })
  await expect(badge('Your AI app')).toBeVisible()
  await expect(badge('Your own AI')).toHaveCount(0)
  await expect(room).toContainText('Open Ask, in the corner of a company page, and connect OpenRouter.')
  await expect(room).not.toContainText('The key stays in this browser.')
  await expect(room).toContainText('OpenRouterNot connected')
  await expect(room).not.toContainText(/Anthropic|OpenAI|xAI/)

  await serve({ open: sides({ apps: true, chat: FRAME, preparedTests: true }), apps: list(2, ['active', 'blocked']) })
  await expect(room.getByText('Being built')).toHaveCount(0)
  await expect(room).toContainText('It can also prepare a Model Lab test. Only you can run it.')
  await expect(room).not.toContainText(/only reads/i)
  // No key is asked for on this page, and there is nothing to disconnect.
  await expect(room.getByRole('button', { name: /key|connect/i })).toHaveCount(0)
  await expect(room.getByRole('textbox')).toHaveCount(0)
})

const DAY = 86_400_000
const BOX = 'v1.aaaaaaaaaaa.bbbbbbbbbbbbbbbb.cccccccccccccccccccc'
const CHAT = { open: sides({ chat: FRAME }), apps: null }
const inDays = (days: number) => Date.now() + days * DAY
/** As the page writes it. */
const dated = (time: number) => new Date(time).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })

test('connected in this browser, the room says until when, and Disconnect says what goes on and ends it in every tab', async ({ page, context }) => {
  const backend = await browser(context)
  const { room, dialog, connect } = await open(page, CHAT)
  const [until, worksUntil] = [inDays(30), inDays(300)]
  await connect('user_1', { box: BOX, until, worksUntil })
  await expect(room).toContainText(`Connecteduntil ${dated(until)}`)
  await expect(room).toContainText('Ask, on company pages, uses it. You pay OpenRouter for each question. The key stays in this browser.')
  // Another tab of the same browser is told.
  const other = await open(await context.newPage(), CHAT)
  await expect(other.room).toContainText(`until ${dated(until)}`)

  await room.getByRole('button', { name: 'Disconnect' }).click()
  await expect(dialog).toContainText(`This browser forgets the key, and your conversation is cleared. At OpenRouter the key works until ${dated(worksUntil)}.`)
  await expect(dialog.getByRole('link', { name: 'Keys at OpenRouter' })).toHaveAttribute('href', 'https://openrouter.ai/settings/keys')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(room).toContainText('Connected')
  await room.getByRole('button', { name: 'Disconnect' }).click()
  await dialog.locator('[data-account-confirm]').click()
  await expect(dialog).toHaveCount(0)
  await expect(room).toContainText('Not connected')
  await expect(page.locator('[data-account-said]')).toHaveText('OpenRouter disconnected')
  await expect(room.locator('li', { hasText: 'OpenRouter' })).toBeFocused()
  await expect(room.getByRole('button', { name: 'Disconnect' })).toHaveCount(0)
  await expect(other.room).toContainText('Not connected')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  // The frame's part goes too, by a frame that is there only meanwhile.
  expect(backend.told).toEqual(['forget'])
  await expect(page.locator('iframe')).toHaveCount(0)
  expect([backend.reads, backend.sent]).toEqual([0, []])
})

test('a connection that ended says so, and one of somebody else is not shown', async ({ page, context }) => {
  await browser(context)
  const { room, connect } = await open(page, CHAT)
  await connect('user_1', { box: BOX, until: inDays(-1), worksUntil: null })
  await expect(room).toContainText('The connection ended')
  await expect(room).toContainText('connect OpenRouter.')
  await expect(room.getByRole('button', { name: 'Disconnect' })).toHaveCount(0)
  await connect('user_2', { box: BOX, until: inDays(30), worksUntil: null })
  await expect(room).toContainText('Not connected')
})

for (const [why, box] of [['the frame’s secret', null], ['anything of the page', BOX]] as const) {
  test(`a browser that does not keep ${why}: connected until the page is reloaded, and Disconnect ends it`, async ({ page, context }) => {
    await browser(context)
    if (box) await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('No room', 'QuotaExceededError') } })
    const { room, dialog, connect } = await open(page, CHAT)
    await connect('user_1', { box, until: inDays(30), worksUntil: null })
    await expect(room).toContainText('Connecteduntil you reload this page')
    await room.getByRole('button', { name: 'Disconnect' }).click()
    await expect(dialog).toContainText('At OpenRouter the key goes on working.')
    await dialog.locator('[data-account-confirm]').click()
    await expect(room).toContainText('Not connected')
    await connect('user_1', { box, until: inDays(30), worksUntil: null })
    await expect(room).toContainText('until you reload this page')
    await page.reload()
    await expect(room).toContainText('Not connected')
  })
}

test('the end of the account says what the key goes on doing only where this browser is connected', async ({ page, context }) => {
  await browser(context)
  const { serve, dialog, connect } = await open(page, { ...CHAT, deletion: { status: 'ready', value: 'here' } })
  const row = page.locator('#data').getByRole('button', { name: 'Delete account' })
  await row.click()
  await expect(dialog).toContainText('It closes now')
  await expect(dialog).not.toContainText('OpenRouter')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  const worksUntil = inDays(300)
  await connect('user_1', { box: BOX, until: inDays(30), worksUntil })
  await row.click()
  await expect(dialog).toContainText(`This browser disconnects from OpenRouter now. At OpenRouter the key works until ${dated(worksUntil)}.`)
  await page.keyboard.press('Escape')
  // Closed, the page says nothing of it, as before there was an assistant.
  await serve({ open: sides({}), apps: null, deletion: { status: 'ready', value: 'here' } })
  await expect(page.locator('#connections')).toHaveAttribute('data-coming', 'true')
  await row.click()
  await expect(dialog).toContainText('It closes now')
  await expect(dialog).not.toContainText('OpenRouter')
})

test('the page waits for neither: the room says it is reading, and a list that failed is asked for again there', async ({ page, context }) => {
  const backend = await browser(context)
  const { room, row, serve, refreshes } = await open(page, { open: APPS, apps: 'never' })
  await expect(page.locator('#data')).toContainText('QAC')
  await expect(room.getByText('Loading your AI apps')).toHaveCount(1)
  backend.list = 'dead'
  await serve({ open: APPS, apps: { reader: 'user_1', ok: false } })
  await expect(room).toContainText('Your AI apps didn’t load')
  await room.getByRole('button', { name: 'Try again' }).click()
  await expect(room.getByText('Loading your AI apps')).toHaveCount(1)
  await expect(room).toContainText('Your AI apps didn’t load')
  await expect(page.locator('[data-account-said]')).toHaveText('Your AI apps didn’t load')
  backend.list = 'answers'
  await room.getByRole('button', { name: 'Try again' }).click()
  await expect(row(0)).toContainText('Active')
  expect([backend.reads, await refreshes()]).toEqual([2, 0])
})

test('Block and Allow again show their own answer, and a list read before it does not undo it', async ({ page, context }) => {
  const backend = await browser(context)
  const { row, press, dialog, serve } = await open(page)
  await press(0, 'Block')
  await expect(dialog).toHaveCount(0)
  await expect(row(0)).toContainText('Blocked')
  await expect(row(0).getByRole('button')).toBeFocused()
  await expect(page.locator('[data-account-said]')).toHaveText('assistant.example.com blocked')
  await serve({ open: APPS, apps: list(50, ['active', 'blocked']) })
  await page.waitForTimeout(100)
  await expect(row(0)).toContainText('Blocked')
  await press(0, 'Allow again')
  await expect(row(0)).toContainText('Active')
  await expect(row(1)).toContainText('Blocked')
  expect([backend.sent, backend.reads]).toEqual([['block 0', 'allow 0'], 0])
  await serve({ open: APPS, apps: list(1_000, ['blocked', 'blocked']) })
  await expect(row(0)).toContainText('Blocked')
})

for (const [index, verb, done] of [[0, 'Block', 'Blocked'], [1, 'Allow again', 'Active']] as const) {
  test(`${verb}: a lost answer is said to be unconfirmed, and the list read again tells`, async ({ page, context }) => {
    const backend = await browser(context)
    const { row, press, dialog, refreshes } = await open(page)
    backend.press = 'lost'
    backend.list = 'dead'
    await press(index, verb)
    await expect(dialog).toContainText('This couldn’t be confirmed. The list is being read again.')
    await expect(dialog).not.toContainText('It didn’t go through')
    await page.keyboard.press('Escape')
    await expect(row(index)).toContainText('Not confirmed')
    await expect(row(index)).not.toContainText(/Active|Blocked/)
    await expect(row(index).getByRole('button')).toHaveText(`${verb} ${HOSTS[index]}`)
    backend.list = 'answers'
    await expect(row(index)).toContainText(done, { timeout: 8_000 })
    await expect(page.locator('[data-account-said]')).toHaveText(`${HOSTS[index]}: ${done}`)
    expect([backend.reads, await refreshes()]).toEqual([2, 0])
  })

  test(`${verb}: whoever leaves before the answer is lost has the list read on the way back, and nothing done to the page they went to`, async ({ page, context }) => {
    const backend = await browser(context)
    const { row, press, show, refreshes } = await open(page)
    backend.press = 'held'
    await press(index, verb)
    await expect.poll(() => backend.sent.length).toBe(1)
    await show(false)
    await expect(page.getByText('Another page')).toBeVisible()
    backend.release()
    await page.waitForTimeout(6_000)
    expect([backend.reads, await refreshes()]).toEqual([0, 0])
    await show(true)
    await expect(row(index)).toContainText(done)
    await expect.poll(() => backend.reads).toBe(1)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  })
}

test('a press after the account was deleted in another browser leads to its own page', async ({ page, context }) => {
  const backend = await browser(context)
  const { press } = await open(page)
  backend.press = 'closed'
  await press(0, 'Block')
  await expect(page).toHaveURL(/\/account\/closing$/)
})

test('left with an answer lost, the app is unconfirmed on the way back until the list tells', async ({ page, context }) => {
  const backend = await browser(context)
  const { row, press, dialog, show } = await open(page)
  backend.press = 'undone'
  backend.list = 'dead'
  await press(0, 'Block')
  await expect(dialog).toContainText('couldn’t be confirmed')
  await show(false)
  await page.waitForTimeout(5_200)
  const before = backend.reads
  await show(true)
  await expect(row(0)).toContainText('Not confirmed')
  await expect.poll(() => backend.reads).toBe(before + 1)
  await show(false)
  backend.list = 'answers'
  await show(true)
  // Long enough after the loss, a list that shows it undone is believed.
  await expect(row(0)).toContainText('Active')
})

test('what another tab did is shown when the reader comes back to this one', async ({ page, context }) => {
  const backend = await browser(context)
  const first = await open(page)
  const second = await open(await context.newPage())
  await second.press(0, 'Block')
  await expect(second.row(0)).toContainText('Blocked')
  await expect(first.row(0)).toContainText('Active')
  await first.back()
  await expect(first.row(0)).toContainText('Blocked')
  expect(backend.reads).toBe(1)
})

test('another person in the same browser sees nothing of the first one', async ({ page, context }) => {
  const backend = await browser(context)
  const { room, row, press, dialog, signIn, serve, refreshes } = await open(page)
  backend.press = 'undone'
  backend.list = 'dead'
  await press(0, 'Block')
  await expect(dialog).toContainText('couldn’t be confirmed')
  const before = backend.reads
  await signIn('user_2')
  // The page still holds what was sent for the first one: the room says nothing, and the page is asked for again.
  await expect(room).toHaveAttribute('data-coming', 'true')
  await expect(room).not.toContainText(HOSTS[0])
  await expect.poll(refreshes).toBe(1)
  await serve({ open: sides({ apps: true }, 'user_2'), apps: list(500, ['active'], 'user_2') })
  await expect(row(0)).toContainText('Active')
  await expect(room.locator('li', { hasText: HOSTS[1] })).toHaveCount(0)
  await page.waitForTimeout(5_500)
  expect(backend.reads).toBe(before)
})
