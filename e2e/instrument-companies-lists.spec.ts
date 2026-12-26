import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/** The companies that sell a commodity, and what companies owe in a currency, on invented answers (e2e/fixtures/instrument-companies.mjs). */

const SELLERS = (slug: string) => `/commodities/${slug}/companies`, RATES = (slug: string) => `/currencies/${slug}/rates`
const sellers = (page: Page) => page.getByRole('table', { name: / sellers$/ }).filter({ visible: true })
const debt = (page: Page) => page.locator('[data-research-chapter="debt"]').filter({ visible: true })
const buyers = (page: Page) => page.locator('[data-research-chapter="buyers"]').filter({ visible: true })
const buyersTop = (page: Page) => buyers(page).evaluate((node) => Math.round(node.getBoundingClientRect().top + window.scrollY))
/** From the first place of the tab to the end of the page. */
const tall = (page: Page) => page.getByRole('heading', { name: 'Policy rates' }).evaluate((node) => Math.round(document.querySelector('main')!.getBoundingClientRect().bottom - node.getBoundingClientRect().top))
async function open(page: Page, path: string) {
  await page.goto(path)
  await streamed(page)
}
/** Until nothing moves by itself. */
async function still(page: Page, measure: () => Promise<number>) {
  await page.evaluate(() => document.fonts.ready)
  let last = -1
  await expect.poll(async () => { const was = last; last = await measure(); return last === was }, { intervals: [300] }).toBe(true)
  return last
}

for (const width of [1440, 768, 360, 320]) for (const colorScheme of width === 1440 || width === 360 ? ['light', 'dark'] as const : ['light'] as const) {
  test(`both lists fit their page, and nothing in them is cut, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(90_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const [path, name] of [[SELLERS('qa-oil'), 'Qa oil sellers'], [SELLERS('qa-gold'), 'Qa gold sellers'], [RATES('qa-mark'), 'Company debt in euros']] as const) {
      await open(page, path)
      const table = page.getByRole('table', { name })
      await expect(table).toBeVisible()
      expect(await table.evaluate((node) => { const frame = node.closest('[data-instrument-panel]')!, edge = frame.getBoundingClientRect(); return [...frame.querySelectorAll('a, td, th, small, p, i')].filter((one) => { const box = one.getBoundingClientRect(); return box.width > 1 && (box.left < edge.left - 1 || box.right > edge.right + 1) }).map((one) => one.textContent) }), path).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
    expect(seen).toEqual([])
  })
}

// Not every browser holds the page still, so none does it here.
for (const [width, size] of [[1440, '100%'], [768, '100%'], [360, '100%'], [1440, '200%'], [360, '200%']] as const) test(`whatever comes late, nothing under the sellers moves, ${width} wide, letters at ${size}`, async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width, height: 900 })
  for (const [slug, says] of [['qa-gas', 'Show all 60'], ['qa-cacao', 'Qa Deep Reef Mining'], ['qa-coal', 'Companies that sell the commodity'], ['qa-partial', 'didn’t load']] as const) {
    await page.goto(SELLERS(slug), { waitUntil: 'commit' })
    await expect(buyers(page)).toBeVisible()
    await page.evaluate((letters) => { document.documentElement.style.fontSize = letters; document.documentElement.style.overflowAnchor = 'none' }, size)
    await expect(page.getByText(says).filter({ visible: true })).toHaveCount(0)
    const before = await still(page, () => buyersTop(page))
    await expect(page.getByText(says).filter({ visible: true })).toHaveCount(0)
    await expect(page.getByText(says).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 })
    await streamed(page)
    expect(Math.abs(await still(page, () => buyersTop(page)) - before), slug).toBeLessThanOrEqual(1)
  }
})

test('all the rows open by the keyboard, out of the room they waited in, and close again', async ({ page }) => {
  await open(page, SELLERS('qa-gas'))
  const before = await still(page, () => buyersTop(page)), list = sellers(page).locator('xpath=ancestor::*[contains(@class, "list")][1]')
  await page.getByRole('button', { name: 'Show all 60' }).focus()
  await page.keyboard.press('Enter')
  await expect(sellers(page).getByRole('row')).toHaveCount(61)
  expect(await buyersTop(page)).toBeGreaterThan(before + 500)
  expect(await list.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: /^Show fewer|^Show less/ }).press('Enter')
  expect(await still(page, () => buyersTop(page))).toBe(before)
})

test('a note and the document are read with their row, and a sector is chosen by the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 })
  await open(page, SELLERS('qa-oil'))
  const row = sellers(page).getByRole('row', { name: /Qa Shale Partners/ })
  await expect(row.getByRole('rowheader').getByText('Includes natural gas liquids')).toBeVisible()
  await expect(row.getByRole('link', { name: /10-K of Qa Shale Partners \(opens in a new tab\)/ })).toHaveAttribute('href', /^https:\/\/www\.sec\.gov\//)
  const sector = page.getByRole('combobox', { name: /^Sector/ })
  await sector.focus()
  await sector.selectOption('Energy')
  // The heads of the columns are read in each row of a phone.
  await expect(sellers(page).getByRole('row').first()).toContainText('Qa Shale Partners')
  await open(page, RATES('qa-mark'))
  await expect(debt(page).getByRole('row', { name: /Qa Drinks Company/ })).toContainText('Carried at $15.47B')
  await expect(debt(page).getByText(/112 companies report in euros/)).toBeVisible()
})

test('a currency that too few owe in is today’s page, from the first moment', async ({ page }) => {
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, RATES('qa-plain'))
    const today = await still(page, () => tall(page))
    for (const slug of ['qa-sen', 'qa-late', 'qa-down', 'qa-limit']) {
      await open(page, RATES(slug))
      expect(await still(page, () => tall(page)), slug).toBe(today)
      await expect(debt(page)).toHaveCount(0)
    }
    await page.goto(RATES('qa-peg'), { waitUntil: 'commit' })
    await expect(page.getByRole('heading', { name: 'Policy rate after inflation' })).toBeVisible()
    const waits = await still(page, () => tall(page))
    expect(await page.evaluate(() => document.readyState), 'still on its way').toBe('loading')
    expect(waits, 'on its way').toBe(today)
    // As the page is sent, before it is alive: only what holds the place of a late part.
    expect(await page.locator('[class*="foot"]').filter({ hasNot: page.locator('*') }).first().evaluate((foot) => { foot.append(document.createElement('template')); const drawn = getComputedStyle(foot).display; foot.replaceChildren(); return drawn })).toBe('none')
    await streamed(page)
    expect(await still(page, () => tall(page)), 'come').toBe(today)
  }
})

test('late debt comes under all of the tab', async ({ page }) => {
  await page.goto(RATES('qa-dollar'), { waitUntil: 'commit' })
  const last = page.getByRole('heading', { name: 'Policy rate after inflation' }), top = () => last.evaluate((node) => Math.round(node.getBoundingClientRect().top + window.scrollY))
  await expect(last).toBeVisible()
  const before = await still(page, top)
  await expect(debt(page)).toHaveCount(0)
  await expect(debt(page)).toBeVisible({ timeout: 15_000 })
  expect(await still(page, top)).toBe(before)
  expect(await debt(page).evaluate((node) => Math.round(node.getBoundingClientRect().top + window.scrollY))).toBeGreaterThan(before)
})

test('too few sellers leave the place that waits, and a failure and a limit are said in it', async ({ page }) => {
  for (const slug of ['qa-corn', 'qa-ore']) {
    await open(page, SELLERS(slug))
    await expect(page.getByText('Companies that sell the commodity, by the share of their sales that comes from it.').filter({ visible: true }), slug).toBeVisible()
    await expect(sellers(page)).toHaveCount(0)
  }
  await open(page, SELLERS('qa-down'))
  await expect(page.getByText(/sellers didn’t load/).filter({ visible: true })).toBeVisible()
  await open(page, SELLERS('qa-limit'))
  await expect(page.getByText(/4 minutes/).filter({ visible: true })).toBeVisible()
})
