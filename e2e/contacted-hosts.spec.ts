import { expect, test } from '@playwright/test'
import { companyAt } from './fixtures/outside-hosts'

const PAGES = ['/', '/product', '/pricing', '/faq', '/markets', '/companies', '/picks/weekly', '/calendar', '/stocks/QAM', '/legal/privacy', '/sign-up'] as const

test('a visitor’s browser contacts the site and the companies of the Privacy text, and nobody else', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  const site = new URL(baseURL!).host
  const outside = new Map<string, Set<string>>()
  let toTheSite = 0
  let opened = ''
  const record = (address: string) => {
    const { protocol, host } = new URL(address)
    if (!/^(https?|wss?):$/.test(protocol)) return
    if (host === site) toTheSite += 1
    else outside.set(host, (outside.get(host) ?? new Set()).add(opened))
  }
  page.context().on('request', (request) => record(request.url()))
  page.on('websocket', (socket) => record(socket.url()))

  for (const path of PAGES) {
    opened = path
    const response = await page.goto(path, { waitUntil: 'load' })
    expect(response?.status(), path).toBe(200)
    // What loads only when it comes into view is asked for too.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForLoadState('networkidle', { timeout: 4_000 }).catch(() => {})
    // A hint to connect early contacts a host without a request.
    const hints = await page.locator('link[rel~="preconnect"], link[rel~="dns-prefetch"]').evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href))
    hints.filter(Boolean).forEach(record)
  }

  expect(toTheSite, 'the requests are recorded').toBeGreaterThan(PAGES.length)
  expect([...outside.keys()].map(companyAt), 'every page loads the sign-in code from Clerk').toContain('Clerk, Inc.')
  const strangers = [...outside].filter(([host]) => companyAt(host) === null).map(([host, pages]) => `${host}, from ${[...pages].join(' ')}`)
  expect(strangers, 'the Privacy text names no company for these hosts').toEqual([])
})
