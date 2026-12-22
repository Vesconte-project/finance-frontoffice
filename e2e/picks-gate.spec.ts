import { expect, test, type Locator, type Page } from '@playwright/test'
import { CANARY_NAMES, CANARY_SYMBOLS } from './fixtures/picks-canary.mjs'
import { WEEKLY_SECTOR, WEEKLY_SYMBOLS } from './fixtures/picks-weekly.mjs'
import { PREVIEW_ROW_COUNT, PREVIEW_SYMBOL_PATTERN } from '../lib/ranking-preview'

/**
 * The rankings gate, checked where it actually matters: the bytes sent to the browser.
 *
 * Asserting that ten cards are visible proves nothing — the failure this guards
 * against is a page that renders ten rows while shipping twenty-five in the RSC
 * payload, where anyone can read them from devtools. So these tests read the raw
 * response body, which contains both the HTML and the inline flight data, and count
 * what is in it rather than what is on screen.
 */

const READINGS = ['long-term', 'income', 'short-term'] as const

/** Whether this fixture run serves the free weekly ranking (it decides the way out of an empty page). */
async function weeklyPublished(page: Page) {
  await page.goto('/picks/weekly')
  return (await page.locator('[data-weekly-cut]').getAttribute('data-weekly-cut')) === 'ok'
}

/** The way out of a page with nothing to show: the weekly ranking when it has rows, else the company search; never a Pro gate. */
async function expectWayOut(scope: Locator, published: boolean) {
  if (published) {
    await expect(scope.getByRole('link', { name: 'Open weekly ranking' })).toHaveAttribute('href', '/picks/weekly')
  } else {
    await expect(scope.getByRole('button', { name: 'Find a company' })).toBeVisible()
    await expect(scope.getByRole('link', { name: /ranking/i })).toHaveCount(0)
  }
  await expect(scope.locator('a[href^="/picks/long-term"], a[href^="/picks/income"], a[href^="/picks/short-term"]')).toHaveCount(0)
}

/** Every ranked card links to /stocks/{symbol}; nothing else on the page does. */
function symbolsInPayload(body: string): string[] {
  const found = new Set<string>()
  for (const match of body.matchAll(/\/stocks\/([A-Za-z0-9.\-%]{1,20})/g)) {
    const symbol = decodeURIComponent(match[1]!).toUpperCase()
    if (/^[A-Z0-9.\-]+$/.test(symbol)) found.add(symbol)
  }
  return [...found]
}

for (const reading of READINGS) {
  test(`anonymous visitors receive no ranked names on ${reading}`, async ({ page, request }) => {
    const response = await page.goto(`/picks/${reading}`)
    expect(response?.status()).toBe(200)
    await page.waitForLoadState('networkidle')

    // What the reader sees, whatever state the ranking is in.
    expect(await page.locator('main a[href^="/stocks/"]').count()).toBe(0)

    // What was actually sent. This is the assertion that matters.
    const raw = await (await request.get(`/picks/${reading}`)).text()
    const symbols = symbolsInPayload(raw)
    expect(symbols, `payload carried ${symbols.join(', ')}`).toEqual([])
  })
}

/**
 * The made-up picture under a locked ranking: hidden from assistive technology, inert,
 * always the same number of rows, and every symbol one no exchange can list.
 */
async function expectMadeUpPreview(page: Page) {
  const preview = page.locator('[data-prompt-overlay] [data-locked-preview]')
  await expect(preview).toHaveCount(1)
  await expect(preview).toHaveAttribute('aria-hidden', 'true')
  await expect(preview).toHaveAttribute('inert', '')
  await expect(preview.locator('a, button, input, [tabindex]')).toHaveCount(0)
  // Built in the browser once hydrated, never in the server's HTML.
  await expect(preview.locator('[data-preview-row]')).toHaveCount(PREVIEW_ROW_COUNT)
  for (const symbol of await preview.locator('[data-preview-symbol]').allInnerTexts()) {
    expect(symbol, 'a placeholder symbol no exchange lists').toMatch(PREVIEW_SYMBOL_PATTERN)
  }
  // The prompt over it is the block's accessible content.
  await expect(page.locator('[data-prompt-overlay] [data-prompt-panel]')).not.toHaveAttribute('aria-hidden', /.*/)
}

/*
 * Every state of a ranking, signed out, on the real route. The fixture backend decides
 * which state each ranking is in:
 * - default: no ranking summary, so every ranking failed to load;
 * - E2E_STUB_PICKS=ranked: long term has 120 companies behind the gate, income has none
 *   (no company qualified) and short term is missing (failed). The stub also holds the
 *   full long-term ranking with canary rows (e2e/fixtures/picks-canary.mjs) that a
 *   locked reader must never receive;
 * - E2E_PLATFORM=1: rankings are read through the platform session, which refuses a
 *   signed-out reader (401), so every ranking is the Pro-only state.
 */
type RankingState = 'failed' | 'empty' | 'locked-rows' | 'pro-only'
const MODE = process.env.E2E_PLATFORM === '1' ? 'platform' : process.env.E2E_STUB_PICKS === 'ranked' ? 'ranked' : 'default'
const STATES: Record<typeof MODE, Record<(typeof READINGS)[number], RankingState>> = {
  default: { 'long-term': 'failed', income: 'failed', 'short-term': 'failed' },
  ranked: { 'long-term': 'locked-rows', income: 'empty', 'short-term': 'failed' },
  platform: { 'long-term': 'pro-only', income: 'pro-only', 'short-term': 'pro-only' },
}
const LABELS = { 'long-term': 'Long term', income: 'Income', 'short-term': 'Short term' } as const

for (const reading of READINGS) {
  const state = STATES[MODE][reading]
  test(`${reading} keeps its header, tabs and method around its ${state} state (${MODE} fixture)`, async ({ page }) => {
    const published = state === 'empty' ? await weeklyPublished(page) : false
    await page.goto(`/picks/${reading}`)
    const label = LABELS[reading]
    const signIn = `/sign-in?redirect_url=%2Fpicks%2F${reading}`

    // The frame: the ranking's own h1, the tabs (this one current), its method and disclosure.
    await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible()
    const tabs = page.getByRole('navigation', { name: 'Rankings' })
    await expect(tabs.getByRole('link')).toHaveCount(4)
    await expect(tabs.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(tabs.getByRole('link', { name: /This week/ })).toHaveAttribute('href', '/picks/weekly')
    await expect(page.getByRole('heading', { level: 2, name: /How it.s read/ })).toBeVisible()
    await expect(page.locator('[data-pick-disclosure]')).toContainText('not personal advice')

    // The state sits in the list's place; no state takes the whole page. A locked
    // ranking is the overlay over made-up rows, a failed or empty one the inline state.
    await expect(page.locator('[data-prompt-panel][data-surface="page"]')).toHaveCount(0)
    const locked = state === 'locked-rows' || state === 'pro-only'
    const panel = page.locator(`[data-prompt-panel][data-surface="${locked ? 'overlay' : 'inline'}"]`)
    await expect(page.locator('[data-prompt-panel]')).toHaveCount(1)
    await expect(panel).toHaveCount(1)

    if (state === 'failed') {
      await expect(panel).toHaveAttribute('data-status', 'error')
      await expect(panel.getByRole('heading', { level: 2, name: `${label} ranking didn’t load` })).toBeVisible()
      await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible()
    } else if (state === 'empty') {
      await expect(panel).toHaveAttribute('data-status', 'empty')
      await expect(panel).toContainText('Empty')
      await expect(panel.getByRole('heading', { level: 2, name: 'No companies qualified' })).toBeVisible()
      await expectWayOut(panel, published)
    } else if (state === 'locked-rows') {
      const gate = page.locator('[data-picks-locked]')
      await expect(panel).toHaveAttribute('data-status', 'locked')
      await expect(gate.getByRole('heading', { level: 2, name: '120 companies ranked' })).toBeVisible()
      await expect(gate.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
      // Signed out, the second action is Sign in, back to this ranking.
      await expect(gate.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', signIn)
      await expect(gate.getByRole('link', { name: 'Open weekly ranking' })).toHaveCount(0)
      // The count, and under it a made-up picture: no real row, no link to a company.
      await expectMadeUpPreview(page)
      await expect(page.locator('main a[href^="/stocks/"], [data-pick-card]')).toHaveCount(0)
    } else {
      const gate = page.locator('[data-picks-pro-only]')
      await expect(panel).toHaveAttribute('data-status', 'locked')
      await expect(gate.getByRole('heading', { level: 2, name: `${label} ranking, in full` })).toBeVisible()
      await expect(gate).toContainText('The weekly ranking stays free.')
      await expect(gate.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
      await expect(gate.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', signIn)
      await expectMadeUpPreview(page)
      await expect(page.locator('main a[href^="/stocks/"], [data-pick-card]')).toHaveCount(0)
    }
  })
}

/*
 * The locked ranking's leak test: the page's HTML and flight data, and every response the
 * browser receives while it loads and hydrates, carry no ranked row. A signed-out reader on
 * the real route (ranked: the summary's count; platform: the account's 401). A signed-in free
 * reader needs Clerk, which browser QA does not run; its data path is the same summary read,
 * held by tests/locked-preview.test.ts.
 *
 * Positive control (ranked): the fixture backend holds the full long-term ranking with canary
 * rows one hop from the app, so the canaries' absence means the app never read or forwarded
 * them, not that there was nothing to leak.
 */
test.describe('a locked ranking sends no ranked row', () => {
  test.skip(MODE === 'default', 'needs a locked ranking: E2E_STUB_PICKS=ranked or E2E_PLATFORM=1')

  test(`long-term: no real row in the HTML, the flight data or any response; the picture is made up (${MODE} fixture)`, async ({ page, request }) => {
    test.setTimeout(90_000)
    if (MODE === 'ranked') {
      const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`
      const upstream = await (await request.get(`${stub}/v1/screener/rankings?reading=longTerm&limit=25`)).text()
      expect(upstream, 'the canary ranking exists upstream').toContain(CANARY_SYMBOLS[0])
    }

    const received: Promise<{ url: string; body: string }>[] = []
    const asked: string[] = []
    page.on('request', (sent) => {
      if (['fetch', 'xhr', 'eventsource', 'websocket'].includes(sent.resourceType())) asked.push(sent.url())
    })
    page.on('response', (response) => {
      if (['image', 'font', 'media'].includes(response.request().resourceType())) return
      received.push(response.text().then((body) => ({ url: response.url(), body }), () => ({ url: response.url(), body: '' })))
    })

    const landing = await page.goto('/picks/long-term')
    expect(landing?.status()).toBe(200)
    await page.waitForLoadState('networkidle')
    await expectMadeUpPreview(page)

    // The document itself: no company link, no ranked card, in the HTML or its flight data.
    const html = await landing!.text()
    expect(symbolsInPayload(html), 'company links in the locked page').toEqual([])
    expect(html).not.toContain('data-pick-card')
    // The made-up rows are built in the browser: the server's HTML has none.
    expect(html).not.toContain('data-preview-row')

    // Every response the browser received while loading and hydrating.
    const bodies = await Promise.all(received)
    expect(bodies.length).toBeGreaterThan(1)
    for (const { url, body } of bodies) {
      for (const canary of [...CANARY_SYMBOLS, ...CANARY_NAMES]) {
        expect(body.includes(canary), `${canary} in ${url}`).toBe(false)
      }
    }
    // Nothing in the browser asks for a ranking: the picture needs no data.
    expect(asked.filter((url) => /rank|pick/i.test(new URL(url).pathname) && !new URL(url).searchParams.has('_rsc')), 'ranking requests from the browser').toEqual([])

    // And what the reader's DOM holds after hydration.
    expect(await page.locator('[data-pick-card], main a[href^="/stocks/"]').count()).toBe(0)
    const dom = await page.content()
    for (const canary of CANARY_SYMBOLS) expect(dom.includes(canary), `${canary} in the DOM`).toBe(false)
  })
})

const WEEKLY = process.env.E2E_STUB_WEEKLY === 'down' ? 'unavailable' : process.env.E2E_STUB_WEEKLY === 'empty' ? 'empty' : 'ok'

test(`the free weekly ranking opens signed out, under the sector and week the backend names (${WEEKLY} fixture)`, async ({ page }) => {
  const response = await page.goto('/picks/weekly')
  expect(response?.status()).toBe(200)
  await expect(page.locator('[data-weekly-cut]')).toHaveAttribute('data-weekly-cut', WEEKLY)
  await expect(page.getByRole('navigation', { name: 'Rankings' }).getByRole('link', { name: /This week/ })).toHaveAttribute('aria-current', 'page')

  if (WEEKLY === 'unavailable') {
    // The page does not know which list it is, so it names no sector.
    await expect(page.getByRole('heading', { level: 1, name: 'Weekly ranking' })).toBeVisible()
    const panel = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
    await expect(panel.getByRole('heading', { level: 2, name: 'Weekly ranking didn’t load' })).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible()
    return
  }

  await expect(page.getByRole('heading', { level: 1, name: WEEKLY_SECTOR })).toBeVisible()
  await expect(page.locator('main')).toContainText('Week of Dec 21, 2026')
  // The disclosure rests on the criteria described on this page, so they are on it.
  const method = page.getByRole('complementary', { name: /How it.s read/ })
  await expect(method).toContainText('Yield')
  await expect(page.locator('[data-pick-disclosure]')).toContainText('the criteria described on this page')
  if (WEEKLY === 'empty') {
    const panel = page.locator('[data-prompt-panel][data-surface="inline"][data-status="empty"]')
    await expect(panel.getByRole('heading', { level: 2, name: 'No companies qualified' })).toBeVisible()
    await expectWayOut(panel, false)
    return
  }

  await expect(page.locator('[data-prompt-panel]')).toHaveCount(0)
  const list = page.getByRole('list', { name: `${WEEKLY_SECTOR} on income` })
  await expect(list.locator('[data-pick-card]')).toHaveCount(WEEKLY_SYMBOLS.length)
  // In the backend's order, with the income capital line.
  const hrefs = await list.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  expect(hrefs).toEqual(WEEKLY_SYMBOLS.map((symbol) => `/stocks/${symbol}`))
  await expect(list.locator('[data-pick-card]').first()).toContainText('$14,200 paid $1,000 in dividends last year')
  await expect(page.locator('[data-pick-disclosure]')).toContainText('Dec 18, 2026')
  await page.setViewportSize({ width: 320, height: 568 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('the lock copy that calls the weekly ranking free, and the tab, lead to a served list', async ({ page }) => {
  test.skip(WEEKLY !== 'ok', 'needs a served week')
  for (const id of ['picks.pro-only', 'picks.pro-only.signed-out']) {
    await page.goto(`/qa/states?id=${id}`)
    await expect(page.locator('[data-prompt-panel]')).toContainText('The weekly ranking stays free.')
  }
  await page.goto('/picks/long-term')
  await page.getByRole('navigation', { name: 'Rankings' }).getByRole('link', { name: /This week/ }).click()
  await expect(page).toHaveURL(/\/picks\/weekly$/)
  await expect(page.locator('[data-weekly-cut="ok"] [data-pick-card]')).toHaveCount(WEEKLY_SYMBOLS.length)
})

// QAS has an explicit active lifecycle; unmodelled summaries remain unavailable.
test('a company standing is free to an anonymous reader', async ({ page }) => {
  const response = await page.goto('/stocks/QAS/rankings')
  expect(response?.status()).toBe(200)
  const view = page.locator('[data-ticker-rankings]')
  await expect(view).toBeVisible()
  await expect(view.getByRole('heading', { name: 'Where QAS stands' })).toBeVisible()
  await expect(view.locator('[data-reading]')).toHaveCount(3)
  await expect(view.locator('[data-reading="longTerm"]')).toContainText(/Top \d+%|Bottom \d+%/)
  await expect(page.locator('[data-pick-disclosure]')).toContainText('not personal advice')
})

test('an unknown reading is a 404 rather than a fallback ranking', async ({ request }) => {
  const response = await request.get('/picks/nonsense')
  expect(response.status()).toBe(404)
})

test('Signals is a page state, kept out of the index', async ({ page }) => {
  const published = await weeklyPublished(page)
  await page.goto('/screener')

  await expect(page.getByRole('heading', { level: 1, name: 'Signals aren’t published yet' })).toBeVisible()
  await expectWayOut(page.locator('[data-prompt-panel]'), published)
  const robotsTags = page.locator('meta[name="robots"]')
  expect(await robotsTags.count()).toBeGreaterThan(0)
  for (const tag of await robotsTags.all()) {
    await expect(tag).toHaveAttribute('content', /noindex/)
  }
})
