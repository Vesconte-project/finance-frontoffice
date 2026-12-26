import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/** Foreign companies of a country, and what a company depends on, on invented answers (e2e/fixtures/instrument-companies.mjs). */

const COUNTRY = (slug: string) => `/countries/${slug}/companies`, COMPANY = (ticker: string) => `/stocks/${ticker}/business`
const block = (page: Page, id: 'outside' | 'depends-on') => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const moved = (page: Page) => page.evaluate(() => (window as unknown as { moved: number }).moved)
async function open(page: Page, path: string) {
  await page.goto(path)
  await streamed(page)
}
async function watched(page: Page) {
  await page.addInitScript(() => {
    const kept = window as unknown as { moved: number }
    kept.moved = 0
    new PerformanceObserver((entries) => { for (const entry of entries.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
  })
}

for (const width of [1440, 768, 360, 320]) for (const colorScheme of width === 1440 || width === 360 ? ['light', 'dark'] as const : ['light'] as const) {
  test(`both blocks fit their page, and nothing in them is cut, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const [path, id] of [[COUNTRY('qa-north'), 'outside'], [COUNTRY('qa-south'), 'outside'], [COMPANY('QAQ'), 'depends-on'], [COMPANY('QAL'), 'depends-on'], [COMPANY('QAF'), 'depends-on']] as const) {
      await open(page, path)
      await expect(block(page, id)).toBeVisible()
      expect(await block(page, id).evaluate((chapter) => { const frame = chapter.getBoundingClientRect(); return [...chapter.querySelectorAll('a, td, th, small, dd, p, i')].filter((node) => { const box = node.getBoundingClientRect(); return box.width > 1 && (box.left < frame.left - 1 || box.right > frame.right + 1) }).map((node) => node.textContent) }), path).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
    expect(seen).toEqual([])
  })
}

for (const width of [1440, 360]) test(`a note is read with its row, and a row opens its document, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await open(page, COUNTRY('qa-north'))
  const row = block(page, 'outside').getByRole('row', { name: /Qa Casino Resorts Corp\./ })
  await expect(row.getByRole('rowheader').getByText('Includes Qa Harbour, a special region')).toBeVisible()
  await expect(row.getByText('$7.12B')).toBeVisible()
  const link = row.getByRole('link', { name: /Dec 2025.*10-K of Qa Casino Resorts Corp\. \(opens in a new tab\)/ })
  await expect(link).toHaveAttribute('href', /^https:\/\/www\.sec\.gov\//)
  await expect(link).toHaveAttribute('target', '_blank')
  await open(page, COMPANY('QAQ'))
  await expect(block(page, 'depends-on').getByRole('link', { name: /Qa North.*Includes Qa Harbour and Qa Strait.*15\.5%/ })).toHaveAttribute('href', '/countries/qa-north')
})

test('a sector is chosen by the keyboard, for the picture and the list together', async ({ page }) => {
  await open(page, COUNTRY('qa-north'))
  const chapter = block(page, 'outside'), bars = chapter.getByRole('list', { name: 'Share of sales made in Qa North' }).getByRole('listitem'), sector = chapter.getByRole('combobox', { name: /^Sector/ })
  await expect(bars).toHaveCount(7)
  const full = await bars.first().locator('i').evaluate((bar) => bar.getBoundingClientRect().width)
  await sector.focus()
  await expect(sector).toBeFocused()
  await sector.selectOption('Basic Materials')
  await expect(bars.first()).toContainText('Qa Iron Ore plc')
  // The scale stays that of all of them.
  expect(await bars.first().locator('i').evaluate((bar) => bar.getBoundingClientRect().width) / full).toBeCloseTo(0.302 / 0.623, 1)
  await expect(chapter.getByRole('table', { name: 'Foreign companies' }).getByRole('row').nth(1)).toContainText('Qa Iron Ore plc')
  await sector.selectOption('All')
  await chapter.getByRole('button', { name: 'Show all 184' }).focus()
  await page.keyboard.press('Enter')
  await expect(chapter.getByRole('row', { name: /Qa Seeds/ }).getByRole('button', { name: /Qa Seeds.*No share.*no total in the same currency/ })).toBeVisible()
  // Turned round, those without a share are still last.
  await chapter.getByRole('columnheader', { name: 'Share of sales' }).getByRole('button').click()
  await expect(chapter.getByRole('row').last()).toContainText('Qa Seeds')
})

for (const width of [1440, 768, 360]) test(`answers that come five seconds late move nothing, ${width} wide`, async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width, height: 900 })
  for (const [path, id, came] of [[COUNTRY('vietnam'), 'outside', 'Show all 60'], [COMPANY('QAGX'), 'depends-on', 'Newer report']] as const) {
    await watched(page)
    await page.goto(path, { waitUntil: 'commit' })
    const waits = block(page, id).locator('[aria-busy="true"]')
    await expect(waits).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const foot = () => page.evaluate((chapter) => { const box = document.querySelector(`[data-research-chapter="${chapter}"]`)!.getBoundingClientRect(); return Math.round(box.bottom + window.scrollY) }, id)
    // Read on under it, where a move would be seen. The page's own header folds on the way there.
    await page.evaluate((y) => window.scrollTo(0, y - 450), await foot())
    let last = -1
    await expect.poll(async () => { const was = last; last = await foot(); return last === was }, { intervals: [300] }).toBe(true)
    const before = await foot()
    await page.evaluate(() => { (window as unknown as { moved: number }).moved = 0 })
    await expect(waits).toBeVisible()
    await expect(block(page, id).getByText(came)).toBeAttached({ timeout: 15_000 })
    await streamed(page)
    expect(Math.abs(await foot() - before), `${path} grew`).toBeLessThanOrEqual(1)
    expect(await moved(page), `${path} moved`).toBeLessThan(0.01)
  }
})

test('without an answer, or with too few companies, each page is as it was', async ({ page }) => {
  for (const slug of ['iceland', 'hungary', 'qa-isle', 'qa-place-1']) {
    await open(page, COUNTRY(slug))
    await expect(block(page, 'outside').getByText('Companies based elsewhere that sell the most in this country.'), slug).toBeVisible()
  }
  await open(page, COMPANY('QAM'))
  await expect(block(page, 'depends-on').getByText(/^Its main suppliers, its exposure to energy and other inputs/)).toBeVisible()
  await expect(block(page, 'depends-on').getByText('Annual report')).toHaveCount(0)
})

test('a failure and a limit are said in the place of the block', async ({ page }) => {
  for (const [path, id] of [[COUNTRY('egypt'), 'outside'], [COMPANY('QAFAIL'), 'depends-on']] as const) {
    await open(page, path)
    await expect(block(page, id).getByText(/didn’t load/)).toBeVisible()
    await expect(block(page, id).getByRole('button')).toBeVisible()
  }
  for (const [path, id] of [[COUNTRY('romania'), 'outside'], [COMPANY('QANEW'), 'depends-on']] as const) {
    await open(page, path)
    await expect(block(page, id).getByText(/4 minutes/)).toBeVisible()
  }
})
