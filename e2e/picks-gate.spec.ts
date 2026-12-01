import { expect, test, type Locator, type Page } from '@playwright/test'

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

/** Whether this fixture run publishes the free weekly ranking (it decides the way out of an empty page). */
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

/*
 * Every state of a ranking, signed out, on the real route. The fixture backend decides
 * which state each ranking is in:
 * - default: no ranking summary, so every ranking failed to load;
 * - E2E_STUB_PICKS=ranked: long term has 120 companies behind the gate, income has none
 *   (no company qualified) and short term is missing (failed);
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

    // The state sits inline in the list's place; no state takes the whole page.
    await expect(page.locator('[data-prompt-panel][data-surface="page"]')).toHaveCount(0)
    const panel = page.locator('[data-prompt-panel][data-surface="inline"]')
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
      // A count, and nothing drawn for the rows it stands for.
      await expect(page.locator('main li[aria-hidden="true"], main [aria-hidden="true"] li')).toHaveCount(0)
    } else {
      const locked = page.locator('[data-picks-pro-only]')
      await expect(panel).toHaveAttribute('data-status', 'locked')
      await expect(locked.getByRole('heading', { level: 2, name: `${label} ranking, in full` })).toBeVisible()
      await expect(locked).toContainText('The weekly ranking stays free.')
      await expect(locked.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
      await expect(locked.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', signIn)
    }
  })
}

test('the weekly ranking is public and never mislabels the market as a sector', async ({ page }) => {
  const response = await page.goto('/picks/weekly')
  expect(response?.status()).toBe(200)
  const state = await page.locator('[data-weekly-cut]').getAttribute('data-weekly-cut')
  expect(['ok', 'unpublished', 'unavailable']).toContain(state)
  if (state === 'ok') {
    expect(await page.locator('main a[href^="/stocks/"]').count()).toBeLessThanOrEqual(10)
    await expect(page.locator('[data-pick-disclosure]')).toBeVisible()
  }
  if (state === 'unpublished') {
    const panel = page.locator('[data-prompt-panel][data-surface="inline"][data-status="empty"]')
    await expect(panel.getByRole('heading', { name: 'Weekly ranking isn’t published yet' })).toBeVisible()
    await expectWayOut(panel, false)
  }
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
