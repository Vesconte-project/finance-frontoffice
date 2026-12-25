import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type Page } from '@playwright/test'
import { FRAME } from './fixtures/frame'

/*
 * The policy that the running site really sends, the same for every reader, and what it does to
 * frames in the browser.
 */

const POLICY = `frame-ancestors 'self'; object-src 'none'; base-uri 'self'; frame-src 'self' ${FRAME} https://challenges.cloudflare.com https://*.protect.clerk.com`

let other: Server
let otherOrigin: string
let received: string[] = []
/** A page of another site that shows this one. */
let framed = ''

test.beforeAll(async () => {
  other = createServer((request, response) => {
    received.push(request.url ?? '')
    response.setHeader('content-type', 'text/html')
    response.end(request.url === '/frames-the-site' ? `<iframe src="${framed}"></iframe>` : 'other')
  })
  await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve))
  otherOrigin = `http://127.0.0.1:${(other.address() as AddressInfo).port}`
})
test.afterAll(() => other?.close())
test.beforeEach(() => { received = [] })

/** Addresses close to that of the page that ends the chat's login, and where its frame was. */
const LIKE_THE_CHAT = ['/assistant-frame', '/Assistant-Frame', '/ASSISTANT-CONNECT', '/assistant-framE?x=1', '/assistant%2Dframe', '/Assistant%2DFrame', '/%41ssistant-Connect', '/assistant-framex', '/assistant-frame/x', '/assistant-frame%0A']

const refused = (page: Page, directive: string) =>
  page.waitForEvent('console', { predicate: (message) => message.text().includes(directive) })

test('pages, files and errors carry the policy once', async ({ request }) => {
  for (const address of ['/', '/faq', '/stocks/QAS', '/sign-in', '/hero.html', '/no-such-page', ...LIKE_THE_CHAT]) {
    const policies = (await request.get(address)).headersArray().filter(({ name }) => name.toLowerCase() === 'content-security-policy')
    expect(policies, address).toHaveLength(1)
    expect(policies[0].value, address).toBe(POLICY)
  }
})

test('pages follow the site’s frame policy', async ({ page, baseURL }) => {
  for (const address of ['/faq', '/Assistant-Frame']) {
    framed = `${baseURL}${address}`
    const blocked = refused(page, 'frame-ancestors')
    await page.goto(`${otherOrigin}/frames-the-site`)
    await blocked
  }
})

test('the chat’s own pages keep their own policy', async ({ request, baseURL }) => {
  for (const [address, own] of [[FRAME, `frame-ancestors ${new URL(baseURL!).origin}`], [FRAME, 'sandbox allow-scripts allow-same-origin'], ['/assistant-connect', "frame-ancestors 'none'"]]) {
    const policies = (await request.get(address)).headersArray().filter(({ name }) => name.toLowerCase() === 'content-security-policy')
    expect(policies, address).toHaveLength(1)
    expect(policies[0].value).toContain("default-src 'none'")
    expect(policies[0].value).toContain(own)
  }
})

test('a page shows the chat frame', async ({ page }) => {
  // The other site is there, and hears a request.
  await page.goto('/faq')
  await page.evaluate((address) => fetch(address, { mode: 'no-cors' }), `${otherOrigin}/control`)
  expect(received).toEqual(['/control'])

  const openFrame = async (address: string) => {
    await page.goto('/faq')
    await page.evaluate((src) => {
      const frame = document.createElement('iframe')
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
      frame.src = src
      document.body.append(frame)
    }, address)
  }
  const attempts = ['window', 'link', 'top', 'form', 'navigation'] as const
  for (const attempt of attempts) {
    await openFrame(FRAME)
    await expect(page.frameLocator('iframe').getByRole('button', { name: 'Connect OpenRouter' })).toBeAttached()
    const frame = page.frames().find((candidate) => candidate.url() === `${FRAME}/`)!
    expect(await frame.evaluate(() => self.origin)).toBe(FRAME)
    await frame.evaluate(([kind, address]) => {
      const click = (target: string) => {
        const link = Object.assign(document.createElement('a'), { href: address, target })
        document.body.append(link)
        link.click()
      }
      if (kind === 'window') window.open(address)
      if (kind === 'link') click('_blank')
      if (kind === 'top') click('_top')
      if (kind === 'form') {
        const form = Object.assign(document.createElement('form'), { action: address })
        document.body.append(form)
        form.submit()
      }
      if (kind === 'navigation') location.href = address
    }, [attempt, `${otherOrigin}/${attempt}`])
    await page.waitForTimeout(400)
    expect(new URL(page.url()).pathname, attempt).toBe('/faq')
    expect(page.context().pages(), attempt).toHaveLength(1)
    expect(received, attempt).toEqual(['/control'])
  }
  // The page's own frames.
  const blocked = refused(page, 'frame-src')
  await openFrame(`${otherOrigin}/frame`)
  await blocked
  expect(received).toEqual(['/control'])
})

test('the frames of the sign-in still open', async ({ page, context }) => {
  const hosts = ['https://challenges.cloudflare.com', 'https://example.protect.clerk.com']
  for (const host of hosts) await context.route(`${host}/**`, (route) => route.fulfill({ contentType: 'text/html', body: `<p>${host}</p>` }))
  await page.goto('/faq')
  for (const host of hosts) {
    await page.evaluate((src) => { document.body.append(Object.assign(document.createElement('iframe'), { src })) }, `${host}/check`)
    await expect(page.frameLocator(`iframe[src^="${host}"]`).getByText(host)).toBeVisible()
  }
})
