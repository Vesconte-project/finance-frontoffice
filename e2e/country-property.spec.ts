import { expect, test, type Page } from '@playwright/test'

/** The Property tab of a country: its figures, what is still to come and what no source here has (e2e/fixtures/instrument-property.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const homes = (slug = 'qa-homes') => `/countries/${slug}/property`
const REAL = ['prices', 'regions', 'rates', 'incomes', 'loans', 'commercial', 'investment', 'taxes', 'others'], TO_COME = ['average', 'payment', 'types', 'share', 'sold', 'licensed', 'companies']
const NO_FIGURES = 'None of the sources used here has this for the country.'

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
  // The measure of the other countries is chosen with the keyboard too, and each has its own unit and period.
  const others = chapter(page, 'others'), measure = others.getByRole('radio', { name: 'House prices' })
  await measure.focus()
  await page.keyboard.press('ArrowRight')
  await expect(others.getByRole('radio', { name: 'Public investment' })).toBeChecked()
  await expect(others).toContainText('2025, of the 41 countries with that year.')
  await expect(chapter(page, 'commercial')).toContainText('All commercial property in the country, in one figure.')
  // A quarter without all of its months is no zero, and says why.
  await chapter(page, 'loans').getByText('Table', { exact: true }).click()
  await expect(chapter(page, 'loans')).toContainText('Not all months published')
  expect(seen).toEqual([])
})

test('what no source here has is said, a backend without the lines did not load, and the page stands', async ({ page }) => {
  await page.goto(homes('qa-homes-few'))
  await expect(chapter(page, 'prices')).toContainText('Not back at its earlier level by Q2 2026.')
  await expect(chapter(page, 'commercial')).toContainText('Offices alone, without shops or industry.')
  await expect(chapter(page, 'investment')).not.toContainText('EU average')
  for (const id of ['rates', 'incomes', 'loans', 'taxes']) await expect(chapter(page, id), id).toContainText(NO_FIGURES)
  await page.goto(homes('qa-homes-none'))
  await expect(chapter(page, 'others')).toContainText('Qa No Homes is not among them.')
  await page.goto(homes('qa-homes-old'))
  await expect(chapter(page, 'prices')).toContainText('House prices didn’t load')
  await expect(chapter(page, 'rates')).toContainText('Loan rates didn’t load')
  await expect(page.getByText(NO_FIGURES)).toHaveCount(0)
  // What was never on the page is still to come.
  for (const id of ['commercial', 'investment', 'taxes']) await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(1)
  await expect(chapter(page, 'others')).toContainText('Ten years to Q2 2026')
})

test('an answer that comes late keeps the page where it is', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(homes('qa-homes-late'), { waitUntil: 'commit' })
  const ids = ['regions', 'commercial', 'taxes', 'others', 'companies']
  // Where each chapter begins, in one look at the page: React can take a place away between finding it and measuring it.
  const tops = async (waiting: boolean) => (await (await page.waitForFunction(({ ids, waiting }) => {
    const drawn = (selector: string) => [...document.querySelectorAll(selector)].filter((one) => one.getClientRects().length > 0)
    const places = ids.flatMap((id) => drawn(`[data-research-chapter="${id}"]`).slice(0, 1).map((one) => one.getBoundingClientRect().y))
    const waits = drawn(waiting ? '[data-research-chapter="prices"] [aria-busy="true"]' : '[aria-busy="true"]').length > 0
    return document.fonts.status === 'loaded' && waits === waiting && places.length === ids.length && places
  }, { ids, waiting })).jsonValue()) as number[]
  const before = await tops(true), after = await tops(false)
  for (const [at, id] of ids.entries()) expect(Math.abs(after[at] - before[at]), id).toBeLessThanOrEqual(8)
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
