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

test('a country that no source covers says it once, and what the backend does not know yet is still to come', async ({ page }) => {
  await page.goto(costs('qa-homes-none'))
  await expect(chapter(page, 'living')).toContainText('Today the figures cover European countries only.')
  await expect(page.locator('[data-research-chapter]').filter({ visible: true })).toHaveCount(2)
  await expect(chapter(page, 'others')).toContainText('2025, of the 41 countries with that year.')
  await expect(page.getByText('is not among them')).toHaveCount(0)
  await page.goto(costs('qa-homes-old'))
  for (const id of ['level', 'electricity', 'gas']) await expect(chapter(page, id).locator('[data-being-built="true"]').first(), id).toBeVisible()
})

test('an answer that comes late moves nothing that stands', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    const seen = window as unknown as { shifted: number }
    seen.shifted = 0
    new PerformanceObserver((list) => { for (const entry of list.getEntries()) seen.shifted += (entry as unknown as { value: number }).value }).observe({ type: 'layout-shift', buffered: true })
  })
  for (const [slug, blocks] of [['qa-homes-late', 4], ['qa-homes-none-late', 2]] as const) {
    await page.goto(costs(slug), { waitUntil: 'commit' })
    // Until it is known what the country has, only the first block has its place.
    await expect(chapter(page, 'level').locator('[aria-busy="true"]')).toBeVisible()
    await expect(page.locator('[data-research-chapter]').filter({ visible: true })).toHaveCount(1)
    await page.evaluate(() => document.fonts.ready)
    // Read in one step: the page may put the same chapter in place again while it starts, and a chapter found before that has no place any more.
    const top = () => page.evaluate(() => [...document.querySelectorAll('[data-research-chapter]')].find((each) => each.checkVisibility())!.getBoundingClientRect().y), before = await top()
    await page.evaluate(() => { (window as unknown as { shifted: number }).shifted = 0 })
    await expect(page.locator('[data-research-chapter]').filter({ visible: true })).toHaveCount(blocks)
    await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
    expect(Math.abs(await top() - before), slug).toBeLessThanOrEqual(1)
    expect(await page.evaluate(() => (window as unknown as { shifted: number }).shifted), slug).toBeLessThanOrEqual(0.02)
  }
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
