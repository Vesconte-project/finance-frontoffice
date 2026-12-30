import { expect, test, type Page } from '@playwright/test'

/** The Cost of living tab of a country: its figures, the states of each block and the choice of measure (e2e/fixtures/instrument-property.mjs). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const costs = (slug = 'qa-homes') => `/countries/${slug}/cost-of-living`
const ALL = ['level', 'electricity', 'gas', 'others']

test('the tab is reached from the page of the country, and the other countries are chosen by a list', async ({ page }) => {
  await page.goto('/countries/qa-homes')
  await page.getByRole('navigation').getByRole('link', { name: 'Cost of living', exact: true }).click()
  await expect(page).toHaveURL(/\/countries\/qa-homes\/cost-of-living$/)
  await expect(page).toHaveTitle(/^Qa Homes Cost of living/)
  for (const id of ALL) await expect(chapter(page, id), id).toContainText('Source: Qa')
  await expect(page.locator('[data-being-built="true"]').filter({ visible: true })).toHaveCount(0)
  const others = chapter(page, 'others')
  await others.getByRole('combobox', { name: 'Measure' }).selectOption({ label: 'Gas, homes' })
  await expect(others).toContainText('H1 2026, of the 41 countries with that half-year.')
  await expect(others.getByRole('link', { name: /^Qa Place 1\b/ })).toHaveAttribute('href', costs('qa-place-1'))
})

test('what no source here has is said, and what the backend does not know yet is still to come', async ({ page }) => {
  await page.goto(costs('qa-homes-none'))
  await expect(page.getByText('None of the sources used here has this for the country.').filter({ visible: true })).toHaveCount(4)
  await page.goto(costs('qa-homes-old'))
  for (const id of ['level', 'electricity', 'gas']) await expect(chapter(page, id).locator('[data-being-built="true"]').first(), id).toBeVisible()
})

test('an answer that comes late keeps the page where it is', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(costs('qa-homes-late'), { waitUntil: 'commit' })
  await expect(chapter(page, 'level').locator('[aria-busy="true"]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = async (id: string) => (await chapter(page, id).boundingBox())!.y, before = await Promise.all(ALL.map(top))
  await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
  for (const [at, id] of ALL.entries()) expect(Math.abs((await top(id)) - before[at]), id).toBeLessThanOrEqual(8)
})

test('the tab is no wider than the screen, in light and dark', async ({ page }) => {
  await page.goto(costs())
  await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.waitForTimeout(120)
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}, ${colorScheme}`).toBeLessThanOrEqual(0)
    }
  }
})
