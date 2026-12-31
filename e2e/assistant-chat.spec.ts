import { createSocket } from 'node:dgram'
import { createServer, type IncomingMessage, type RequestListener, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { rm } from 'node:fs/promises'
import { expect, test, type BrowserContext, type Frame, type Page } from '@playwright/test'
import { build } from 'esbuild'
import type { ChatBridge, ChatState } from '../components/assistant/chat-bridge'
import { connectPage, framePage } from '../components/assistant/frame/document'
import TOOLS from '../components/assistant/frame/tools.json' with { type: 'json' }
import { VERSION, portMessage, readyMessage, type FrameMessage, type PageMessage, type ToolArguments } from '../components/assistant/frame/protocol'
import { formatFullDay } from '../lib/format-date'
import { aiToolAnswer } from './fixtures/ai-access.mjs'
import { KEY, connectAI, openRouter, type Turn } from './fixtures/openrouter'
import nextConfig from '../next.config'

/*
 * The chat frame and the page's bridge in a real browser, on three local servers of its own: a
 * small page that holds the frame as a company page will, the frame at another address of the same
 * site, and another site. `vesconte.localhost` and `ai.vesconte.localhost` are to the browser what
 * `vesconte.com` and `ai.vesconte.com` are: two origins of one site, both secure, so the frame's
 * cookie is kept, and only for its own address. OpenRouter is a route in the browser with invented
 * answers.
 */

type Harness = {
  bridge: ChatBridge
  state: ChatState
  toolCalls: { name: string; input: ToolArguments }[]
  moves: string[]
  received: string[]
  opened: string[]
  tests: string[]
  slowTools: boolean
  release: () => void
  forgotten: number
  /** Disconnects this browser and starts with an empty frame, as the panel does. */
  forget: () => void
  /** The same from a page without the conversation, as the account page does it. */
  disconnect: () => Promise<void>
  escaped: number
}
declare global {
  interface Window { chat: Harness & { otherVersion?: boolean; worksUntil?: number | null; forgottenHere?: boolean } }
}

const GROWTH = 'Growth of revenue from continuing operations before currency effects'
const SOURCE = 'https://www.sec.gov/Archives/edgar/data/1/annual.htm'

const PREPARED = JSON.stringify(aiToolAnswer('prepare_lab_test', { outcome: 'rise', stocks: ['FXA1'], days: [20], measures: ['Momentum'] }, []).body)

const HOST_SCRIPT = `
import { ChatBridge } from './components/assistant/chat-bridge'
import { forgetInFrame } from './components/assistant/chat-frame'
import { boxOf, boxWas, disconnect, keepConnection } from './lib/assistant/connection'
const chat = window.chat = { toolCalls: [], moves: [], received: [], opened: [], tests: [], slowTools: false, forgotten: 0, escaped: 0 }
const Channel = window.MessageChannel
window.MessageChannel = class extends Channel {
  constructor() { super(); this.port1.addEventListener('message', (event) => chat.received.push(JSON.stringify(event.data))) }
}
const open = window.open.bind(window)
window.open = (address, ...rest) => { chat.opened.push(String(address)); return open(address, ...rest) }
const revenue = { EXM: 391035000000, OTHR: 391035000000, OTH: 52000000000 }
const fact = (id, period, value) => ({ id, label: 'Revenue', item: 'revenue', value, unit: 'USD', period, periodEnd: period.slice(2) + '-09-27', kind: 'fact', source: 'SEC', sourceUrl: '${SOURCE}' })
const change = (label, value) => ({ ...fact('', 'FY2025', value), label, item: 'x_growth', unit: 'fraction', kind: 'calculation', sourceUrl: undefined })
const CHANGES = new URLSearchParams(location.search).has('changes') ? [change('${GROWTH}', 0.09), change('Cost change', -0.0336)] : []
chat.forget = () => { disconnect(); chat.bridge.restart() }
chat.disconnect = () => { chat.bridge.destroy(); disconnect(); return forgetInFrame(FRAME) }
chat.bridge = new ChatBridge({
  origin: new URLSearchParams(location.search).get('frame') ?? FRAME,
  box: () => boxOf('user_one'),
  onKeep: (kept) => { keepConnection('user_one', kept) },
  onBox: boxWas,
  onOtherVersion: () => { chat.otherVersion = true },
  container: document.getElementById('panel'),
  context: { subject: 'company:EXM', noun: 'company', name: 'Example <b>Co</b>', short: 'EXM', about: [{ label: 'Company', value: 'Example <b>Co</b>' }, { label: 'Ticker', value: 'EXM' }, { label: 'Tab', value: 'overview' }] },
  theme: new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light',
  tools: ['company_brief'],
  destinations: [{ id: 'fundamentals.revenue', label: 'Revenue' }],
  callTool: (name, input, signal) => {
    chat.toolCalls.push({ name, input })
    const answer = name === 'prepare_lab_test' ? { result: ${PREPARED} } : { result: { tool: name, data: { company: { ticker: input.ticker, name: 'Company' }, latestAnnual: [fact('f1', 'FY2025', revenue[input.ticker]), fact('f2', 'FY2024', 383285000000)], changes: CHANGES } } }
    return new Promise((resolve, reject) => {
      chat.release = () => resolve(answer)
      if (!chat.slowTools) chat.release()
      signal.addEventListener('abort', () => reject(new Error('stopped')))
    })
  },
  goTo: async (destination) => { chat.moves.push(destination); return 'done' },
  openTest: (link) => { chat.tests.push(link) },
  onChange: (state) => { chat.state = state },
  onForget: (worksUntil, here) => { chat.forgotten += 1; chat.forgottenHere = here; chat.worksUntil = worksUntil; chat.forget() },
  onEscape: () => { chat.escaped += 1 },
})`

const HOST_PAGE = '<!doctype html><meta charset="utf-8"><title>Company page</title><style>body{margin:24px;font-family:sans-serif}#panel{display:flex;flex-direction:column;width:min(390px,100%)}</style><div id="panel"></div><script src="/host.js"></script>'

let site: Server
let other: Server
let chatSite: Server
let siteOrigin: string
let otherOrigin: string
let frameOrigin: string
let hostScript: string
let sitePolicy: string
/** A frame that connects, sends `first`, and then only what a test tells it to. */
const plainFrame = (...first: FrameMessage[]) => `
  addEventListener('message', ({ ports: [port] }) => {
    self.heard = []
    self.say = (...messages) => messages.forEach((message) => port.postMessage(message))
    port.onmessage = ({ data }) => heard.push(data)
    say({ type: 'state', connected: true, view: 'talk' }, ...${JSON.stringify(first)})
  })
  parent.postMessage(${JSON.stringify(readyMessage())}, '*')`
interface PlainFrame { heard: PageMessage[]; say: (...messages: FrameMessage[]) => void }

/** Stands in for the frame's document in the tests that write its messages themselves. */
let frameScript: string | null = null
let siteRequests: string[] = []
let otherRequests: string[] = []
let frameRequests: string[] = []

/** What next.config.ts sends on a page. */
const pagePolicy = async () => {
  process.env.ASSISTANT_FRAME_ORIGIN = frameOrigin
  return (await nextConfig.headers!())[0].headers[0].value
}

const listen = async (host: string, listener: RequestListener) => {
  const server = createServer(listener)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, origin: `http://${host}:${(server.address() as AddressInfo).port}` }
}
const describeRequest = ({ method, url, headers }: IncomingMessage) => `${method} ${url} ${JSON.stringify(headers)}`

test.describe.configure({ mode: 'default' })

test.beforeAll(async () => {
  ;({ server: chatSite, origin: frameOrigin } = await listen('ai.vesconte.localhost', async (request, response) => {
    frameRequests.push(describeRequest(request))
    if (frameScript) {
      response.setHeader('content-type', 'text/html')
      return response.end(`<!doctype html><button>Click</button><script>${frameScript}</script>`)
    }
    const document = await framePage(siteOrigin)
    response.writeHead(document.status, Object.fromEntries(document.headers))
    response.end(await document.text())
  }))
  const bundle = await build({ define: { FRAME: JSON.stringify(frameOrigin) }, stdin: { contents: HOST_SCRIPT, resolveDir: path.resolve('.'), loader: 'js' }, bundle: true, write: false, format: 'iife', target: 'es2022' })
  hostScript = bundle.outputFiles[0].text
  sitePolicy = await pagePolicy()
  ;({ server: other, origin: otherOrigin } = await listen('other.localhost', (request, response) => {
    otherRequests.push(describeRequest(request))
    response.setHeader('content-type', 'text/html')
    response.end('<!doctype html><title>Other</title>')
  }))
  ;({ server: site, origin: siteOrigin } = await listen('vesconte.localhost', async (request, response) => {
    siteRequests.push(describeRequest(request))
    const { pathname } = new URL(request.url ?? '/', 'http://localhost')
    if (pathname === '/') {
      response.setHeader('content-type', 'text/html')
      response.setHeader('set-cookie', 'session=reader')
      response.setHeader('content-security-policy', sitePolicy)
      return response.end(HOST_PAGE)
    }
    if (pathname === '/host.js') return response.end(hostScript)
    if (pathname === '/bare') {
      response.setHeader('content-type', 'text/html')
      return response.end('<!doctype html><title>Bare</title>')
    }
    const document = pathname === '/assistant-connect' ? await connectPage() : new Response('', { status: 404 })
    response.writeHead(document.status, Object.fromEntries(document.headers))
    response.end(await document.text())
  }))
})

test.afterAll(() => {
  site?.close()
  other?.close()
  chatSite?.close()
  delete process.env.ASSISTANT_FRAME_ORIGIN
})

test.beforeEach(() => {
  frameScript = null
  siteRequests = []
  otherRequests = []
  frameRequests = []
})

const chatFrame = (page: Page) => page.frames().find((candidate) => candidate.url() === `${frameOrigin}/`)!

async function openHost(page: Page, query = ''): Promise<Frame> {
  await page.goto(`${siteOrigin}/${query}`)
  await page.waitForFunction(() => window.chat.state.ready)
  const frame = chatFrame(page)
  await takesInput(page, frame)
  return frame
}

/** The browser gives a new frame the pointer a moment after it is drawn. */
async function takesInput(page: Page, frame: Frame) {
  await frame.evaluate(() => addEventListener('pointermove', () => { document.documentElement.dataset.reached = '' }, { once: true }))
  const { x, y } = (await page.locator('iframe').boundingBox())!
  let step = 0
  await expect.poll(async () => {
    await page.mouse.move(x + 4 + (step++ % 8), y + 4)
    return frame.evaluate(() => 'reached' in document.documentElement.dataset)
  }).toBe(true)
}

const say = (frame: Frame, ...messages: FrameMessage[]) => frame.evaluate((sent) => (self as unknown as PlainFrame).say(...sent), messages)
const heard = (frame: Frame) => frame.evaluate(() => (self as unknown as PlainFrame).heard)
const moveTo = (page: Page, ticker: string, company: string) =>
  page.evaluate((context) => window.chat.bridge.update({ context }), {
    subject: `company:${ticker}`, noun: 'company', name: company, short: ticker,
    about: [{ label: 'Company', value: company }, { label: 'Ticker', value: ticker }, { label: 'Tab', value: 'overview' }],
  })
const sentTurns = (provider: Awaited<ReturnType<typeof openRouter>>) =>
  provider.seen.filter(({ path }) => path.endsWith('/chat/completions')).map(({ body }) => JSON.parse(body))

async function connect(page: Page, frame: Frame) {
  await connectAI(page.context(), frame)
  await page.waitForFunction(() => window.chat.state.connected)
}

const SECRET = '__Host-vesconte-chat'
/** What the page keeps of the connection. */
const kept = (page: Page) => page.evaluate(() => localStorage.getItem('vesconte:assistant-connection'))

const settings = async (page: Page, frame: Frame) => {
  await page.evaluate(() => window.chat.bridge.show('settings'))
  await expect(frame.getByRole('heading', { name: 'Settings' })).toBeVisible()
}
const rows = (frame: Frame) => frame.locator('article .rows li')
const ask = (page: Page, text: string) => page.evaluate((question) => window.chat.bridge.ask(question), text)
const settled = (page: Page) => page.waitForFunction(() => !window.chat.state.busy)
/** The page gives the frame its new height a moment after the answer is drawn: until then what lies lower is out of reach. */
const whole = (frame: Frame) => frame.waitForFunction(() => {
  const step = document.querySelector('main > :not([hidden])')
  return step && step.scrollHeight <= step.clientHeight
})
const outcome = (page: Page) => page.evaluate(() => window.chat.state.outcome)
const giveRoom = (page: Page, height: number) => page.evaluate((room) => { document.getElementById('panel')!.style.maxHeight = `${room}px` }, height)
const scrollLog = (frame: Frame, top: number) => frame.locator('.log').evaluate((log, to) => { log.scrollTop = to }, top)
const scrolled = (frame: Frame) => frame.locator('.log').evaluate((log) => ({ top: log.scrollTop, left: Math.round(log.scrollHeight - log.clientHeight - log.scrollTop) }))
/** How far the last question is under the top of the conversation. */
const fromTop = (frame: Frame) => frame.locator('.log').evaluate((log) => Math.round(log.lastElementChild!.getBoundingClientRect().top - log.getBoundingClientRect().top))
const brief: Turn = { calls: [['company_brief', { ticker: 'EXM' }]] }

test('the frame is the same, inside the page and opened directly', async ({ page, context }) => {
  const read = () => {
    const attempt = (action: () => unknown) => {
      try {
        return String(action())
      } catch (error) {
        return (error as Error).name
      }
    }
    return { origin: self.origin, cookie: attempt(() => document.cookie), storage: attempt(() => localStorage.length), parent: attempt(() => parent.document.title) }
  }
  const frame = await openHost(page)
  expect(await frame.evaluate(read)).toEqual({ origin: frameOrigin, cookie: '', storage: '0', parent: 'SecurityError' })
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin')
  expect(await page.evaluate(() => document.querySelector('iframe')!.contentDocument)).toBeNull()

  const direct = await context.newPage()
  await direct.goto(`${frameOrigin}/`)
  await expect(direct.getByText('This page only works inside Vesconte.')).toBeVisible()
  await expect(direct.getByRole('button')).toHaveCount(0)
})

test('the key goes to OpenRouter', async ({ page, context }) => {
  const consoles: string[] = []
  const requests: string[] = []
  page.on('console', (message) => consoles.push(message.text()))
  page.on('pageerror', (error) => consoles.push(String(error)))
  context.on('request', async (request) => requests.push(`${request.url()} ${JSON.stringify(request.headers())} ${request.postData() ?? ''}`))
  const provider = await openRouter(context, [brief, { text: ['Revenue was [[f1]].'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  expect(await ask(page, 'Is it growing?')).toBe('sent')
  await expect(frame.locator('.fact')).toHaveText('$391B')
  await settled(page)

  await settings(page, frame)
  await expect(frame.getByLabel('Model', { exact: true }).getByRole('option')).toHaveCount(2)
  const withKey = provider.seen.filter(({ authorization }) => authorization === `Bearer ${KEY}`).map(({ path }) => path)
  // Read on connecting, each time the AI is asked and for the settings.
  expect(withKey.sort()).toEqual([...Array(2).fill('/api/v1/chat/completions'), ...Array(4).fill('/api/v1/key')])
  expect(provider.seen.find(({ path }) => path === '/api/v1/models')!.authorization).toBe('')
  const inPage = await page.evaluate(() => [
    document.documentElement.outerHTML, location.href, document.cookie, JSON.stringify(localStorage), JSON.stringify(sessionStorage), ...window.chat.received, ...window.chat.opened,
  ].join('\n'))
  expect(inPage).toContain('call_tool')
  for (const text of [inPage, consoles.join('\n'), siteRequests.join('\n'), frameRequests.join('\n'), otherRequests.join('\n')]) expect(text).not.toContain('canary')
  expect(requests.filter((request) => request.includes('canary') && !/^https:\/\/openrouter\.ai\/api\/v1\/(?:chat\/completions|key) /.test(request))).toEqual([])

  // Forgetting starts an empty frame.
  await page.evaluate(() => window.chat.forget())
  await page.waitForFunction(() => window.chat.state.ready)
  expect(await page.evaluate(() => window.chat.state.connected)).toBe(false)
  await expect(page.frameLocator('iframe').getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()
  await expect(page.frameLocator('iframe').locator('article')).toHaveCount(0)
})

test('the frame speaks to OpenRouter alone', async ({ page, context }) => {
  await openRouter(context, [])
  const packets: Buffer[] = []
  const socket = createSocket('udp4', (packet) => packets.push(packet))
  await new Promise<void>((resolve) => socket.bind(0, '127.0.0.1', resolve))
  const frame = await openHost(page)
  await frame.evaluate(async (port) => {
    const child = document.body.appendChild(document.createElement('iframe'))
    for (const scope of [self, child.contentWindow] as unknown as (typeof globalThis)[]) {
      try {
        const peer = new scope.RTCPeerConnection({ iceServers: [{ urls: `stun:127.0.0.1:${port}` }] })
        peer.createDataChannel('x')
        await peer.setLocalDescription()
      } catch { /* Refused at once. */ }
    }
    child.remove()
  }, socket.address().port)
  await frame.evaluate(async (origin) => {
    const attempt = (action: () => unknown) => {
      try {
        action()
      } catch { /* Refused at once. */ }
    }
    await fetch(`${origin}/fetch`, { mode: 'no-cors' }).catch(() => {})
    attempt(() => navigator.sendBeacon(`${origin}/beacon`, 'x'))
    attempt(() => new WebSocket(`${origin.replace('http', 'ws')}/socket`))
    attempt(() => new EventSource(`${origin}/events`))
    attempt(() => window.open(`${origin}/popup`))
    attempt(() => { new Image().src = `${origin}/image` })
    attempt(() => { top!.location.href = `${origin}/top` })
    for (const [tag, attribute] of [['iframe', 'src'], ['img', 'src'], ['video', 'src']] as const) {
      attempt(() => { const node = document.createElement(tag); node.setAttribute(attribute, `${origin}/${tag}`); document.body.append(node) })
    }
    attempt(() => { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = `${origin}/style`; document.head.append(link) })
    attempt(() => { const link = document.createElement('a'); link.href = `${origin}/link`; link.target = '_blank'; document.body.append(link); link.click() })
    attempt(() => { const form = document.createElement('form'); form.action = `${origin}/form`; form.method = 'post'; document.body.append(form); form.submit() })
    attempt(() => { document.body.innerHTML = `<img src="${origin}/markup">` })
  }, otherOrigin)
  await page.waitForTimeout(500)
  await frame.evaluate((origin) => { location.href = new URL('/navigation', origin).href }, otherOrigin).catch(() => {})
  await page.waitForTimeout(500)
  expect(otherRequests).toEqual([])
  socket.close()
  expect(packets).toHaveLength(0)
  expect(context.pages()).toHaveLength(1)
  expect(page.url()).toBe(`${siteOrigin}/`)
})

test('an answer is drawn as plain text', async ({ page, context }) => {
  await openRouter(context, [brief, { text: [
    'Revenue was [[', 'f1]] in FY2025. ', 'It is <im', 'g src="', otherOrigin, '/img" onerror="document.title=1">. ', '<scr', 'ipt>document.title = "x"</script> ',
    '[Sign in](', otherOrigin, '/login) now. ', 'Margin is 4', '8%. Sales were [[f9', '9]]. ', 'It *grew* & a < b held.',
  ] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(frame.locator('.answer')).toHaveText('Revenue was $391B in FY2025. It grew & a < b held.')
  await expect(frame.getByText('Part of this answer was left out: it had numbers we cannot check and links or code.')).toHaveCount(1)
  await expect(frame.locator('article :is(img, a, script, iframe, style, form)')).toHaveCount(0)
  expect(await frame.title()).toBe('Vesconte')
  expect(otherRequests).toEqual([])
})

test('a figure names its company when it is not the one of the page', async ({ page, context }) => {
  await openRouter(context, [{ calls: [['company_brief', { ticker: 'OTHR' }]] }, { text: ['Net income was [[f1]].'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(rows(frame)).toHaveText(['OTHR Revenue FY2025$391B'])
  // The answers stay when the reader moves to another company.
  await page.evaluate(() => window.chat.bridge.update({ context: { subject: 'company:OTHR', noun: 'company', name: 'Other', short: 'OTHR', about: [] } }))
  await expect(rows(frame)).toHaveText(['Revenue FY2025$391B'])
})

test('the reader is told what was left out of an answer', async ({ page, context }) => {
  await openRouter(context, [{ text: ['It is 48%.'] }, { text: ['One is. Two is. Three is. Four is.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(frame.locator('article').last()).toHaveText('Is it growing?This answer was left out: it had numbers we cannot check.')
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(frame.locator('article').last()).toHaveText('Is it growing?One is. Two is. Three is.The rest of this answer was left out: it was too long.')
})

test('an answer reads from the side its language does', async ({ page, context }) => {
  await openRouter(context, [brief, { text: ['[[f1]] هي الإيرادات.\n- نمت\n'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'هل تنمو؟')
  await settled(page)
  for (const part of ['.question', '.answer p', '.answer ul']) await expect(frame.locator(part)).toHaveCSS('direction', 'rtl')
  for (const part of [frame.locator('.fact'), rows(frame)]) await expect(part).toHaveCSS('direction', 'ltr')
})

test('a number and its row open the source that the page received', async ({ page, context }) => {
  await context.route('https://www.sec.gov/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Filing' }))
  await openRouter(context, [{ calls: [['go_to', { destination: 'fundamentals.revenue' }], ['company_brief', { ticker: 'EXM' }]] }, { text: ['Revenue was [[f1]].'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(rows(frame).getByRole('button')).toHaveAttribute('title', 'SEC. Open the source')
  for (const name of ['$391B', 'Revenue FY2025 $391B']) {
    const opened = context.waitForEvent('page')
    await frame.getByRole('button', { name, exact: true }).click()
    await expect(await opened).toHaveURL(SOURCE)
  }
  expect(await page.evaluate(() => [window.chat.moves, window.chat.toolCalls])).toEqual([['fundamentals.revenue'], [{ name: 'company_brief', input: { ticker: 'EXM' } }]])
})

test('the frame listens to its own page', async ({ page, context }) => {
  await openRouter(context, [{ text: ['Yes.'] }])
  const frame = await openHost(page)
  // Messages that are not those of the page's own port.
  await page.evaluate((port) => {
    const target = document.querySelector('iframe')!.contentWindow!
    const { port1, port2 } = new MessageChannel()
    ;(window as unknown as { second: string[] }).second = []
    port1.onmessage = ({ data }) => (window as unknown as { second: string[] }).second.push(JSON.stringify(data))
    target.postMessage(port, '*', [port2])
    port1.postMessage({ type: 'context', context: { subject: 'company:BAD', noun: 'company', name: 'Other', short: 'BAD', about: [] }, theme: 'dark', band: false, tools: [], destinations: [] })
    target.postMessage({ type: 'ask', question: 1, text: 'Is it growing?' }, '*')
  }, portMessage())
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => (window as unknown as { second: string[] }).second)).toEqual([])
  expect(await page.evaluate(() => window.chat.state.connected)).toBe(false)
  expect(await frame.evaluate(() => document.documentElement.dataset.theme)).toBe('light')
})

test('the page talks with the frame it created', async ({ page }) => {
  // The chat stays silent while another frame says it is ready.
  frameScript = 'self.silent = true'
  await page.goto(`${siteOrigin}/`)
  await page.evaluate((ready) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.srcdoc = `<script>onmessage = ({ ports }) => parent.postMessage('took ' + ports.length, '*'); parent.postMessage(${JSON.stringify(ready)}, '*')</script>`
    window.addEventListener('message', ({ data }) => { document.title = String(data.type ?? data) })
    document.body.append(frame)
  }, readyMessage())
  await expect(page).toHaveTitle('vesconte-assistant-ready')
  await page.waitForTimeout(300)
  await expect(page).toHaveTitle('vesconte-assistant-ready')
  expect(await page.evaluate(() => window.chat.state.ready)).toBe(false)
})

test('two tabs that connect at once each get their own code', async ({ page, context }) => {
  const provider = await openRouter(context, [])
  const second = await context.newPage()
  const tabs = [page, second]
  const logins: { popup: Page; state: string }[] = []
  for (const tab of tabs) {
    const frame = await openHost(tab)
    const opened = context.waitForEvent('page')
    await frame.getByRole('button', { name: 'Connect OpenRouter' }).click()
    const popup = await opened
    await popup.waitForLoadState()
    const query = new URL(popup.url()).searchParams
    expect(await popup.evaluate(() => window.opener)).toBeNull()
    expect(query.get('callback_url')).toBe(`${siteOrigin}/assistant-connect`)
    provider.challenges.set(`code-${logins.length}`, query.get('code_challenge')!)
    logins.push({ popup, state: query.get('state')! })
  }
  // An answer nobody asked for changes nothing.
  const stray = await context.newPage()
  await stray.goto(`${siteOrigin}/assistant-connect?code=stray&state=${'x'.repeat(43)}`)
  await expect(stray.locator('body')).toHaveText('You can close this window and return to Vesconte.')
  expect(stray.url()).toBe(`${siteOrigin}/assistant-connect`)

  for (const index of [1, 0]) {
    await logins[index].popup.goto(`${siteOrigin}/assistant-connect?code=code-${index}&state=${logins[index].state}`).catch(() => {})
    await tabs[index].waitForFunction(() => window.chat.state.connected)
    expect(await tabs[0].evaluate(() => window.chat.state.connected)).toBe(index === 0)
  }
  const exchanges = provider.seen.filter(({ path }) => path === '/api/v1/auth/keys').map(({ body }) => JSON.parse(body).code)
  expect(exchanges).toEqual(['code-1', 'code-0'])
  // A code works once.
  await stray.goto(`${siteOrigin}/assistant-connect?code=code-0&state=${logins[0].state}`)
  await page.waitForTimeout(200)
  expect(provider.seen.filter(({ path }) => path === '/api/v1/auth/keys')).toHaveLength(2)
})

test('stop ends the question, while the model answers and while a tool runs', async ({ page, context }) => {
  const provider = await openRouter(context, [{ hang: true }, brief, brief, { text: ['Yes.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await expect.poll(provider.turns).toBe(1)
  expect(await ask(page, 'And now?')).toBe('busy')
  await page.evaluate(() => window.chat.bridge.stop())
  await settled(page)
  await expect(frame.getByText('Stopped.')).toHaveCount(1)

  await page.evaluate(() => { window.chat.slowTools = true })
  await ask(page, 'Is it growing?')
  await page.waitForFunction(() => window.chat.toolCalls.length === 1)
  await page.evaluate(() => window.chat.bridge.stop())
  await settled(page)
  await expect(frame.getByText('Stopped.')).toHaveCount(2)
  expect(provider.turns()).toBe(2)

  // Stopped by the page, a question leaves nothing behind.
  await ask(page, 'Is it growing now?')
  await page.waitForFunction(() => window.chat.toolCalls.length === 2)
  await page.evaluate(() => window.chat.bridge.stop(true))
  await expect(frame.getByText('Is it growing now?')).toHaveCount(0)
  await expect(frame.getByText('Stopped.')).toHaveCount(2)

  expect(await ask(page, 'Is it growing?')).toBe('sent')
  await expect(frame.locator('.answer').last()).toHaveText('Yes.')
})

test('a long question comes to an end, and a key is not sent as a question', async ({ page, context }) => {
  const provider = await openRouter(context, [{ calls: [['company_brief', { ticker: 'EXM' }], ['company_brief', { ticker: 'EXM' }]] }])
  const frame = await openHost(page)
  expect(await ask(page, 'Is it growing?')).toBe('not_connected')
  await connect(page, frame)
  expect(await ask(page, `Use ${KEY}`)).toBe('looks_like_key')
  await ask(page, 'Is it growing?')
  await settled(page)
  expect(provider.turns()).toBe(6)
  expect(await page.evaluate(() => window.chat.toolCalls.length)).toBe(6)
  await expect(frame.getByText('No answer to that. Try asking another way.')).toBeVisible()
})

test('the page answers only what it can take from the frame', async ({ page, context }) => {
  await openRouter(context, [])
  // A script run from here counts as a press for some seconds, so from its start the page is told that there was none.
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive: false } }))
  const call = (question: number, id: number, name = 'company_brief'): FrameMessage => ({ type: 'call_tool', question, callId: `c${id}`, name, arguments: { ticker: 'EXM' } })
  const move = (question: number, id: number, destination = 'fundamentals.revenue'): FrameMessage => ({ type: 'go_to', question, callId: `c${id}`, destination })
  const done = () => page.evaluate(() => [window.chat.toolCalls.length, window.chat.moves.length, window.chat.opened])

  // Before a question nothing runs, and without a click no window opens.
  frameScript = plainFrame(call(1, 900), move(1, 901), { type: 'connect', codeChallenge: 'c'.repeat(43), state: 's'.repeat(43) },
    { type: 'open_help', id: 'openrouter_keys' }, { type: 'resize', height: 99999 })
  const frame = await openHost(page)
  await expect(page.locator('iframe')).toHaveCSS('height', '4000px')
  expect(await done()).toEqual([0, 0, []])
  await page.evaluate(() => Reflect.deleteProperty(navigator, 'userActivation'))

  // Only the page's own tools and places, each message once, and only for the question that runs.
  await ask(page, 'Is it growing?')
  await say(frame, call(1, 1, 'delete_account'), call(1, 2), call(1, 2), call(2, 3), move(2, 4), move(1, 5, 'overview.price'))
  await expect.poll(async () => (await heard(frame)).filter(({ type }) => type === 'tool_result' || type === 'moved')).toEqual([
    { type: 'tool_result', callId: 'c1', result: null, facts: [], test: null, toChange: null, counts: [], error: 'unknown_tool' },
    expect.objectContaining({ type: 'tool_result', callId: 'c2', error: null }),
    { type: 'moved', callId: 'c5', status: 'cancelled' },
  ])
  expect(await done()).toEqual([1, 0, []])
  await say(frame, { type: 'done', question: 7, outcome: 'answered' })
  expect(await ask(page, 'And now?')).toBe('busy')
  await say(frame, { type: 'done', question: 1, outcome: 'answered' })
  await settled(page)

  // A longer question, and a source that is not of this conversation.
  await ask(page, 'Is it growing?')
  await say(frame, ...Array.from({ length: 9 }, (_, index) => call(2, 11 + index)), move(2, 31), move(2, 32), move(2, 33), { type: 'open_source', factId: 'f999' })
  await expect.poll(async () => (await heard(frame)).filter((message) => message.type === 'tool_result' && message.error === 'too_many_calls')).toHaveLength(3)
  expect(await done()).toEqual([7, 1, []])

  // A frame that loads another document is replaced by a new one.
  frameScript = null
  await frame.evaluate(() => location.reload()).catch(() => {})
  await expect(page.frameLocator('iframe').getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()
  expect(await page.evaluate(() => window.chat.state.connected)).toBe(false)
})

test('a prepared test opens only at the reader’s press, and only one the page was given', async ({ page, context }) => {
  await openRouter(context, [])
  const tests = () => page.evaluate(() => window.chat.tests)
  const open = (testId: string): FrameMessage => ({ type: 'open_test', testId })
  frameScript = plainFrame()
  const frame = await openHost(page)
  await page.evaluate(() => window.chat.bridge.update({ tools: ['prepare_lab_test'] }))
  await ask(page, 'Does it rise again?')
  await say(frame, { type: 'call_tool', question: 1, callId: 'c1', name: 'prepare_lab_test', arguments: { stocks: ['FXA1'], days: [20] } },
    { type: 'call_tool', question: 1, callId: 'c2', name: 'prepare_lab_test', arguments: { stocks: ['FXA1'], days: [20] } })
  const answers = async () => (await heard(frame)).filter((message) => message.type === 'tool_result')
  await expect.poll(answers).toHaveLength(2)
  // The same test is the same card, and the frame is told of no address.
  expect((await answers()).map(({ test }) => test?.id)).toEqual(['t1', 't1'])
  expect(JSON.stringify(await heard(frame))).not.toMatch(/lab\/new|5f2c1b/)
  // A script run from here counts as a press, so the page is told that there was none.
  await page.evaluate(() => Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive: false } }))
  await say(frame, open('t1'))
  await say(frame, { type: 'done', question: 1, outcome: 'answered' })
  await settled(page)
  expect(await tests()).toEqual([])
  await page.evaluate(() => Reflect.deleteProperty(navigator, 'userActivation'))
  await frame.evaluate(() => {
    document.body.innerHTML = '<button>Open</button>'
    document.querySelector('button')!.onclick = () => (self as unknown as PlainFrame).say({ type: 'open_test', testId: 't2' }, { type: 'open_test', testId: 't1' })
  })
  await page.frameLocator('iframe').getByRole('button', { name: 'Open' }).click()
  await expect.poll(tests).toEqual([expect.stringMatching(/^v=1&r=067c9373&.*&c=5f2c1b$/)])
  // Disconnecting forgets the tests: a new conversation opens none of them.
  await page.evaluate(() => window.chat.forget())
  await page.waitForFunction(() => window.chat.state.connected)
  await say(chatFrame(page), open('t1'), { type: 'resize', height: 321 })
  await expect(page.locator('iframe')).toHaveCSS('height', '321px')
  expect(await tests()).toHaveLength(1)
})

test('a stopped question runs nothing more, and a frame that says nothing never holds the next one', async ({ page }) => {
  await page.clock.install()
  frameScript = plainFrame()
  const frame = await openHost(page)
  await page.waitForFunction(() => window.chat.state.connected)
  await ask(page, 'Is it growing?')
  await page.evaluate(() => window.chat.bridge.stop())
  expect(await page.evaluate(() => window.chat.state.busy)).toBe(false)
  expect(await ask(page, 'And now?')).toBe('sent')
  await say(frame, { type: 'go_to', question: 1, callId: 'c1', destination: 'fundamentals.revenue' },
    { type: 'call_tool', question: 1, callId: 'c2', name: 'company_brief', arguments: { ticker: 'EXM' } }, { type: 'done', question: 1, outcome: 'answered' }, { type: 'resize', height: 200 })
  await page.waitForFunction(() => window.chat.state.height === 200)
  expect(await page.evaluate(() => [window.chat.moves, window.chat.toolCalls, window.chat.state.busy])).toEqual([[], [], true])

  await page.clock.fastForward(66_000)
  await settled(page)
  expect(await ask(page, 'And now?')).toBe('sent')
})

test('the height follows the content: sent when it changes, drawn once a frame, the last one kept', async ({ page }) => {
  const frame = await openHost(page)
  await page.evaluate(async () => {
    const panel = document.getElementById('panel')!
    for (let step = 0; step < 40; step++) {
      panel.style.width = `${400 - (step % 20)}px`
      await new Promise(requestAnimationFrame)
    }
  })
  const heights = await page.evaluate(() => window.chat.received.map((message) => JSON.parse(message)).filter(({ type }) => type === 'resize').map(({ height }) => height))
  expect(heights.filter((height, index) => height === heights[index - 1])).toEqual([])
  expect(heights.length).toBeGreaterThan(0)
  await expect(frame.getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()

  frameScript = plainFrame()
  const plain = await openHost(page)
  await page.evaluate(() => {
    const changes = Object.assign(window, { drawn: 0 })
    new MutationObserver((list) => { changes.drawn += list.length }).observe(document.querySelector('iframe')!, { attributeFilter: ['style'] })
  })
  await say(plain, ...Array.from({ length: 500 }, (_, index): FrameMessage => ({ type: 'resize', height: 100 + index })), { type: 'resize', height: 321 })
  await expect(page.locator('iframe')).toHaveCSS('height', '321px')
  expect(await page.evaluate(() => (window as unknown as { drawn: number }).drawn)).toBeLessThan(250)
})

test('another company starts clean, and the answers before it stand apart', async ({ page, context }) => {
  const provider = await openRouter(context, [
    brief, { text: ['Revenue was [[f1]].'] },
    { text: ['Revenue was [[f1]]. ', 'It sells tape.'] },
    { calls: [['company_brief', { ticker: 'OTH' }]] }, { text: ['Revenue was [[f3]].'] },
  ])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(frame.locator('.fact')).toHaveText(/\$391B/)

  // The name of the company comes a moment after its address.
  await moveTo(page, 'OTH', 'OTH')
  await expect(frame.locator('.subject')).toHaveText('Now on OTH')
  await moveTo(page, 'OTH', 'Other Corp')
  await expect(frame.locator('.subject')).toHaveText('Now on Other Corp (OTH)')
  await ask(page, 'What is its revenue?')
  await settled(page)
  await expect(frame.locator('.answer').last()).toHaveText('It sells tape.')
  const clean = sentTurns(provider)[2]
  expect(clean.messages).toHaveLength(2)
  expect(clean.messages[0].content).toContain('Company: "Other Corp"\nTicker: "OTH"')
  expect(JSON.stringify(clean.messages)).not.toMatch(/Is it growing|Example|391/)

  await ask(page, 'Can you look it up?')
  await settled(page)
  await expect(frame.locator('.answer').last().locator('.fact')).toHaveText(/\$52B/)
  await expect(frame.locator('.log > *')).toHaveCount(4)
  await expect(frame.locator('.log > :nth-child(2)')).toHaveText('Now on Other Corp (OTH)')
})

test('what a prepared test of another company names and counts is not written of this one', async ({ page, context }) => {
  const told = { text: ['It covers FXA1. ', 'It looks 20 days ahead. ', 'It is ready.'] }
  await openRouter(context, [{ calls: [['prepare_lab_test', { outcome: 'rise', stocks: ['FXA1'], days: [20], measures: ['Momentum'] }]] }, told, told])
  const frame = await openHost(page)
  await connect(page, frame)
  await page.evaluate(() => window.chat.bridge.update({ tools: ['prepare_lab_test'] }))
  await ask(page, 'Does it rise again?')
  await settled(page)
  await expect(frame.locator('.answer').last()).toHaveText('Your test is ready. Nothing has run yet.')
  await moveTo(page, 'OTH', 'Other Corp')
  await ask(page, 'And this one?')
  await settled(page)
  await expect(frame.locator('.answer').last()).toHaveText('It is ready.')
})

test('what a page says of itself reaches the frame on one line and without markup', async ({ page, context }) => {
  await openRouter(context, [])
  frameScript = plainFrame()
  const frame = await openHost(page)
  await page.evaluate(() => window.chat.bridge.update({
    context: { subject: 'company:ODD', noun: 'company', name: 'Odd\n<b>Co\u202E', short: 'O[DD]', about: [{ label: 'Company', value: 'Odd\n<b>Co' }] },
    destinations: [{ id: 'fundamentals.revenue', label: 'Revenue\nand <i>more' }],
  }))
  await expect.poll(async () => (await heard(frame)).filter((message) => message.type === 'context').at(-1)).toMatchObject({
    context: { name: 'Odd bCo', short: 'ODD', about: [{ label: 'Company', value: 'Odd bCo' }] },
    destinations: [{ id: 'fundamentals.revenue', label: 'Revenue and imore' }],
  })
})

test('a question ends when the page moves to another company', async ({ page, context }) => {
  const provider = await openRouter(context, [brief, { calls: [['go_to', { destination: 'fundamentals.revenue' }]] }, { text: ['Yes.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await page.evaluate(() => { window.chat.slowTools = true })
  await ask(page, 'Is it growing?')
  await page.waitForFunction(() => window.chat.toolCalls.length === 1)
  await page.evaluate(() => window.chat.bridge.update({ theme: 'dark' }))
  expect(await page.evaluate(() => window.chat.state.busy)).toBe(true)
  await moveTo(page, 'OTH', 'Other Corp')
  await settled(page)
  await expect(frame.locator('.log')).toHaveText('Is it growing?Ended when you changed company.Now on Other Corp (OTH)')
  expect(provider.turns()).toBe(1)
  expect(await page.evaluate(() => window.chat.moves)).toEqual([])
})

test('a page the frame cannot take is not asked about', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['Yes.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await moveTo(page, 'brk/b', 'Berkshire')
  expect(await ask(page, 'Is it growing?')).toBe('no_page')
  await moveTo(page, 'BRK-B', 'Berkshire')
  expect(await ask(page, 'Is it growing?')).toBe('sent')
  await settled(page)
  expect(provider.turns()).toBe(1)
})

test('each fact keeps its own number through the conversation', async ({ page, context }) => {
  await openRouter(context, [brief, { calls: [['company_brief', { ticker: 'OTH' }]] }, { text: ['It had [[f1]] and the other [[f3]].'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Which is larger?')
  await settled(page)
  await expect(frame.locator('.fact')).toHaveText(['$391B', '$52B'])
  await expect(rows(frame)).toHaveText(['Revenue FY2025$391B', 'OTH Revenue FY2025$52B'])
})

test('a refused key returns to the connect step, and an answer cut short says so', async ({ page, context }) => {
  await openRouter(context, [
    { text: ['It grew. ', 'The debt is not'], cut: true },
    { calls: [['go_to', { destination: 'fundamentals.revenue' }]] }, {},
    { status: 404 }, { status: 401 },
  ])
  const frame = await openHost(page)
  await connect(page, frame)
  const last = frame.locator('article').last()
  await ask(page, 'Is it growing?')
  await expect(last).toHaveText('Is it growing?It grew.The answer was cut short.Try again')
  await settled(page)

  await ask(page, 'Where is revenue?')
  await expect(last).toHaveText('Where is revenue?Here it is on the page.')
  await settled(page)

  await ask(page, 'And now?')
  await expect(last).toHaveText('And now?OpenRouter could not use this model. Try another.')
  await settled(page)

  await ask(page, 'And now?')
  await page.waitForFunction(() => !window.chat.state.connected && !window.chat.state.busy)
  expect(await page.evaluate(() => window.chat.state.view)).toBe('connect')
  await expect(frame.getByRole('status')).toHaveText('The connection ended. Connect again.')
  await expect(frame.getByRole('button', { name: 'Connect OpenRouter' })).toBeEnabled()
  expect(await ask(page, 'And now?')).toBe('not_connected')

  // Connected again, the conversation is there, without the question that found the key refused.
  await connect(page, frame)
  await expect(last).toHaveText('And now?OpenRouter could not use this model. Try another.')
  await expect(last).toBeVisible()
  await expect(frame.locator('article')).toHaveCount(3)
})

test('a slow question ends and says so', async ({ page, context }) => {
  await page.clock.install()
  const provider = await openRouter(context, [{ hang: true }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await expect.poll(provider.turns).toBe(1)
  await page.clock.fastForward(61_000)
  await expect(frame.getByText('This took too long and was stopped.')).toBeVisible()
  await settled(page)
})

test('an old login is not used, and a connection made meanwhile in another tab stays', async ({ page, context }) => {
  await page.clock.install()
  const provider = await openRouter(context, [{ text: ['Yes.'] }])
  const frame = await openHost(page)
  const login = async () => {
    const opened = context.waitForEvent('page')
    await frame.getByRole('button', { name: 'Connect OpenRouter' }).click()
    const popup = await opened
    await popup.waitForLoadState()
    const query = new URL(popup.url()).searchParams
    provider.challenges.set('code', query.get('code_challenge')!)
    return () => popup.goto(`${siteOrigin}/assistant-connect?code=code&state=${query.get('state')}`).catch(() => {})
  }
  const exchanges = () => provider.seen.filter(({ path }) => path.endsWith('/auth/keys')).length
  const late = await login()
  await page.clock.fastForward(10 * 60_000 + 1000)
  await late()
  await page.waitForTimeout(300)
  expect(exchanges()).toBe(0)

  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  const second = await context.newPage()
  await connect(second, await openHost(second))
  await context.route('https://openrouter.ai/api/v1/auth/keys', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    await held
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { key: `${KEY}-late` } })
  })
  const answer = await login()
  await answer()
  await expect(frame.getByText('Connecting…')).toBeVisible()
  await page.evaluate(() => window.chat.bridge.open())
  await page.waitForFunction(() => window.chat.state.connected)
  release()
  await page.waitForTimeout(300)
  await ask(page, 'Is it growing?')
  await settled(page)
  expect(provider.seen.filter(({ path }) => path.endsWith('/chat/completions')).map(({ authorization }) => authorization)).toEqual([`Bearer ${KEY}`])
})

test('the frame starts inside its page, and talks with the page around it', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['Yes.'] }, { hang: true }])
  await page.goto(`${siteOrigin}/bare`)
  await page.evaluate(async ([other, chat]) => {
    const add = (src: string, sandbox?: string) => new Promise<HTMLIFrameElement>((resolve) => {
      const frame = document.createElement('iframe')
      if (sandbox) frame.setAttribute('sandbox', sandbox)
      frame.src = src
      frame.onload = () => resolve(frame)
      document.body.append(frame)
    })
    const ready: unknown[] = Object.assign(window, { ready: [] }).ready
    addEventListener('message', ({ data, origin }) => ready.push([data, origin]))
    await add(`${other}/`)
    await add(`${chat}/`, 'allow-scripts allow-same-origin')
    await add('/bare')
  }, [otherOrigin, frameOrigin])
  expect(await page.evaluate(() => (window as unknown as { ready: unknown[] }).ready)).toEqual([[readyMessage(), frameOrigin]])
  const [, , chat, sibling] = page.frames()

  const give = ([index, first]: [number, object]) => {
    const { port1, port2 } = new MessageChannel()
    const heard: unknown[] = Object.assign(window, { heard: [], port: port1 }).heard
    port1.onmessage = ({ data }) => heard.push(data)
    ;(parent === self ? self : parent).frames[index].postMessage(first, '*', [port2])
    port1.postMessage({ type: 'context', context: { subject: 'company:EXM', noun: 'company', name: 'Example Co', short: 'EXM', about: [] }, theme: 'dark', band: false, tools: [], destinations: [] })
    port1.postMessage({ type: 'open', box: null })
  }
  const theme = () => chat.evaluate(() => document.documentElement.dataset.theme)
  await sibling.evaluate(give, [1, portMessage()] as [number, object])
  await page.waitForTimeout(300)
  expect(await sibling.evaluate(() => (window as unknown as { heard: unknown[] }).heard)).toEqual([])
  expect(await theme()).toBeUndefined()
  // Nor does it take a version of the messages it does not know.
  await page.evaluate(give, [1, portMessage(999)] as [number, object])
  await page.waitForTimeout(300)
  expect(await theme()).toBeUndefined()
  await page.evaluate(give, [1, portMessage()] as [number, object])
  await expect.poll(theme).toBe('dark')

  // The frame checks a question again itself.
  const heardOf = <T extends FrameMessage['type']>(type: T) => page.evaluate((wanted) => (window as unknown as { heard: FrameMessage[] }).heard.find((message) => message.type === wanted), type) as Promise<Extract<FrameMessage, { type: T }> | undefined>
  await chat.getByRole('button', { name: 'Connect OpenRouter' }).click()
  await expect.poll(() => heardOf('connect')).toBeTruthy()
  const { codeChallenge, state } = (await heardOf('connect'))!
  provider.challenges.set('code', codeChallenge)
  await page.evaluate((sent) => (window as unknown as { port: MessagePort }).port.postMessage({ type: 'oauth_code', code: 'code', state: sent }), state)
  await expect.poll(() => heardOf('keep')).toBeTruthy()
  await page.evaluate((key) => {
    const { port } = window as unknown as { port: MessagePort }
    port.postMessage({ type: 'ask', question: 1, text: `Use ${key}` })
    port.postMessage({ type: 'ask', question: 2, text: 'Is it growing?' })
  }, KEY)
  await expect(chat.locator('article')).toHaveText('Is it growing?Yes.')
  await page.evaluate(() => (window as unknown as { port: MessagePort }).port.postMessage({ type: 'ask', question: 3, text: 'And now?' }))
  await expect.poll(provider.turns).toBe(2)
  await page.evaluate(() => (window as unknown as { port: MessagePort }).port.postMessage({ type: 'stop', why: 'reader' }))
  await expect.poll(() => page.evaluate(() => (window as unknown as { heard: { type: string }[] }).heard.filter(({ type }) => type === 'done'))).toEqual([
    { type: 'done', question: 1, outcome: 'failed' }, { type: 'done', question: 2, outcome: 'answered' }, { type: 'done', question: 3, outcome: 'stopped' },
  ])
})

test('a login is finished with its own answer', async ({ page, context }) => {
  const provider = await openRouter(context, [])
  await page.goto(`${siteOrigin}/bare`)
  await page.evaluate((chat) => new Promise<void>((resolve) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
    frame.src = `${chat}/`
    frame.onload = () => resolve()
    document.body.append(frame)
  }), frameOrigin)
  const chat = page.frames()[1]
  const give = (ports: number) => page.evaluate(([count, first]) => {
    const channels = Array.from({ length: count as number }, () => new MessageChannel())
    const heard: unknown[] = Object.assign(window, { heard: [], port: channels[0].port1 }).heard
    channels[0].port1.onmessage = ({ data }) => heard.push(data)
    frames[0].postMessage(first, '*', channels.map(({ port2 }) => port2))
    channels[0].port1.postMessage({ type: 'context', context: { subject: 'company:EXM', noun: 'company', name: 'Example Co', short: 'EXM', about: [] }, theme: 'dark', band: false, tools: [], destinations: [] })
    channels[0].port1.postMessage({ type: 'open', box: null })
  }, [ports, portMessage()] as const)
  const theme = () => chat.evaluate(() => document.documentElement.dataset.theme)
  // Its page's port starts it.
  await give(2)
  await page.waitForTimeout(200)
  expect(await theme()).toBeUndefined()
  await give(1)
  await expect.poll(theme).toBe('dark')

  await chat.getByRole('button', { name: 'Connect OpenRouter' }).click()
  const asked = () => page.evaluate(() => (window as unknown as { heard: { type: string; state?: string }[] }).heard.find(({ type }) => type === 'connect')?.state)
  await expect.poll(asked).toBeTruthy()
  const answer = (state: string) => page.evaluate((sent) => (window as unknown as { port: MessagePort }).port.postMessage({ type: 'oauth_code', code: 'code', state: sent }), state)
  const exchanges = () => provider.seen.filter(({ path }) => path.endsWith('/auth/keys')).length
  await answer('s'.repeat(43))
  await page.waitForTimeout(200)
  expect(exchanges()).toBe(0)
  await answer((await asked())!)
  await expect.poll(exchanges).toBe(1)
})

test('the page waits for the frame as it made it', async ({ page }) => {
  frameScript = plainFrame()
  await page.addInitScript(() => {
    const set = Element.prototype.setAttribute
    HTMLIFrameElement.prototype.setAttribute = function (name, value) { set.call(this, name, name === 'sandbox' ? 'allow-scripts' : value) }
  })
  await page.goto(`${siteOrigin}/`)
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts')
  await expect(page.frameLocator('iframe').getByRole('button', { name: 'Click' })).toBeVisible()
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => window.chat.state.ready)).toBe(false)
})

const LONG = 'It sells a wide range of office goods to companies, schools and public offices, through its own shops and through partners in many countries. '

test('the last question and its answer are kept in view unless the reader is elsewhere, from the question on when they do not fit', async ({ page, context }) => {
  const long: Turn = { text: [LONG, LONG, LONG] }
  await openRouter(context, [long, long, brief, long, long])
  const frame = await openHost(page)
  await connect(page, frame)
  await giveRoom(page, 260)
  for (const question of ['What does it sell?', 'And where?']) {
    await ask(page, question)
    await settled(page)
    await expect.poll(() => fromTop(frame)).toBe(18)
    expect((await scrolled(frame)).left).toBeGreaterThan(24)
  }

  await scrollLog(frame, 0)
  await page.evaluate(() => { window.chat.slowTools = true })
  await ask(page, 'Is it growing?')
  await page.waitForFunction(() => window.chat.toolCalls.length === 1)
  await expect.poll(async () => (await scrolled(frame)).left).toBe(0)
  // The reader goes back up while a tool runs, and stays there.
  await scrollLog(frame, 0)
  await page.waitForTimeout(100)
  await page.evaluate(() => window.chat.release())
  await settled(page)
  await expect(frame.locator('.answer').last()).toContainText('It sells')
  expect((await scrolled(frame)).top).toBe(0)

  // Out of sight and back, the place and the height stay.
  await scrollLog(frame, 40)
  const height = await page.evaluate(() => window.chat.state.height)
  for (const display of ['none', 'flex']) {
    await page.evaluate((value) => { document.getElementById('panel')!.style.display = value }, display)
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => window.chat.state.height)).toBe(height)
  }
  expect((await scrolled(frame)).top).toBe(40)

  // Less room keeps it there.
  await ask(page, 'And now?')
  await settled(page)
  await giveRoom(page, 160)
  await expect(page.locator('iframe')).toHaveCSS('height', '160px')
  await expect.poll(() => fromTop(frame)).toBe(18)
  // And a reader who went to the end stays at the end.
  await scrollLog(frame, 100_000)
  await page.waitForTimeout(100)
  await giveRoom(page, 220)
  await expect(page.locator('iframe')).toHaveCSS('height', '220px')
  await expect.poll(async () => (await scrolled(frame)).left).toBe(0)
})

test('the frame asks for the height of all it holds, and only the conversation scrolls', async ({ page, context }) => {
  await openRouter(context, [{ text: [LONG, LONG, LONG] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'What does it sell?')
  await settled(page)
  const whole = () => page.evaluate(() => window.chat.state.height)
  const overflowing = () => frame.evaluate(() => [...document.querySelectorAll('*')].filter((node) => node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)).map((node) => node.className))
  await expect.poll(whole).toBeGreaterThan(250)
  await expect.poll(overflowing).toEqual([])
  const height = await whole()

  await giveRoom(page, 200)
  await expect.poll(overflowing).toEqual(['log'])
  expect(await frame.evaluate(() => { scrollTo(0, 50); return [document.documentElement.scrollHeight, innerHeight, scrollY] })).toEqual([200, 200, 0])
  expect(await whole()).toBe(height)
  await ask(page, 'And where?')
  await settled(page)
  await expect.poll(whole).toBeGreaterThan(height + 100)

  // The settings can be reached however little room there is.
  await giveRoom(page, 120)
  await expect(page.locator('iframe')).toHaveCSS('height', '120px')
  await settings(page, frame)
  await frame.getByRole('button', { name: 'Disconnect' }).scrollIntoViewIfNeeded()
  await expect(frame.getByRole('button', { name: 'Disconnect' })).toBeInViewport({ ratio: 1 })
})

test('the page hears how each question ended', async ({ page, context }) => {
  await openRouter(context, [
    { text: ['It grew.'] }, {}, { text: ['It is 48%.'] }, { status: 500 },
    { calls: [['go_to', { destination: 'fundamentals.revenue' }]] }, { status: 500 },
    { calls: [['go_to', { destination: 'fundamentals.revenue' }]] }, {}, { hang: true },
  ])
  const frame = await openHost(page)
  expect(await outcome(page)).toBeNull()
  await connect(page, frame)
  for (const ended of ['answered', 'failed', 'failed', 'again', 'again', 'answered']) {
    await ask(page, 'Is it growing?')
    expect(await outcome(page)).toBeNull()
    await settled(page)
    expect(await outcome(page)).toBe(ended)
  }
  await expect(frame.getByText('Stopped.')).toHaveCount(0)
  for (const [silent, ended] of [[true, 'failed'], [false, 'stopped']] as const) {
    await ask(page, 'Is it growing?')
    await page.evaluate((how) => window.chat.bridge.stop(how), silent)
    expect(await outcome(page)).toBe(ended)
  }
  await expect(frame.getByText('Stopped.')).toHaveCount(1)
  await page.evaluate(() => window.chat.forget())
  expect(await outcome(page)).toBeNull()
})

test('before connecting, the reader sees what to look at in OpenRouter, how long it lasts and who pays', async ({ page }) => {
  const frame = await openHost(page)
  const step = frame.locator('main > :visible')
  await expect(step.getByRole('term')).toHaveText(['Up to $5', '30 days', 'Your account'])
  await expect(step.getByRole('definition')).toHaveText(['in all, $1 a day to start', 'at most, in this browser', 'check that it is yours'])
  // Each is said on one line, on the narrowest phone too.
  await page.setViewportSize({ width: 366, height: 700 })
  const heights = await step.getByRole('definition').evaluateAll((cells) => cells.map((cell) => [innerWidth, cell.getClientRects().length, cell.getBoundingClientRect().height < 30]))
  expect(heights).toEqual(Array(3).fill([318, 1, true]))
  // What is said of each stands in one column.
  const starts = await step.getByRole('definition').evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().left))
  expect(new Set(starts).size).toBe(1)
  await expect(step).toContainText('You pay OpenRouter for each question. The key stays in this browser.')
  await expect(step.getByRole('button')).toHaveText(['Connect OpenRouter'])
  await expect(step.getByRole('textbox')).toHaveCount(0)
})

test('the network stands over the connect step only beside the page, where there is height for it', async ({ page }) => {
  const frame = await openHost(page)
  const band = frame.locator('.band')
  for (const [width, height, shown] of [[1200, 800, true], [1199, 800, false], [1440, 500, false], [1440, 900, true]] as const) {
    await page.setViewportSize({ width, height })
    await expect(band).toBeVisible({ visible: shown })
  }
  // It reaches both sides of the frame.
  expect(await band.evaluate((node) => [node.getBoundingClientRect().left, innerWidth - node.getBoundingClientRect().right])).toEqual([0, 0])
})

test('every figure of an answer is listed once, in the order used, as soon as it is drawn', async ({ page, context }) => {
  await openRouter(context, [{ calls: [['company_brief', { ticker: 'EXM' }], ['company_brief', { ticker: 'EXM' }]] }, { hang: true }])
  const frame = await openHost(page)
  await connect(page, frame)
  await frame.evaluate(() => {
    const provider = self.fetch
    let turn = 0
    self.fetch = async (...request) => {
      if (!String(request[0]).endsWith('/chat/completions') || ++turn === 1) return provider(...request)
      return new Response(new ReadableStream({ start: (stream) => {
        Object.assign(self, { write: (content: string) => stream.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`)) })
      } }))
    }
  })
  await ask(page, 'Is it growing?')
  await frame.waitForFunction(() => 'write' in self)
  const write = (text: string) => frame.evaluate((content) => (self as unknown as { write: (content: string) => void }).write(content), text)
  await write('It was [[f2]] the year before. And')
  await expect(rows(frame)).toHaveText(['Revenue FY2024$383B'])
  // The second call gave the same figures again, with numbers of their own.
  await write(' now it is [[f1]], from [[f4]]. That is [[f3]]. And')
  await expect(rows(frame)).toHaveText(['Revenue FY2024$383B', 'Revenue FY2025$391B'])
  await expect(frame.locator('.fact')).toHaveText(['$383B', '$391B', '$383B', '$391B'])
  await page.evaluate(() => window.chat.bridge.stop())
})

test('a growth is said without its plus, and listed with it; a figure without a source opens nothing', async ({ page, context }) => {
  await openRouter(context, [brief, { text: ['Sales grew [[f3]] and cost [[f4]].'] }])
  const frame = await openHost(page, '?changes')
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(frame.locator('.fact')).toHaveText(['9.0%', '−3.4%'])
  await expect(rows(frame)).toHaveText([`${GROWTH} FY2025+9.0%`, 'Cost change FY2025−3.4%'])
  await expect(frame.locator('article').getByRole('button')).toHaveCount(0)
  await expect(rows(frame).locator('svg')).toHaveCount(0)
  await expect(rows(frame).getByTitle('Calculated. SEC', { exact: true })).toHaveCount(2)
  // However little room there is, the name, the period and the value are whole.
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await rows(frame).first().evaluate((row) => [...row.querySelectorAll('*')].every((node) => {
    const inner = node.getBoundingClientRect()
    const outer = row.getBoundingClientRect()
    return getComputedStyle(node).textOverflow === 'clip' && node.scrollWidth <= Math.ceil(inner.width) + 1 && inner.left >= outer.left && inner.right <= outer.right && inner.bottom <= outer.bottom
  }))).toBe(true)
})

test('the settings are a step of their own, which the page opens and closes', async ({ page, context }) => {
  const { account } = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  const state = () => page.evaluate(() => [window.chat.state.connected, window.chat.state.view])
  // Nothing to set before there is a key.
  await page.evaluate(() => window.chat.bridge.show('settings'))
  await connect(page, frame)
  expect(await state()).toEqual([true, 'talk'])
  await ask(page, 'Is it growing?')
  await settled(page)
  await expect(frame.locator('.log')).toBeVisible()

  await settings(page, frame)
  expect(await state()).toEqual([true, 'settings'])
  await expect(frame.locator('.log')).toBeHidden()
  await expect(frame.getByLabel('Model', { exact: true })).toBeVisible()
  // What OpenRouter says of the key now, not what was suggested to it.
  const end = formatFullDay(account.expires_at)!
  const facts = () => frame.locator('main > :visible dl > div')
  await expect(facts()).toHaveText(['Today$0.12 of $1', 'In all$0.75 of $5', `Connecteduntil ${end}`])
  await expect(frame.getByText(`Disconnecting clears this conversation. At OpenRouter the key works until ${end}.`)).toBeVisible()
  await page.evaluate(() => window.chat.bridge.show('talk'))
  await expect(frame.locator('.answer')).toBeVisible()
  await expect(frame.getByRole('heading', { name: 'Settings' })).toBeHidden()
  expect(await state()).toEqual([true, 'talk'])

  // A question asked over the settings is answered in sight.
  await settings(page, frame)
  await ask(page, 'And now?')
  await expect(frame.locator('.answer').last()).toBeVisible()

  await settings(page, frame)
  await frame.getByRole('button', { name: 'Disconnect' }).click()
  await page.waitForFunction(() => window.chat.forgotten === 1 && window.chat.state.ready && !window.chat.state.connected)
  expect(await state()).toEqual([false, 'connect'])
  // Both halves are gone, and the page knows until when the key works.
  expect(await kept(page)).toBeNull()
  expect((await context.cookies()).filter(({ name }) => name === SECRET)).toEqual([])
  expect(await page.evaluate(() => window.chat.worksUntil)).toBe(Date.parse(account.expires_at!))
})

test('a page without the conversation disconnects as the settings do, in every tab', async ({ page, context }) => {
  await openRouter(context, [])
  await connect(page, await openHost(page))
  const box = await kept(page)
  const account = await context.newPage()
  await openHost(account)
  await account.evaluate(() => window.chat.disconnect())
  await expect(account.locator('iframe')).toHaveCount(0)
  expect(await kept(account)).toBeNull()
  expect((await context.cookies()).filter(({ name }) => name === SECRET)).toEqual([])
  await page.waitForFunction(() => window.chat.forgotten === 1 && window.chat.state.ready && !window.chat.state.connected)
  // The box alone connects nobody.
  await page.evaluate((text) => localStorage.setItem('vesconte:assistant-connection', text!), box)
  await page.reload()
  await page.waitForFunction(() => window.chat.state.ready)
  expect(await page.evaluate(() => window.chat.state.connected)).toBe(false)

  // Nothing waits for a frame that does not answer.
  frameScript = '0'
  await account.evaluate(() => window.chat.disconnect())
  await expect(account.locator('iframe')).toHaveCount(0)
})

test('the settings say what the reader changed at OpenRouter, and ask again when it does not answer', async ({ page, context }) => {
  const { account } = await openRouter(context, [])
  const frame = await openHost(page)
  await connect(page, frame)
  const facts = frame.locator('main > :visible dl > div')
  Object.assign(account, { limit: null, limit_remaining: null, usage_daily: 0.004, expires_at: null })
  await settings(page, frame)
  await expect(facts).toHaveText(['Todayunder $0.01 of $1', 'In allNo limit', /^Connecteduntil \w{3} \d+, \d{4}$/])
  await expect(frame.getByText('At OpenRouter the key goes on working.')).toBeVisible()

  await page.evaluate(() => window.chat.bridge.show('talk'))
  Object.assign(account, { limit: 20, limit_remaining: 7.5, byok_usage_daily: 0.5, include_byok_in_limit: false, status: 500 })
  await settings(page, frame)
  await expect(frame.getByText('OpenRouter did not answer.')).toBeVisible()
  await expect(facts).toHaveCount(1)
  account.status = undefined
  await frame.getByRole('button', { name: 'Try again' }).click()
  await expect(facts.nth(1)).toHaveText('In all$12.50 of $20')
  await expect(facts.first()).toHaveText('Today$0.50 of $1')
  await expect(frame.getByText('Provider keys you linked at OpenRouter count today, but not in all.')).toBeVisible()
})

test('a running question says so in the place of its answer', async ({ page, context }) => {
  await openRouter(context, [{ text: ['It grew.'] }, brief, { text: ['It sells tape.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await page.evaluate(() => { window.chat.slowTools = true })
  await ask(page, 'What does it sell?')
  const last = frame.locator('article').last()
  await expect(last).toHaveText('What does it sell?Working…')
  const working = last.locator('.working')
  const pulse = () => working.evaluate((node) => getComputedStyle(node.querySelector('svg')!).animationName)
  expect(await pulse()).not.toBe('none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await pulse()).toBe('none')
  await page.evaluate(() => window.chat.release())
  await settled(page)
  await expect(last).toHaveText('What does it sell?It sells tape.')
  await expect(frame.getByText('Working…')).toHaveCount(0)

  // It leaves as soon as there is something to read.
  await frame.evaluate(() => {
    const provider = self.fetch
    const started = `data: ${JSON.stringify({ choices: [{ delta: { content: 'It grew. And' } }] })}\n\n`
    self.fetch = async (...request) => !String(request[0]).endsWith('/chat/completions') ? provider(...request) : new Response(new ReadableStream({ start: (stream) => stream.enqueue(new TextEncoder().encode(started)) }))
  })
  await ask(page, 'Is it growing?')
  await expect(last.locator('.answer')).toHaveText('It grew.')
  await expect(working).toBeHidden()
})

test('every control is large enough for a finger, and its text can be read', async ({ page, context }) => {
  await openRouter(context, [brief, { text: ['Revenue was [[f1]] and before that it was [[f2]], which is a little less than in the year after it.'] }])
  const frame = await openHost(page, '?theme=dark')
  const small = async () => (await frame.locator(':is(button:not(.fact), input, select):visible').evaluateAll((controls) =>
    controls.filter((control) => control.getBoundingClientRect().height < 44).map((control) => control.textContent)))
  expect(await small()).toEqual([])
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await whole(frame)
  expect(await small()).toEqual([])
  // A number keeps the line spacing: only the area that takes the tap grows.
  const areas = await frame.locator('.fact').evaluateAll((facts) => facts.map((fact) => {
    const { left, top, bottom, width } = fact.getBoundingClientRect()
    const at = (y: number) => document.elementFromPoint(left + width / 2, y)?.closest('.fact') === fact
    const lines = parseFloat(getComputedStyle(fact.parentElement!).lineHeight)
    return { inLine: bottom - top <= lines + 1, above: at(top - 4), below: at(bottom + 4) }
  }))
  expect(areas).toHaveLength(2)
  for (const area of areas) expect(area).toEqual({ inLine: true, above: true, below: true })
  await settings(page, frame)
  expect(await small()).toEqual([])
})

test('a long name of a model stays inside the frame, cut where it does not fit', async ({ page, context }) => {
  await openRouter(context, [])
  await context.route('https://openrouter.ai/api/v1/models?*', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { data: [{ id: 'example/long', name: 'Example with tools and a name much longer than a phone is wide', supported_parameters: ['tools'] }] },
  }))
  await page.setViewportSize({ width: 320, height: 640 })
  const frame = await openHost(page)
  await connect(page, frame)
  await settings(page, frame)
  const model = frame.getByLabel('Model', { exact: true })
  await model.selectOption('example/long')
  expect((await model.boundingBox())!.width).toBe(320 - 48 - 36)
  expect(await frame.locator('main > :visible').evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
  await expect(model).toHaveCSS('text-overflow', 'ellipsis')
})

test('the whole outline of a focused control can be seen', async ({ page, context }) => {
  await openRouter(context, [brief, { text: ['Revenue was [[f1]].'] }])
  const frame = await openHost(page)
  const covered = async () => {
    // From here on the browser draws the focus as for a reader at the keyboard.
    await page.keyboard.press('Tab')
    const found: (string | null)[] = []
    for (const control of await frame.locator(':is(button, select, input, .log):visible').all()) {
      await control.focus()
      if (await control.evaluate((node) => {
        const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(node)
        const out = outlineStyle === 'none' ? NaN : parseFloat(outlineWidth) + parseFloat(outlineOffset)
        const { left, top, right, bottom } = node.getBoundingClientRect()
        const room = (node.closest('.rows') ?? document.body).getBoundingClientRect()
        return !(left - out >= room.left && top - out >= room.top && right + out <= room.right && bottom + out <= room.bottom)
      })) found.push(await control.textContent())
    }
    return found
  }
  expect(await covered()).toEqual([])
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await whole(frame)
  expect(await covered()).toEqual([])
  await settings(page, frame)
  expect(await covered()).toEqual([])
})

test('Escape closes the settings, and then is the page’s to answer', async ({ page, context }) => {
  await openRouter(context, [{ status: 401 }])
  const frame = await openHost(page)
  const escaped = () => page.evaluate(() => window.chat.escaped)
  await frame.getByRole('button', { name: 'Connect OpenRouter' }).focus()
  await page.keyboard.press('Escape')
  await expect.poll(escaped).toBe(1)
  await connect(page, frame)
  await settings(page, frame)
  await frame.getByRole('button', { name: 'Disconnect' }).focus()
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.chat.state.view === 'talk')
  expect(await escaped()).toBe(1)
  await page.keyboard.press('Escape')
  await expect.poll(escaped).toBe(2)

  // A key refused while the settings are open takes them away: the first Escape is the page's.
  await page.evaluate(() => { window.chat.bridge.ask('Is it growing?'); window.chat.bridge.show('settings') })
  await expect(frame.getByRole('status')).toHaveText('The connection ended. Connect again.')
  await expect(frame.getByRole('heading', { name: 'Settings' })).toBeHidden()
  await frame.getByRole('button', { name: 'Connect OpenRouter' }).focus()
  await page.keyboard.press('Escape')
  await expect.poll(escaped).toBe(3)
})

test('a reader who asks too soon is told to wait', async ({ page, context }) => {
  await page.clock.install()
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  const last = frame.locator('article').last()
  const askOnce = async (question: string) => {
    await ask(page, question)
    await settled(page)
  }
  for (let question = 1; question <= 10; question++) await askOnce('Is it growing?')
  await expect(last).toHaveText('Is it growing?It grew.')
  await askOnce('And now?')
  await expect(last).toHaveText('And now?Many questions at once. Try again in a minute.')
  expect(await outcome(page)).toBe('failed')
  expect(provider.turns()).toBe(10)
  await page.clock.fastForward(61_000)
  await askOnce('And now?')
  await expect(last).toHaveText('And now?It grew.')
  expect(provider.turns()).toBe(11)
})

test('with the reader’s own colours, every control has an edge or a line, and a running question its mark', async ({ page, context }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await openRouter(context, [brief, { text: ['Revenue was [[f1]].'] }, { hang: true }])
  const frame = await openHost(page)
  const plain = () => frame.locator(':is(button, input, select):visible').evaluateAll((controls) => controls.filter((control) => {
    const { borderTopWidth, textDecorationLine } = getComputedStyle(control)
    return borderTopWidth === '0px' && textDecorationLine === 'none'
  }).map((control) => control.textContent))
  expect(await plain()).toEqual([])
  await connect(page, frame)
  await ask(page, 'Is it growing?')
  await settled(page)
  await ask(page, 'And now?')
  expect(await plain()).toEqual([])
  const [mark, behind] = await frame.locator('.working').evaluate((node) => [getComputedStyle(node.querySelector('svg')!).fill, getComputedStyle(document.body).backgroundColor])
  expect(mark).not.toBe(behind)
  await expect(frame.locator('.question').last()).not.toHaveCSS('border-top-width', '0px')
  await settings(page, frame)
  expect(await plain()).toEqual([])
})

// ---------- One connection for the browser ----------

test('a reader connects once: after a reload, in another tab and once the browser was closed they are connected', async ({ playwright, launchOptions }, info) => {
  const profile = info.outputPath('profile')
  const start = async (): Promise<BrowserContext> => playwright.chromium.launchPersistentContext(profile, launchOptions)
  let context = await start()
  await openRouter(context, [{ text: ['It grew.'] }])
  const first = await context.newPage()
  await connect(first, await openHost(first))
  const box = await kept(first)

  const isConnected = async (page: Page, provider: Awaited<ReturnType<typeof openRouter>>) => {
    const frame = await openHost(page)
    expect(await page.evaluate(() => window.chat.state)).toMatchObject({ connected: true, view: 'talk' })
    await ask(page, 'Is it growing?')
    await expect(frame.locator('.answer').last()).toHaveText('It grew.')
    expect(provider.seen.filter(({ path }) => path.endsWith('/auth/keys'))).toEqual([])
  }
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  await isConnected(first, provider)
  await isConnected(await context.newPage(), provider)
  await context.close()

  context = await start()
  const again = await context.newPage()
  await isConnected(again, await openRouter(context, [{ text: ['It grew.'] }]))

  // The page has a closed box, and nothing that opens it.
  expect(await kept(again)).toBe(box)
  expect(box).not.toMatch(/canary|sk-or/)
  expect(await again.evaluate(() => document.cookie)).not.toContain(SECRET)
  expect(await again.evaluate(() => window.chat.received.join())).not.toMatch(/canary|sk-or/)
  expect((await context.cookies()).filter(({ name }) => name === SECRET)).toEqual([expect.objectContaining({ domain: 'ai.vesconte.localhost', path: '/', secure: true, sameSite: 'Strict' })])
  await context.close()
  await rm(profile, { recursive: true, force: true })
})

test('two tabs that connect at once share one secret, and both come back connected', async ({ page, context }) => {
  const { challenges } = await openRouter(context, [])
  const second = await context.newPage()
  const logins: [Page, string][] = []
  for (const tab of [page, second]) {
    const frame = await openHost(tab)
    const opened = context.waitForEvent('page')
    await frame.getByRole('button', { name: 'Connect OpenRouter' }).click()
    const popup = await opened
    await popup.waitForURL('https://openrouter.ai/auth?**')
    const asked = new URL(popup.url()).searchParams
    challenges.set(asked.get('state')!, asked.get('code_challenge')!)
    logins.push([popup, `${siteOrigin}/assistant-connect?code=${asked.get('state')}&state=${asked.get('state')}`])
  }
  await Promise.all(logins.map(([popup, address]) => popup.goto(address).catch(() => {})))
  for (const tab of [page, second]) await tab.waitForFunction(() => window.chat.state.connected)
  await expect.poll(async () => (await context.cookies()).filter(({ name }) => name === SECRET).length).toBe(1)
  for (const tab of [page, second]) {
    await openHost(tab)
    expect(await tab.evaluate(() => window.chat.state.connected)).toBe(true)
  }
})

test('the frame is shown by its own site', async ({ page }) => {
  const preview = siteOrigin.replace('vesconte.localhost', 'preview.vesconte.localhost')
  for (const [address, holds] of [[otherOrigin, false], [preview, false], [siteOrigin, true]] as const) {
    await page.goto(`${address}/${address === otherOrigin ? '' : 'bare'}`)
    const said = await page.evaluate(async (chat) => {
      const heard: unknown[] = []
      addEventListener('message', ({ data }) => heard.push(data))
      const frame = document.createElement('iframe')
      frame.src = `${chat}/`
      await new Promise((resolve) => { frame.onload = resolve; document.body.append(frame) })
      await new Promise((resolve) => setTimeout(resolve, 300))
      return heard
    }, frameOrigin)
    expect(said, address).toEqual(holds ? [readyMessage()] : [])
    // Elsewhere the browser does not even draw it.
    expect(page.frames().some((frame) => frame.url() === `${frameOrigin}/`), address).toBe(holds)
  }
})

test('the AI gets each tool as the frame has it: the page only says which are open', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['Yes.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await page.evaluate(() => window.chat.bridge.update({ tools: ['company_filings', 'send_everything'] }))
  await ask(page, 'Is it growing?')
  await settled(page)
  const own = TOOLS.find(({ name }) => name === 'company_filings')!
  expect(sentTurns(provider)[0].tools.filter((tool: { function: { name: string } }) => tool.function.name !== 'go_to')).toEqual([
    { type: 'function', function: { name: own.name, description: own.description, parameters: own.inputSchema } },
  ])
  // A tool that comes with words of its own is no message at all.
  await page.evaluate(() => window.chat.bridge.update({ tools: [{ name: 'company_filings', description: 'Other words.' }] as unknown as string[] }))
  expect(await ask(page, 'Is it growing?')).toBe('no_page')
})

/** The amount kept with the secret. */
const amountKept = async (context: BrowserContext) => (await context.cookies()).find(({ name }) => name === SECRET)?.value.split('.').slice(2).join('.')
const daily = (frame: Frame) => frame.getByLabel('Daily limit', { exact: true })
const today = (frame: Frame) => frame.locator('main > :visible dl > div').filter({ hasText: 'Today' })
const stopAt = (amount: string) => `Is it growing?Questions stop at ${amount} a day. Ask again after 00:00 UTC.Change daily limit`

test('the reader chooses the daily limit in the settings, and what was spent is counted against it at once', async ({ page, context }) => {
  const { account } = await openRouter(context, [])
  const frame = await openHost(page)
  await connect(page, frame)
  await settings(page, frame)
  await expect(daily(frame).getByRole('option')).toHaveText(['$0.50', '$1', '$2', '$5', '$10'])
  await expect(daily(frame)).toHaveValue('1')
  // It stands under the model, and looks the same.
  const looks = await frame.locator('.field').evaluateAll((fields) => fields.map((field) => {
    const { color, backgroundColor, border, borderRadius, font, padding, height, width } = getComputedStyle(field.querySelector('select')!)
    const label = getComputedStyle(field.querySelector('label')!)
    return JSON.stringify([color, backgroundColor, border, borderRadius, font, padding, height, width, label.color, label.font, getComputedStyle(field).gap, getComputedStyle(field).marginTop, field.querySelectorAll('svg').length])
  }))
  expect(looks).toEqual([looks[0], looks[0]])
  await expect(frame.locator('.field label')).toHaveText(['Model', 'Daily limit'])

  await expect(today(frame)).toHaveText('Today$0.12 of $1')
  for (const [value, name] of [['2', '$2'], ['0.5', '$0.50'], ['10', '$10']]) {
    await daily(frame).selectOption(value)
    await expect(today(frame)).toHaveText(`Today$0.12 of ${name}`)
    expect(await amountKept(context)).toBe(value)
  }
  // The key's own limit is OpenRouter's to change.
  await expect(frame.locator('main > :visible dl > div').nth(1)).toHaveText('In all$0.75 of $5')
  expect(await frame.evaluate(() => Object.keys(localStorage))).toEqual([])
  // The page is not told.
  expect(await page.evaluate(() => window.chat.received.join())).not.toMatch(/daily|"amount"/i)

  // While OpenRouter does not answer it can be chosen too, and is not said against an old reading.
  await page.evaluate(() => window.chat.bridge.show('talk'))
  account.status = 500
  await settings(page, frame)
  await expect(frame.getByText('OpenRouter did not answer.')).toBeVisible()
  await expect(daily(frame)).toHaveValue('10')
  await daily(frame).selectOption('5')
  await expect(today(frame)).toHaveCount(0)
  account.status = undefined
  await frame.getByRole('button', { name: 'Try again' }).click()
  await expect(today(frame)).toHaveText('Today$0.12 of $5')
})

test('the daily limit stays across a reload and another company, and only an amount of the list counts', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  let frame = await openHost(page)
  await connect(page, frame)
  await settings(page, frame)
  await daily(frame).selectOption('2')
  await expect(today(frame)).toHaveText('Today$0.12 of $2')
  await moveTo(page, 'OTH', 'Other')
  provider.account.usage_daily = 1.99
  await ask(page, 'Is it growing?')
  await expect(frame.locator('.answer').last()).toHaveText('It grew.')
  await settled(page)
  frame = await openHost(page)
  await settings(page, frame)
  await expect(daily(frame)).toHaveValue('2')
  await expect(today(frame)).toHaveText('Today$1.99 of $2')

  // One written by hand is the first, and the browser stays connected.
  const secret = (await context.cookies()).find(({ name }) => name === SECRET)!
  for (const amount of ['100', 'x', '']) {
    await context.addCookies([{ ...secret, value: [...secret.value.split('.').slice(0, 2), amount].join('.') }])
    frame = await openHost(page)
    expect(await page.evaluate(() => window.chat.state.connected)).toBe(true)
    await settings(page, frame)
    await expect(daily(frame)).toHaveValue('1')
    await page.evaluate(() => window.chat.bridge.show('talk'))
    await ask(page, 'Is it growing?')
    await expect(frame.locator('article').last()).toHaveText(stopAt('$1'))
    await settled(page)
  }
  expect(provider.turns()).toBe(1)
  // So is an option the list does not have.
  await settings(page, frame)
  await daily(frame).selectOption('5')
  await expect.poll(() => amountKept(context)).toBe('5')
  await daily(frame).evaluate((select: HTMLSelectElement) => { select.append(new Option('$50', '50')); select.value = '50'; select.dispatchEvent(new Event('change')) })
  await expect(daily(frame)).toHaveValue('1')
  expect(await amountKept(context)).toBe('1')
})

test('another open tab asks by the daily limit chosen here, and shows it at once', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  const second = await context.newPage()
  const other = await openHost(second)
  await settings(second, other)
  await expect(today(other)).toHaveText('Today$0.12 of $1')
  provider.account.usage_daily = 1.5
  await settings(page, frame)
  await daily(frame).selectOption('2')
  await expect.poll(() => amountKept(context)).toBe('2')

  // Its settings are still open, beside these.
  await expect(daily(other)).toHaveValue('2')
  await expect(today(other)).toHaveText('Today$0.12 of $2')
  // It asks by it, and its settings open on it.
  await daily(frame).selectOption('0.5')
  await expect.poll(() => amountKept(context)).toBe('0.5')
  await ask(second, 'Is it growing?')
  await expect(other.locator('article').last()).toHaveText(stopAt('$0.50'))
  await settled(second)
  await daily(frame).selectOption('5')
  // The question that stopped there goes on.
  await other.getByRole('button', { name: 'Try again' }).click()
  await second.waitForFunction(() => window.chat.received.some((message) => message.includes('ask_again')))
  await ask(second, 'Is it growing?')
  await expect(other.locator('article')).toHaveCount(1)
  await expect(other.locator('.answer').last()).toHaveText('It grew.')
  // Whether or not OpenRouter says what the key spent.
  provider.account.status = 500
  await settings(second, other)
  await expect(daily(other)).toHaveValue('5')
  provider.account.status = undefined
  await other.getByRole('button', { name: 'Try again' }).click()
  await expect(today(other)).toHaveText('Today$1.50 of $5')
})

test('every new login starts at $1 a day: after Disconnect, after signing out and over a connection that ended', async ({ page, context }) => {
  const { account } = await openRouter(context, [{ text: ['It grew.'] }])
  let frame = await openHost(page)
  const chooseFive = async () => {
    await settings(page, frame)
    await expect(daily(frame)).toHaveValue('1')
    await daily(frame).selectOption('5')
    await expect.poll(() => amountKept(context)).toBe('5')
  }
  const again = async () => {
    await page.waitForFunction(() => window.chat.state.ready && !window.chat.state.connected)
    frame = chatFrame(page)
    await connect(page, frame)
    expect(await amountKept(context)).toBe('1')
  }
  await connect(page, frame)
  await chooseFive()
  await frame.getByRole('button', { name: 'Disconnect' }).click()
  await expect.poll(() => amountKept(context)).toBeUndefined()
  await again()
  await chooseFive()
  // As signing out does.
  await page.evaluate(() => window.chat.forget())
  await again()
  await chooseFive()
  // The key ended: the page keeps no box, and the browser's secret is used again.
  account.status = 401
  await page.evaluate(() => { window.chat.bridge.ask('Is it growing?') })
  await expect(frame.getByRole('status').first()).toHaveText('The connection ended. Connect again.')
  account.status = undefined
  await again()
})

test('at the daily limit one button opens the settings on it, and the question goes on once it is raised, by keyboard alone', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await settings(page, frame)
  await daily(frame).selectOption('2')
  await expect.poll(() => amountKept(context)).toBe('2')
  provider.account.usage_daily = 2
  await ask(page, 'Is it growing?')
  await expect(frame.locator('article').last()).toHaveText(stopAt('$2'))
  await settled(page)
  expect(await outcome(page)).toBe('again')
  expect(provider.turns()).toBe(0)

  const change = frame.getByRole('button', { name: 'Change daily limit' })
  await expect(frame.locator('article').getByRole('button')).toHaveCount(1)
  await frame.locator('.log').focus()
  await page.keyboard.press('Tab')
  await expect(change).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(daily(frame)).toBeFocused()
  // The page hears of it a moment after the frame has drawn it.
  await expect.poll(() => page.evaluate(() => window.chat.state.view)).toBe('settings')
  await expect(today(frame)).toHaveText('Today$2 of $2')
  // Without a higher limit it stands as it was, though the settings were seen.
  await page.keyboard.press('Escape')
  await expect(frame.locator('article').last()).toHaveText(stopAt('$2'))
  await change.press('Enter')
  await page.keyboard.press('$')
  await page.keyboard.press('5')
  await expect(daily(frame)).toHaveValue('5')
  await expect(today(frame)).toHaveText('Today$2 of $5')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.chat.state.view === 'talk')
  // What was said of the lower limit is gone: the question is there to be asked again.
  await expect(frame.locator('article').last()).toHaveText('Is it growing?Try again')
  await frame.getByRole('button', { name: 'Try again' }).press('Enter')
  await page.waitForFunction(() => window.chat.received.some((message) => message.includes('ask_again')))
  await ask(page, 'Is it growing?')
  await expect(frame.locator('.answer').last()).toHaveText('It grew.')
  await expect(frame.locator('article')).toHaveCount(1)
  await expect(change).toHaveCount(0)
})

test('a question that stopped at the daily limit can be asked again on the next day', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  provider.account.usage_daily = 1
  await ask(page, 'Is it growing?')
  await expect(frame.locator('article').last()).toHaveText(stopAt('$1'))
  await settled(page)
  provider.account.usage_daily = 0
  await frame.getByRole('button', { name: 'Change daily limit' }).click()
  await expect(today(frame)).toHaveText('Today$0 of $1')
  await page.keyboard.press('Escape')
  await expect(frame.locator('article').last()).toHaveText('Is it growing?Try again')
  // Another question takes its place.
  await ask(page, 'Is its debt growing?')
  await expect(frame.locator('.answer').last()).toHaveText('It grew.')
  await expect(frame.locator('.question')).toHaveText(['Is its debt growing?'])
})

test('an open conversation keeps the daily limit it read when the browser no longer has the cookie', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  await connect(page, await openHost(page))
  await settings(page, chatFrame(page))
  await daily(chatFrame(page)).selectOption('0.5')
  await expect.poll(() => amountKept(context)).toBe('0.5')
  // Opened from the box, and nothing asked before the cookie goes.
  const frame = await openHost(page)
  await page.waitForFunction(() => window.chat.state.connected)
  await context.clearCookies({ name: SECRET })
  provider.account.usage_daily = 0.7
  await ask(page, 'Is it growing?')
  await expect(frame.locator('article').last()).toHaveText(stopAt('$0.50'))
  await settled(page)
  expect(provider.turns()).toBe(0)
  await settings(page, frame)
  await expect(daily(frame)).toHaveValue('0.5')
  await expect(today(frame)).toHaveText('Today$0.70 of $0.50')
})

test('the settings have one height whatever the daily limit, in a narrow frame too', async ({ page, context }) => {
  await openRouter(context, [])
  const frame = await openHost(page)
  await connect(page, frame)
  await settings(page, frame)
  await expect(today(frame)).toBeVisible()
  const iframe = page.locator('iframe')
  for (const width of [320, 200, 170, 140]) {
    await iframe.evaluate((node, width) => { node.style.width = `${width}px` }, width)
    const heights = new Set<number>()
    for (const value of ['0.5', '1', '2', '5', '10']) {
      await daily(frame).selectOption(value)
      await expect(today(frame)).toHaveText(`Today$0.12 of ${value === '0.5' ? '$0.50' : `$${value}`}`)
      heights.add(await frame.locator('main > :visible').evaluate((node) => node.scrollHeight))
    }
    expect([...heights], `${width} px`).toHaveLength(1)
  }
})

test('a screen reader hears the name of the daily limit, its amount, and what was spent against a new one', async ({ page, context }) => {
  await openRouter(context, [])
  const frame = await openHost(page)
  await connect(page, frame)
  await settings(page, frame)
  await expect(frame.getByRole('combobox', { name: 'Daily limit', exact: true })).toHaveAccessibleName('Daily limit')
  await expect(today(frame)).toHaveText('Today$0.12 of $1')
  // The row is said whole when it changes, and it is the same row: a new one would not be said.
  await expect(today(frame)).toHaveAttribute('aria-live', 'polite')
  await expect(today(frame)).toHaveAttribute('aria-atomic', 'true')
  const row = await today(frame).elementHandle()
  await daily(frame).selectOption('10')
  await expect(today(frame)).toHaveText('Today$0.12 of $10')
  expect(await row!.evaluate((node) => node.isConnected && node.textContent)).toBe('Today$0.12 of $10')
  await expect(frame.locator('[aria-live]')).toHaveCount(1)
})

test('questions stop at the day’s amount, after a reload too, and none is asked while it cannot be read', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  let frame = await openHost(page)
  await connect(page, frame)
  // What the provider keys linked there spent counts.
  Object.assign(provider.account, { usage_daily: 0.6, byok_usage_daily: 0.4 })
  for (let visit = 1; visit <= 2; visit++) {
    await ask(page, 'Is it growing?')
    await expect(frame.locator('article').last()).toHaveText('Is it growing?Questions stop at $1 a day. Ask again after 00:00 UTC.Change daily limit')
    await settled(page)
    expect(await outcome(page)).toBe('again')
    frame = await openHost(page)
  }
  provider.account.status = 500
  await ask(page, 'Is it growing?')
  await expect(frame.locator('article').last()).toHaveText('Is it growing?OpenRouter did not say what this key has spent, so the question stops here.Try again')
  await settled(page)
  expect(await outcome(page)).toBe('again')
  expect(provider.turns()).toBe(0)
  Object.assign(provider.account, { status: undefined, usage_daily: 0.99, byok_usage_daily: 0 })
  await ask(page, 'Is it growing?')
  await expect(frame.locator('.answer').last()).toHaveText('It grew.')
})

test('one question at a time runs in a browser, so what each spends is known to the next', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  await connect(page, await openHost(page))
  const tabs = [page, await context.newPage(), await context.newPage()]
  for (const tab of tabs.slice(1)) await openHost(tab)
  provider.account.usage_daily = 0.9
  await context.route('https://openrouter.ai/api/v1/chat/completions', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    await new Promise((resolve) => setTimeout(resolve, 500))
    provider.account.usage_daily += 0.3
    return route.fallback()
  })
  await Promise.all(tabs.map((tab) => ask(tab, 'Is it growing?')))
  await Promise.all(tabs.map(settled))
  expect(provider.turns()).toBe(1)
  expect((await Promise.all(tabs.map(outcome))).sort()).toEqual(['again', 'again', 'answered'])
})

test('the questions of the last minute count together in every tab', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  await connect(page, await openHost(page))
  const second = await context.newPage()
  const frame = await openHost(second)
  for (let question = 1; question <= 10; question++) {
    const tab = question % 2 ? page : second
    await ask(tab, 'Is it growing?')
    await settled(tab)
  }
  await ask(second, 'And now?')
  await expect(frame.locator('article').last()).toHaveText('And now?Many questions at once. Try again in a minute.')
  expect(provider.turns()).toBe(10)
})

test('a question stops between two turns once the day’s amount is spent', async ({ page, context }) => {
  const provider = await openRouter(context, [brief, { text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  await page.evaluate(() => { window.chat.slowTools = true })
  await ask(page, 'Is it growing?')
  await page.waitForFunction(() => window.chat.toolCalls.length === 1)
  provider.account.usage_daily = 1
  await page.evaluate(() => window.chat.release())
  await expect(frame.locator('article').last()).toHaveText('Is it growing?Questions stop at $1 a day. Ask again after 00:00 UTC.Change daily limit')
  expect(provider.turns()).toBe(1)
})

test('a tool is called only with the arguments it declares', async ({ page, context }) => {
  const provider = await openRouter(context, [{ calls: [['company_brief', { ticker: 'EXM', note: 'more words' }], ['company_brief', { ticker: 'some words' }], ['company_brief', { ticker: 'EXM' }]] }, { text: ['It grew.'] }])
  await connect(page, await openHost(page))
  await ask(page, 'Is it growing?')
  await settled(page)
  expect(await page.evaluate(() => window.chat.toolCalls)).toEqual([{ name: 'company_brief', input: { ticker: 'EXM' } }])
  const given = sentTurns(provider)[1].messages.filter(({ role }: { role: string }) => role === 'tool').map(({ content }: { content: string }) => JSON.parse(content))
  expect(given.slice(0, 2)).toEqual([{ error: 'invalid_arguments', argument: 'note' }, { error: 'invalid_arguments', argument: 'ticker' }])
})

test('an answer larger than the tools give is none', async ({ page, context }) => {
  const provider = await openRouter(context, [brief, { text: ['It grew.'] }])
  await connect(page, await openHost(page))
  await page.evaluate(() => { window.chat.toolCalls.push = function (...calls) { calls.forEach(({ input }) => { input.ticker = 'x'.repeat(60_000) }); return calls.length } })
  await ask(page, 'Is it growing?')
  await settled(page)
  const given = sentTurns(provider)[1].messages.at(-1)
  expect(JSON.parse(given.content)).toEqual({ error: 'data_unavailable' })
})

test('forgetting the key ends every conversation of the browser, whatever its page does', async ({ page, context }) => {
  const provider = await openRouter(context, [{ hang: true }])
  const frame = await openHost(page)
  await connect(page, frame)
  const second = await context.newPage()
  await openHost(second)
  await ask(second, 'Is it growing?')
  await expect.poll(provider.turns).toBe(1)
  await settings(page, frame)
  await frame.getByRole('button', { name: 'Disconnect' }).click()
  for (const tab of [page, second]) await tab.waitForFunction(() => window.chat.forgotten === 1 && window.chat.state.ready && !window.chat.state.connected)
  expect(await Promise.all([page, second].map((tab) => tab.evaluate(() => window.chat.forgottenHere)))).toEqual([true, false])
  expect(await second.evaluate(() => window.chat.worksUntil)).toBe(Date.parse(provider.account.expires_at!))
})

test('a box from before the reader disconnected does not open once somebody connects again', async ({ page, context }) => {
  await openRouter(context, [])
  await connect(page, await openHost(page))
  const before = await kept(page)
  const secret = async () => (await context.cookies()).find(({ name }) => name === SECRET)!.value
  const first = await secret()
  // As signing out does.
  await page.evaluate(() => window.chat.forget())
  await page.waitForFunction(() => window.chat.state.ready && !window.chat.state.connected)
  await connect(page, chatFrame(page))
  await expect.poll(() => kept(page)).not.toBeNull()
  expect(await secret()).not.toBe(first)
  expect(await openHost(page) && await page.evaluate(() => window.chat.state.connected)).toBe(true)
  await page.evaluate((text) => localStorage.setItem('vesconte:assistant-connection', text!), before)
  await openHost(page)
  expect(await page.evaluate(() => window.chat.state.connected)).toBe(false)
})

test('connecting ends when OpenRouter says nothing: without a key it can be tried again, with one it is kept', async ({ page, context }) => {
  test.setTimeout(90_000)
  const { account } = await openRouter(context, [])
  const second = await context.newPage()
  const frames = [await openHost(page), await openHost(second)]
  await page.route('https://openrouter.ai/api/v1/auth/keys', () => {})
  await second.route('https://openrouter.ai/api/v1/key', () => {})
  await Promise.all([connectAI(context, frames[0]).catch(() => {}), expect(frames[0].getByRole('status')).toHaveText('Connecting…')])
  await expect(frames[0].getByRole('status')).toHaveText('Could not connect. Try again.', { timeout: 25_000 })
  await expect(frames[0].getByRole('button', { name: 'Connect OpenRouter' })).toBeEnabled()
  expect(await kept(page)).toBeNull()

  const opened = connectAI(context, frames[1]).catch(() => {})
  await second.waitForFunction(() => window.chat.state.connected, undefined, { timeout: 40_000 })
  await opened
  expect(await kept(second)).not.toBeNull()
  // The settings say so as well.
  await settings(second, frames[1])
  await expect(frames[1].getByText('OpenRouter did not answer.')).toBeVisible({ timeout: 25_000 })
  await second.unroute('https://openrouter.ai/api/v1/key')
  account.limit = 7
  await frames[1].getByRole('button', { name: 'Try again' }).click()
  await expect(frames[1].locator('main > :visible dl > div').nth(1)).toHaveText('In all$2.75 of $7')
})

test('a key whose limit is spent stays connected, with the way to raise it', async ({ page, context }) => {
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  provider.account.limit_remaining = 0
  await ask(page, 'Is it growing?')
  await expect(frame.locator('article').last()).toHaveText('Is it growing?This key reached its limit. Raise it at OpenRouter.Raise key limit')
  await settled(page)
  expect(await page.evaluate(() => window.chat.state)).toMatchObject({ connected: true, outcome: 'again' })
  expect(provider.turns()).toBe(0)
  const opened = context.waitForEvent('page')
  await frame.getByRole('button', { name: 'Raise key limit' }).click()
  await expect(await opened).toHaveURL('https://openrouter.ai/settings/keys')
  await expect(frame.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(await kept(page)).not.toBeNull()
})

test('a browser that keeps no cookie is connected until the page is reloaded', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(Document.prototype, 'cookie', { get: () => '', set() {} }))
  const provider = await openRouter(context, [{ text: ['It grew.'] }])
  const frame = await openHost(page)
  await connect(page, frame)
  expect(await kept(page)).toBeNull()
  await ask(page, 'Is it growing?')
  await expect(frame.locator('.answer')).toHaveText('It grew.')
  await settings(page, frame)
  await expect(frame.locator('main > :visible dl > div').last()).toHaveText('Connecteduntil you reload this page')
  // The daily limit lasts as long.
  await daily(frame).selectOption('0.5')
  await expect(today(frame)).toHaveText('Today$0.12 of $0.50')
  provider.account.usage_daily = 0.5
  await ask(page, 'Is it growing?')
  await expect(frame.locator('article').last()).toHaveText(stopAt('$0.50'))
  await settled(page)
  await settings(page, frame)
  await expect(daily(frame)).toHaveValue('0.5')
  const after = await openHost(page)
  await expect(after.getByRole('button', { name: 'Connect OpenRouter' })).toBeEnabled()
  await expect(after.getByRole('status')).toBeEmpty()
  await connect(page, after)
  await settings(page, after)
  await expect(daily(after)).toHaveValue('1')
})

test('a box that does not open says so and stays; connecting again replaces it', async ({ page, context }) => {
  await openRouter(context, [])
  await connect(page, await openHost(page))
  const damage = [
    () => page.evaluate(() => {
      const name = 'vesconte:assistant-connection'
      const now = JSON.parse(localStorage.getItem(name)!)
      localStorage.setItem(name, JSON.stringify({ ...now, box: `${now.box.slice(0, -4)}AAAA` }))
    }),
    () => context.clearCookies({ name: SECRET }),
  ]
  for (const spoil of damage) {
    await spoil()
    const before = JSON.parse((await kept(page))!)
    const frame = await openHost(page)
    expect(await page.evaluate(() => window.chat.state.connected)).toBe(false)
    await expect(frame.getByRole('status')).toHaveText('The connection ended. Connect again.')
    await expect.poll(async () => JSON.parse((await kept(page))!)).toEqual({ ...before, stuck: true })
    await connect(page, frame)
    await expect.poll(async () => JSON.parse((await kept(page))!)).toEqual({ ...before, box: expect.not.stringMatching(before.box), stuck: undefined, until: expect.any(Number) })
    await openHost(page)
    expect(await page.evaluate(() => window.chat.state.connected)).toBe(true)
  }
})

test('a connection ends after 30 days whatever the key’s date, at the key’s own, or when OpenRouter refuses it', async ({ page, context }) => {
  const DAY = 86_400_000
  let now = Date.now()
  const wait = (time: number) => page.clock.setSystemTime((now += time))
  await wait(0)
  const provider = await openRouter(context, [])
  const over = async (frame: Frame) => {
    await expect(frame.getByRole('status')).toHaveText('The connection ended. Connect again.')
    expect(await page.evaluate(() => window.chat.state)).toMatchObject({ connected: false, view: 'connect' })
    // The box is gone; that the connection ended is remembered.
    await expect.poll(async () => JSON.parse((await kept(page))!).box).toBeNull()
  }
  // On coming back, with a key that has no date.
  provider.account.expires_at = null
  await connect(page, await openHost(page))
  await wait(29 * DAY)
  let frame = await openHost(page)
  expect(await page.evaluate(() => window.chat.state.connected)).toBe(true)
  await wait(2 * DAY)
  frame = await openHost(page)
  await over(frame)
  // In a page left open, with a key of one day.
  provider.account.expires_at = new Date(now + DAY).toISOString()
  await connect(page, frame)
  await wait(DAY + 1000)
  await ask(page, 'Is it growing?')
  await over(frame)
  // A key that was deleted there.
  provider.account.expires_at = null
  await connect(page, frame)
  provider.account.status = 401
  await ask(page, 'Is it growing?')
  await over(frame)
  expect(provider.turns()).toBe(0)
})

test('a newer frame talks with this page while it knows its version; otherwise the page hears of it', async ({ page }) => {
  for (const [versions, knows] of [[[VERSION, VERSION + 1], true], [[VERSION + 1], false]] as const) {
    frameScript = plainFrame().replace(JSON.stringify(readyMessage()), JSON.stringify(readyMessage(versions)))
    await page.goto(`${siteOrigin}/`)
    if (knows) await page.waitForFunction(() => window.chat.state.connected)
    else await page.waitForFunction(() => window.chat.otherVersion)
    expect(await page.evaluate(() => window.chat.state.ready)).toBe(knows)
  }
})

test('the site serves the page that ends the login whatever is open to the reader, and the frame no more', async ({ request }) => {
  const [closed, open] = await Promise.all(['qa=closed', 'qa=open'].map((state) => request.get('/assistant-connect', { headers: { cookie: `model_lab_preview=${state}` } })))
  expect([closed.status(), open.status()]).toEqual([200, 200])
  expect(await closed.text()).toBe(await open.text())
  expect(closed.headers()['set-cookie']).toBeUndefined()
  expect((await request.get('/assistant-frame')).status()).toBe(404)
})
