import { expect, test } from '@playwright/test'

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

    const lockedBlock = page.locator('[data-picks-locked]')
    if ((await lockedBlock.count()) === 0) {
      test.skip(true, 'no gated ranking here; the fixture backend serves one with E2E_STUB_PICKS=ranked')
    }

    // What the reader sees.
    expect(await page.locator('main a[href^="/stocks/"]').count()).toBe(0)

    // What was actually sent. This is the assertion that matters.
    const raw = await (await request.get(`/picks/${reading}`)).text()
    const symbols = symbolsInPayload(raw)
    expect(symbols, `payload carried ${symbols.join(', ')}`).toEqual([])
  })
}

test('the locked block advertises a count and Sign in to a signed-out reader, never a name', async ({ page }) => {
  await page.goto('/picks/long-term')
  await page.waitForLoadState('networkidle')

  const locked = page.getByRole('heading', { name: /companies ranked/i })
  if ((await locked.count()) === 0) test.skip(true, 'no gated ranking; run with E2E_STUB_PICKS=ranked')

  await expect(locked).toBeVisible()
  const gate = page.locator('[data-picks-locked]')
  await expect(gate.getByRole('link', { name: /see plans/i })).toHaveAttribute('href', '/pricing')
  // Signed out, the second action is Sign in, back to this ranking.
  await expect(gate.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', '/sign-in?redirect_url=%2Fpicks%2Flong-term')
  await expect(gate.getByRole('link', { name: 'See weekly picks' })).toHaveCount(0)
  // The ranking around the gate stays: its header, tabs, method and disclosure.
  await expect(page.getByRole('heading', { level: 1, name: 'Long term' })).toBeVisible()
  await expect(page.getByRole('link', { name: /This week/ })).toHaveAttribute('href', '/picks/weekly')
  await expect(page.locator('[data-pick-disclosure]')).toContainText('not personal advice')

  // The placeholder rows must be decorative: no ticker text, and hidden from AT.
  const placeholders = page.locator('ul[aria-hidden="true"] li')
  expect(await placeholders.count()).toBeGreaterThan(0)
  for (const text of await placeholders.allInnerTexts()) {
    expect(text.trim()).toMatch(/^\d*$/)
  }
})

test('a ranking where no company qualified is empty, and a missing one failed', async ({ page }) => {
  test.skip(process.env.E2E_STUB_PICKS !== 'ranked', 'needs the fixture backend started with E2E_STUB_PICKS=ranked')
  await page.goto('/picks/income')
  const empty = page.locator('[data-prompt-panel][data-status="empty"]')
  await expect(empty.getByRole('heading', { name: 'No companies qualified' })).toBeVisible()
  await expect(empty.getByRole('link', { name: 'See weekly picks' })).toHaveAttribute('href', '/picks/weekly')
  await page.goto('/picks/short-term')
  const failed = page.locator('[data-prompt-panel][data-status="error"]')
  await expect(failed.getByRole('heading', { name: 'Short term ranking didn’t load' })).toBeVisible()
  await expect(failed.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('the weekly ranking is public and never mislabels the market as a sector', async ({ page }) => {
  const response = await page.goto('/picks/weekly')
  expect(response?.status()).toBe(200)
  const state = await page.locator('[data-weekly-cut]').getAttribute('data-weekly-cut')
  expect(['ok', 'unpublished', 'unavailable']).toContain(state)
  if (state === 'ok') {
    expect(await page.locator('main a[href^="/stocks/"]').count()).toBeLessThanOrEqual(10)
    await expect(page.locator('[data-pick-disclosure]')).toBeVisible()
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
  await page.goto('/screener')

  await expect(page.getByRole('heading', { level: 1, name: 'Signals aren’t published yet' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open rankings' })).toHaveAttribute('href', '/picks/long-term')
  const robotsTags = page.locator('meta[name="robots"]')
  expect(await robotsTags.count()).toBeGreaterThan(0)
  for (const tag of await robotsTags.all()) {
    await expect(tag).toHaveAttribute('content', /noindex/)
  }
})
