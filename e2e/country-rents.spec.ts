import { expect, test, type Page } from '@playwright/test'

/** A year of rent by place, of an invented country with the codes of real local authorities: every name, rent and price is made up (e2e/fixtures/instrument-regions.mjs). */

const regions = (page: Page) => page.locator('[data-research-chapter="regions"]').filter({ visible: true })
const open = async (page: Page, slug = 'qa-homes-rents') => { await page.goto(`/countries/${slug}/property`); await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0) }
const map = (page: Page) => regions(page).getByRole('listbox', { name: 'Year of rent, flats by local authority, map' })
const list = (page: Page) => regions(page).getByRole('list', { name: /by local authority$/ })
const told = (page: Page, label: string) => regions(page).locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd')

test('a place found by name is marked on the map, with its rent, its price, its month and its line', async ({ page }) => {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await open(page)
  await expect(map(page).locator('path[data-place]')).toHaveCount(316)
  await expect(list(page).getByRole('button')).toHaveCount(10)
  const first = await list(page).getByRole('button').first().locator('[data-side]').evaluate((bar) => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width)
  expect(first).toBeCloseTo(1, 1)
  const find = regions(page).getByRole('searchbox', { name: 'Find a local authority' })
  await find.fill('town 003')
  await expect(regions(page)).toContainText('1 found')
  await expect(list(page).getByRole('button')).toHaveText(/Qa Town 003.*May 2026, late/)
  expect(await list(page).getByRole('button').locator('[data-side]').evaluate((bar) => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width), 'the scale is that of all of them').toBeLessThan(0.95)
  await find.press('Tab')
  await page.keyboard.press('Enter')
  await expect(map(page).locator('[aria-selected="true"]')).toHaveAccessibleName(/^Qa Town 003, [\d.]+%$/)
  await expect(told(page, 'Average rent')).toHaveText(/^£[\d,]+ a month$/)
  await expect(told(page, 'Average price')).toHaveText(/^£[\d,]+$/)
  await expect(told(page, 'Month')).toHaveText('May 2026, late')
  await expect(regions(page).getByRole('heading', { name: 'Qa Town 003' })).toBeVisible()
  await expect(regions(page).locator('[data-chart-headline]')).toContainText('May 2026')
  await find.fill('nowhere')
  await expect(regions(page)).toContainText('No local authority matches.')
  await expect(told(page, 'Month')).toHaveText('May 2026, late')
  await find.fill('')
  await expect(list(page).getByRole('button')).toHaveCount(11)
  expect(seen).toEqual([])
})

test('the map is read with the keyboard, small places are drawn again in a frame, and one without figures says so', async ({ page }) => {
  await open(page)
  await map(page).focus()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  const read = await map(page).evaluate((element) => document.getElementById(element.getAttribute('aria-activedescendant')!)!.getAttribute('aria-label')!)
  await page.keyboard.press('Enter')
  await expect(regions(page).getByRole('heading', { name: read.split(',')[0] })).toBeVisible()
  await expect(map(page).getByText('London')).toBeVisible()
  await find(page, 'town 005')
  await expect(map(page).locator('[aria-selected="true"]')).toHaveAccessibleName('Qa Town 005, No figures')
  await expect(regions(page).locator('dl')).toHaveCount(0)
  await regions(page).getByRole('combobox', { name: 'Measure' }).selectOption('Year of rent, terraced houses')
  await expect(regions(page)).toContainText('the price of terraced houses, before costs')
  await expect(regions(page).getByRole('heading', { name: 'Qa Town 005' })).toBeVisible()
})

test('a name that was written does not cut a measure that has no box', async ({ page }) => {
  await open(page, 'germany')
  const rows = regions(page).getByRole('list', { name: /by region$/ }).getByRole('button'), measure = regions(page).getByRole('combobox', { name: 'Measure' })
  await regions(page).getByRole('searchbox').fill('region 112')
  await expect(rows).toHaveCount(1)
  await measure.selectOption('Income')
  await expect(regions(page).getByRole('searchbox')).toHaveCount(0, { timeout: 15_000 })
  // The first ten, and the chosen one.
  await expect(rows).toHaveCount(11)
  await measure.selectOption('Net arrivals')
  await expect(regions(page).getByRole('searchbox')).toHaveValue('region 112')
  await expect(rows).toHaveCount(1)
})

async function find(page: Page, term: string) {
  await regions(page).getByRole('searchbox').fill(term)
  await list(page).getByRole('button').first().click()
  await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0)
}

test('nothing under it moves with a choice or a late answer, and no width is too narrow', async ({ page }) => {
  test.setTimeout(120_000)
  const under = page.locator('[data-research-chapter="incomes"]').filter({ visible: true })
  // Both places are read in one look: React can replace a chapter between two. The styles are here before the fonts.
  const look = () => page.evaluate(() => {
    const [from, to] = ['regions', 'incomes'].map((id) => [...document.querySelectorAll(`[data-research-chapter="${id}"]`)].map((one) => one.getBoundingClientRect()).find(({ height }) => height > 0))
    return document.fonts.status === 'loaded' && from && to ? to.top - from.top : null
  })
  const high = async () => { let found: number | null = null; await expect.poll(async () => (found = await look())).not.toBeNull(); return found! }
  await open(page)
  for (const width of [1440, 1024, 768, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.waitForTimeout(120)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), String(width)).toBeLessThanOrEqual(0)
    const before = await high()
    await list(page).getByRole('button').nth(2).click()
    await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0)
    expect(Math.abs((await high()) - before), `a choice at ${width}`).toBeLessThanOrEqual(8)
    await list(page).getByRole('button').nth(0).click()
    await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0)
  }
  for (const slug of ['united-kingdom', 'germany']) for (const width of [1440, 1024, 768, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`/countries/${slug}/property`, { waitUntil: 'commit' })
    await expect(under).toBeVisible()
    await expect(regions(page).getByRole('searchbox')).toHaveCount(0)
    const waits = await high()
    await expect(regions(page).getByRole('searchbox')).toBeVisible({ timeout: 15_000 })
    expect(Math.abs((await high()) - waits), `a late answer of ${slug} at ${width}`).toBeLessThanOrEqual(8)
  }
})
