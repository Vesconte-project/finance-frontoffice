import { spawn, type ChildProcess } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from './fixtures/test'
import { FRAME } from './fixtures/frame'
import { hydrated } from './fixtures/hydrated'

/**
 * A server that has just started and whose first read of the search list is slow: it cannot tell yet that a ticker is a
 * fund, and draws it as a company. The app servers of the other tests read the list long ago, so this one has its own.
 */
const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`, production = process.env.PLAYWRIGHT_SERVER_MODE?.trim() === 'production'
/** Longer than a page waits for the list, and not longer than the read itself may take. */
const LIST_MS = 5000

const portOf = async (server: Server) => { await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done) }); return (server.address() as AddressInfo).port }
let backend: Server, app: ChildProcess, origin = '', listCame: Promise<void>

test.beforeAll(async () => {
  test.setTimeout(120_000)
  let came = () => {}
  listCame = new Promise((done) => { came = done })
  backend = createServer(async (request, response) => {
    const slow = request.url?.startsWith('/v1/instruments/index')
    if (slow) await new Promise((done) => { setTimeout(done, LIST_MS) })
    try {
      // What a company's page reads of a listing, the stub has of a fund without a page of its own: the same is said of this one.
      const asked = request.url ?? '/', listing = asked.startsWith('/v1/tickers/QAFLC/')
      const sent = await fetch(`${stub}${listing ? asked.replace('QAFLC', 'QAFNL') : asked}`), body = await sent.text()
      response.writeHead(sent.status, { 'content-type': sent.headers.get('content-type') ?? 'application/json' }).end(listing ? body.replaceAll('QAFNL', 'QAFLC') : body)
    } catch { response.writeHead(502).end() }
    if (slow) came()
  })
  const from = await portOf(backend), free = createServer(), port = await portOf(free)
  await new Promise((done) => { free.close(done) })
  origin = `http://localhost:${port}`
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', production ? 'start' : 'dev', '--port', String(port)], {
    env: { ...process.env, BACKEND_BASE_URL: `http://127.0.0.1:${from}`, NEXT_PUBLIC_CLERK_KEYLESS_DISABLED: 'true', ASSISTANT_FRAME_ORIGIN: FRAME, ...(production ? {} : { NEXT_DIST_DIR: '.next-playwright/late' }) }, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let said = '', stopped = ''
  for (const stream of [app.stdout, app.stderr]) stream?.on('data', (part: Buffer) => { said += part })
  app.once('error', (error) => { stopped ||= error.message })
  app.once('close', (code, signal) => { stopped ||= signal ?? `code ${code}` })
  // It answers without the list: no page of an instrument is asked for before the test's own.
  await expect.poll(() => {
    if (stopped) throw new Error(`The app server of this spec stopped before it answered (${stopped}):\n${said}`)
    return fetch(`${origin}/robots.txt`).then(({ ok }) => ok, () => false)
  }, { timeout: 90_000 }).toBe(true)
})
test.afterAll(async () => {
  app?.kill()
  backend?.closeAllConnections()
  await new Promise((done) => { backend.close(done) })
})

test('a fund that a server drew as a company opens its own page from Events, once the server knows it', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`${origin}/stocks/QAFLC`)
  const events = page.locator('[data-stock-ticker-layout]').getByRole('link', { name: 'Events', exact: true }).first()
  await expect(events).toBeVisible({ timeout: 30_000 })
  await hydrated(page)
  await listCame
  await events.click()
  await expect(page.getByRole('heading', { level: 2, name: 'Returns by period', exact: true }).filter({ visible: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { level: 2, name: 'Holdings', exact: true }).filter({ visible: true })).toBeVisible()
  await expect(page).toHaveURL(`${origin}/funds/QAFLC`)
})
