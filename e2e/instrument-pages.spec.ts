import { expect, test, type Page } from '@playwright/test'
import { EXAMPLE_ROWS } from '../lib/instruments/examples/search'
import { searchHref } from '../lib/search/href'
import { normalizeTickerIndexPayload } from '../lib/ticker-search'

/** The pages of funds, countries, currencies and the rest, as a reader meets them: found in the search, open to everyone. */

const PAGES = normalizeTickerIndexPayload({ items: EXAMPLE_ROWS }, null)!.items.map((item) => searchHref({ item }))

/** What a page says went wrong. A resource the page asked for and did not get counts. */
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}

for (const path of [...PAGES, '/countries']) {
  test(`${path} opens, says its figures are examples, and fits a phone`, async ({ page }) => {
    const seen = troubles(page)
    await page.setViewportSize({ width: 390, height: 844 })
    const response = await page.goto(path)
    expect(response!.status()).toBe(200)
    await expect(page.locator('[data-example]').first()).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(seen).toEqual([])
  })
}

test('the example mark stays when the band folds on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/commodities/gold')
  await page.mouse.move(200, 500)
  await expect(async () => {
    await page.mouse.wheel(0, 300)
    await expect(page.locator('html.chrome-scrolled')).toHaveCount(1, { timeout: 500 })
  }).toPass()
  await expect(page.locator('[data-example]').first()).toBeInViewport()
})

test("a fund's tab asked of a ticker that has no fund page opens the ticker", async ({ page }) => {
  await page.goto('/stocks/QAS/holdings')
  await expect(page).toHaveURL(/\/stocks\/QAS$/)
})
