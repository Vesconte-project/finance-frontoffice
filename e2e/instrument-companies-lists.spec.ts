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

const band = (page: Page) => page.locator('[data-instrument-band] [data-instrument-value]').filter({ visible: true })
const loading = (page: Page) => page.getByRole('status', { name: 'Loading Companies' }).filter({ visible: true })
const place = 'Companies that sell the commodity, by the share of their sales that comes from it.'
/** From the first line of the tab to its last block. */
const body = (page: Page) => page.locator('[data-research-chapter]').filter({ visible: true }).last().evaluate((last) => Math.round(last.getBoundingClientRect().bottom - last.closest('[data-arrival-part="content"]')!.getBoundingClientRect().top))

// The list decides what the tab is, so nothing of it is drawn before: what is being read cannot move, in any browser.
for (const [width, size] of [[1440, '100%'], [768, '100%'], [360, '100%'], [360, '200%']] as const) test(`a tab whose sellers come late is drawn once, as it is when they are quick, ${width} wide, letters at ${size}`, async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width, height: 900 })
  const large = () => page.evaluate((letters) => { document.documentElement.style.fontSize = letters; document.documentElement.style.overflowAnchor = 'none' }, size)
  await open(page, SELLERS('qa-corn'))
  await large()
  const today = await still(page, () => body(page))
  await open(page, SELLERS('qa-oil'))
  await large()
  const list = await still(page, () => body(page))
  for (const [slug, says, tall] of [['qa-coal', place, today], ['qa-cacao', place, today], ['qa-gas', 'Show all 60', list], ['qa-partial', 'didn’t load', null]] as const) {
    await page.goto(SELLERS(slug), { waitUntil: 'commit' })
    await expect(loading(page)).toBeVisible()
    await large()
    // The band has its figure and its tabs, and nothing of the body is there to read.
    await expect(band(page)).toContainText(/\d/)
    await expect(page.getByRole('link', { name: 'Economy' }).filter({ visible: true })).toBeVisible()
    await expect(page.locator('[data-research-chapter]').filter({ visible: true })).toHaveCount(0)
    await expect(page.locator('footer').filter({ visible: true }).first()).not.toBeInViewport()
    await expect(loading(page)).toBeVisible()
    await expect(page.getByText(says).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 })
    await expect(loading(page)).toHaveCount(0)
    await expect(buyers(page)).toBeVisible()
    await streamed(page)
    // Titles of other names break over other lines in large letters.
    if (tall !== null && size === '100%') expect(Math.abs(await still(page, () => body(page)) - tall), slug).toBeLessThanOrEqual(1)
  }
})

test('a tab is opened by its link and by the keyboard, and only its own list is waited for', async ({ page }) => {
  await open(page, SELLERS('qa-oil').replace('/companies', '/economy'))
  const link = page.getByRole('link', { name: 'Companies', exact: true }).filter({ visible: true })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(sellers(page)).toBeVisible()
  await expect(page).toHaveURL(/\/commodities\/qa-oil\/companies$/)
  await expect(link).toBeFocused()
  await page.goto('/commodities/qa-gas/economy')
  await expect(page.getByRole('heading', { name: 'Currencies and the price' })).toBeVisible({ timeout: 4_000 })
})

test('all the rows open by the keyboard, and close again', async ({ page }) => {
  await open(page, SELLERS('qa-oil'))
  const before = await still(page, () => buyersTop(page))
  await page.getByRole('button', { name: 'Show all 60' }).focus()
  await page.keyboard.press('Enter')
  await expect(sellers(page).getByRole('row')).toHaveCount(61)
  expect(await buyersTop(page)).toBeGreaterThan(before + 500)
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

for (const width of [1440, 360]) test(`a currency that too few owe in is today’s page, from the first moment, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  // None of these has a bank or bonds, so their tabs differ in nothing but the answer about debt. The first has no such answer.
  await open(page, RATES('qa-slow'))
  const today = await still(page, () => tall(page))
  for (const slug of ['qa-sen', 'qa-broken', 'qa-down', 'qa-limit']) {
    await open(page, RATES(slug))
    expect(await still(page, () => tall(page)), slug).toBe(today)
    await expect(debt(page)).toHaveCount(0)
  }
  await page.goto(RATES('qa-refused'), { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { name: 'Policy rate after inflation' })).toBeVisible()
  const waits = await still(page, () => tall(page))
  expect(await page.evaluate(() => document.readyState), 'still on its way').toBe('loading')
  expect(waits, 'on its way').toBe(today)
  // As the page is sent, before it is alive: only what holds the place of a late part.
  expect(await page.locator('[class*="foot"]').filter({ hasNot: page.locator('*') }).first().evaluate((foot) => { foot.append(document.createElement('template')); const drawn = getComputedStyle(foot).display; foot.replaceChildren(); return drawn })).toBe('none')
  await streamed(page)
  expect(await still(page, () => tall(page)), 'come').toBe(today)
  await expect(debt(page)).toHaveCount(0)
  // The same under figures: the page is as tall while the answer is on its way as when it has come.
  await page.goto(RATES('qa-partial'), { waitUntil: 'commit' })
  await expect(page.getByRole('slider', { name: 'Policy rates', exact: true })).toBeVisible()
  const drawn = await still(page, () => tall(page))
  expect(await page.evaluate(() => document.readyState), 'still on its way under figures').toBe('loading')
  await streamed(page)
  expect(await still(page, () => tall(page)), 'come under figures').toBe(drawn)
  await expect(debt(page)).toHaveCount(0)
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
    await expect(page.getByText(place).filter({ visible: true }), slug).toBeVisible()
    await expect(sellers(page)).toHaveCount(0)
  }
  await open(page, SELLERS('qa-down'))
  await expect(page.getByText(/sellers didn’t load/).filter({ visible: true })).toBeVisible()
  await open(page, SELLERS('qa-limit'))
  await expect(page.getByText(/4 minutes/).filter({ visible: true })).toBeVisible()
})
