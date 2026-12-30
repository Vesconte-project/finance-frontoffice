import { expect, test, type Page } from '@playwright/test'

/** The Property tab of a country: its figures, what is still to come and what nobody publishes (e2e/fixtures/instrument-property.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const homes = (slug = 'qa-homes') => `/countries/${slug}/property`
const REAL = ['prices', 'rates', 'incomes', 'loans', 'others'], TO_COME = ['regions', 'average', 'payment', 'types', 'share', 'sold', 'licensed', 'companies']
const NOBODY = 'None of the sources publishes this for the country.'

test('the tab is reached from the page of the country, and each block is real or says what it will show', async ({ page }) => {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await page.goto('/countries/qa-homes')
  await page.getByRole('navigation').getByRole('link', { name: 'Property', exact: true }).click()
  await expect(page).toHaveURL(/\/countries\/qa-homes\/property$/)
  await expect(page).toHaveTitle(/^Qa Homes Property/)
  for (const id of TO_COME) await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(1)
  for (const id of REAL) {
    await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(0)
    await expect(chapter(page, id), id).toContainText('Source: Qa')
  }
  const prices = chapter(page, 'prices'), change = prices.locator('[data-chart-headline]')
  await expect(change).toContainText('in 20 years')
  await prices.getByRole('radio', { name: '5Y' }).or(prices.getByRole('button', { name: '5Y' })).first().click()
  await expect(change).toContainText('in 5 years')
  await chapter(page, 'others').getByRole('button', { name: /Show all/ }).click()
  await expect(chapter(page, 'others').getByRole('link', { name: /Qa Few Homes/ })).toHaveAttribute('href', homes('qa-homes-few'))
  expect(seen).toEqual([])
})

test('what nobody publishes is said, a backend without the lines did not load, and the page stands', async ({ page }) => {
  await page.goto(homes('qa-homes-few'))
  await expect(chapter(page, 'prices')).toContainText('Not back at its earlier level by Q2 2026.')
  for (const id of ['rates', 'incomes', 'loans']) await expect(chapter(page, id), id).toContainText(NOBODY)
  await page.goto(homes('qa-homes-old'))
  await expect(chapter(page, 'prices')).toContainText('House prices didn’t load')
  await expect(chapter(page, 'rates')).toContainText('Loan rates didn’t load')
  await expect(page.getByText(NOBODY)).toHaveCount(0)
  await expect(chapter(page, 'others')).toContainText('Ten years to Q2 2026')
})

test('an answer that comes late keeps the page where it is', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(homes('qa-homes-late'), { waitUntil: 'commit' })
  await expect(chapter(page, 'regions')).toBeVisible()
  await expect(chapter(page, 'prices').locator('[aria-busy="true"]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = async (id: string) => (await chapter(page, id).boundingBox())!.y, before = await top('regions')
  await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
  expect(Math.abs((await top('regions')) - before)).toBeLessThanOrEqual(8)
})

test('no page is wider than the screen, in light and dark', async ({ page }) => {
  test.setTimeout(60_000)
  for (const slug of ['qa-homes', 'qa-homes-none']) {
    await page.goto(homes(slug))
    await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
    for (const width of [2200, 1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${slug}, ${width}, ${colorScheme}`).toBeLessThanOrEqual(0)
      }
    }
  }
})
