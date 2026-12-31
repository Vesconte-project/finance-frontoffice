import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { topsOf } from './fixtures/late-room'

/** The regions of a country: one choice held by a map, a list and a line (e2e/fixtures/instrument-regions.mjs). */

const regions = (page: Page) => page.locator('[data-research-chapter="regions"]').filter({ visible: true })
const open = async (page: Page, slug = 'qa-homes') => { await page.goto(`/countries/${slug}/property`); await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0) }
const map = (page: Page) => regions(page).getByRole('listbox', { name: /map$/ })
const row = (page: Page, name: string) => regions(page).getByRole('list', { name: /by region$/ }).getByRole('button', { name: new RegExp(`^${name}`) })
/** One region is marked in the map and in the list, and has the line. */
async function chosen(page: Page, name: string) {
  await expect(map(page).locator('[aria-selected="true"]')).toHaveAccessibleName(new RegExp(`^${name},`))
  await expect(row(page, name)).toHaveAttribute('aria-pressed', 'true')
  await expect(regions(page).locator('button[aria-pressed="true"]')).toHaveCount(1)
  await expect(regions(page).getByRole('heading', { name, exact: true })).toBeVisible()
  await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0)
}

test('a region chosen in the list, in the map or with the keyboard is marked in both and has the line', async ({ page }) => {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await open(page)
  await chosen(page, 'Qa Region 1D2')
  await row(page, 'Qa Region 11E').click()
  await chosen(page, 'Qa Region 11E')
  await map(page).locator('[data-place="PT1C4"]').click()
  await chosen(page, 'Qa Region 1C4')
  await expect(regions(page).getByRole('status')).toHaveText(/^Qa Region 1C4: [+−]\d/)
  // The map is one stop: the arrows read, and Enter chooses.
  await map(page).focus()
  await page.keyboard.press('ArrowDown')
  await expect(map(page).locator('[data-place="PT1C4"]')).toHaveAttribute('aria-selected', 'true')
  const read = await map(page).evaluate((element) => document.getElementById(element.getAttribute('aria-activedescendant')!)!.getAttribute('aria-label')!)
  expect(read).not.toMatch(/^Qa Region 1C4/)
  await page.keyboard.press('Enter')
  await chosen(page, read.split(',')[0])
  // An island is small, and its frame is its own.
  await map(page).locator('rect[data-only="PT200"]').click({ position: { x: 4, y: 4 } })
  await chosen(page, 'Qa Region 200')
  expect(seen).toEqual([])
})

const OUTLINES = JSON.parse(readFileSync('lib/instruments/outlines/pt.json', 'utf8')).nuts3 as Record<string, string>
/** What is painted: the fill of a region on the map, of its bar and of a square of the legend. */
const paintOf = (page: Page, id: string) => map(page).locator(`[data-place="${id}"]`).evaluate((path) => {
  const { fill } = getComputedStyle(path), [, pattern] = /url\("?#([^")]+)"?\)/.exec(fill) ?? []
  return pattern ? { fill: getComputedStyle(document.getElementById(pattern)!.firstElementChild!).fill, stripes: document.getElementById(pattern)!.childElementCount } : { fill, stripes: 0 }
})
const SHADES = [['n2', '−8.0 to −6.3'], ['n0', '−6.0 to −0.9'], ['s0', '+0.4 to +6.0'], ['s2', '+8.1 to +14.7'], ['s6', '+15.8 to +19.9']]

test('each region has its own outline and the shade of its figure, and the list and the legend say the same', async ({ page }) => {
  await open(page)
  await expect(map(page).locator('path[data-place]')).toHaveCount(26)
  await regions(page).getByRole('button', { name: 'Show all 26' }).click()
  const paths = await map(page).locator('path[data-place]').evaluateAll((all) => Object.fromEntries(all.map((path) => [path.getAttribute('data-place'), path.getAttribute('d')])))
  expect(paths).toEqual(OUTLINES)
  const legend = regions(page).getByRole('list', { name: 'Shades' }).getByRole('listitem')
  await expect(legend).toHaveText([...SHADES.map(([, says]) => says), 'No figure for 2024'])
  expect(await legend.locator('i').evaluateAll((all) => all.map((one) => one.getAttribute('data-shade')))).toEqual([...SHADES.map(([shade]) => shade), 'unknown'])
  const known = [['PT1D2', '+19.9', 's6'], ['PT196', '+14.7', 's2'], ['PT194', '+0.4', 's0'], ['PT1C1', '−0.9', 'n0'], ['PT191', '−8.0', 'n2']] as const, fills = new Set<string>()
  for (const [id, says, shade] of known) {
    const name = `Qa Region ${id.slice(2)}`, region = map(page).locator(`[data-place="${id}"]`), bar = row(page, `${name} `).locator('[data-side]')
    await expect(region).toHaveAccessibleName(`${name}, ${says}`)
    await expect(region).toHaveAttribute('data-shade', shade)
    await expect(row(page, `${name} `)).toContainText(says)
    await expect(bar).toHaveAttribute('data-shade', shade)
    await expect(bar).toHaveAttribute('data-side', shade.startsWith('n') ? 'below' : 'above')
    const paint = await paintOf(page, id), square = await legend.locator(`i[data-shade="${shade}"]`).evaluate((one) => getComputedStyle(one).background)
    expect(paint.stripes > 1, `${id} has stripes under zero alone`).toBe(shade.startsWith('n'))
    expect(square.includes(paint.fill), `the legend has the colour of ${id}: ${paint.fill} in ${square}`).toBe(true)
    for (const one of [square, await bar.evaluate((own) => getComputedStyle(own).background)]) expect(one.includes('repeating-linear-gradient'), id).toBe(shade.startsWith('n'))
    fills.add(paint.fill)
  }
  expect(fills.size).toBe(known.length)
  await expect(regions(page).locator('[data-chart-headline]')).toContainText('+19.9')
  await expect(regions(page).locator('[data-chart-headline]')).toContainText('per 1,000 residents, 2024')
  await expect(regions(page).getByRole('list', { name: 'Missing dates' })).toHaveText('Qa Region 1D2, 2020, 2022: the regions do not add up to the country')
})

test('Enter after a press chooses nothing else', async ({ page }) => {
  await open(page)
  await map(page).focus()
  await page.keyboard.press('ArrowDown')
  await map(page).locator('[data-place="PT1C4"]').click()
  await chosen(page, 'Qa Region 1C4')
  await page.keyboard.press('Enter')
  await chosen(page, 'Qa Region 1C4')
})

test('a measure that no source has says so, and is not asked for again', async ({ page }) => {
  await open(page)
  await page.route('**/places?figure=home_income*', (route) => route.fulfill({ json: { none: true } }))
  await regions(page).getByRole('combobox', { name: 'Measure' }).selectOption('Income')
  await expect(regions(page)).toContainText('None of the sources used here has this for the country')
  await expect(regions(page).getByRole('button', { name: /again|retry/i })).toHaveCount(0)
  await regions(page).getByRole('combobox', { name: 'Measure' }).selectOption('Net arrivals')
  await chosen(page, 'Qa Region 1D2')
})

test('a measure of larger regions finds the chosen one again, and going back finds it as it was', async ({ page }) => {
  await open(page)
  await map(page).locator('[data-place="PT1C4"]').click()
  await chosen(page, 'Qa Region 1C4')
  const measure = regions(page).getByRole('combobox', { name: 'Measure' })
  await measure.selectOption('Income')
  await chosen(page, 'Qa Region 1C')
  await expect(regions(page)).toContainText('After taxes, per person a year, 2024 · Larger regions')
  await expect(row(page, 'Qa Region 1C')).toContainText('€')
  await measure.selectOption('Unemployment')
  await expect(regions(page)).toContainText('No single year has figures for most of these regions.')
  await expect(map(page).locator('[data-shade]')).toHaveCount(0)
  await measure.selectOption('Short lets')
  await chosen(page, 'Qa Region 1C4')
})

test('a region without a figure of the year has no shade, is named with its last year and still has its line', async ({ page }) => {
  await open(page)
  await expect(map(page).locator('[data-place="PT150"]')).not.toHaveAttribute('data-shade')
  await expect(map(page).locator('[data-place="PT150"]')).toHaveAccessibleName('Qa Region 150, Last in 2019')
  await map(page).locator('[data-place="PT150"]').click()
  await chosen(page, 'Qa Region 150')
  await expect(regions(page).locator('[data-chart-headline]')).toContainText('2019')
  await map(page).locator('[data-place="PT300"]').click({ force: true })
  await chosen(page, 'Qa Region 300')
  await expect(regions(page).locator('[data-chart-headline]')).toHaveCount(0)
})

test('of 400 regions ten are listed, and a line that did not load says so and is asked for again', async ({ page }) => {
  await open(page, 'qa-homes-few')
  const list = regions(page).getByRole('list', { name: /by region$/ })
  await expect(list.getByRole('button')).toHaveCount(10)
  await regions(page).getByRole('button', { name: 'Show all 400' }).click()
  await expect(list.getByRole('button')).toHaveCount(400)
  let asked = 0
  page.on('request', (request) => { if (request.url().includes('/place-line')) asked += 1 })
  await map(page).focus()
  await list.getByRole('button', { name: /^Qa Region 112 / }).click()
  await expect(regions(page)).toContainText('Qa Region 112 didn’t load')
  await regions(page).getByRole('button', { name: /again|retry/i }).click()
  await expect.poll(() => asked).toBe(2)
  await list.getByRole('button', { name: /^Qa Region 113 / }).click()
  await chosen(page, 'Qa Region 113')
})

test('without outlines the list has the width, and one region has its line alone', async ({ page }) => {
  await open(page, 'qa-homes-plain')
  await expect(map(page)).toHaveCount(0)
  await regions(page).getByRole('list', { name: /by region$/ }).getByRole('button').nth(3).click()
  await expect(regions(page).locator('[aria-busy="true"]')).toHaveCount(0)
  await expect(regions(page).locator('[data-chart-headline]')).toBeVisible()
  await open(page, 'qa-homes-none')
  await expect(regions(page).getByRole('combobox')).toHaveCount(0)
  await expect(regions(page).getByRole('heading', { name: 'Qa Region 000' })).toBeVisible()
})

test('a choice moves nothing over or under it, and no width is too narrow', async ({ page }) => {
  test.setTimeout(90_000)
  for (const slug of ['qa-homes', 'qa-homes-few', 'qa-homes-plain']) {
    await open(page, slug)
    for (const width of [2200, 1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${slug}, ${width}`).toBeLessThanOrEqual(0)
      const high = async () => { const [own, under] = await topsOf(page, ['regions', 'incomes'], false); return under - own }
      const buttons = regions(page).getByRole('list', { name: /by region$/ }).getByRole('button'), before = await high()
      await buttons.nth(2).click()
      expect(Math.abs((await high()) - before), `${slug}, ${width}`).toBeLessThanOrEqual(8)
      await buttons.nth(0).click()
    }
  }
})

test('what is asked for vacant homes says so over the list, over the line and under both, one of the two at a time', async ({ page }) => {
  await open(page, 'qa-homes-asked')
  const all = regions(page), measure = all.getByRole('combobox', { name: 'Measure' })
  await expect(map(page)).toHaveCount(0)
  await expect(measure.locator('option')).toHaveText(['Asking price, vacant homes', 'Asking rent, vacant homes'])
  await expect(all).toContainText('Median price asked for vacant homes for sale, Q3 2026')
  await expect(all).toContainText('What owners ask, not what buyers pay.')
  await expect(all.getByRole('list', { name: /by region$/ })).toContainText('Last in Q2 2026')
  await measure.selectOption('asking_rent')
  await expect(all).toContainText('Median rent asked for vacant homes to let, per month, Q3 2026')
  await expect(all.locator('[aria-busy="true"]')).toHaveCount(0)
  await expect(all).toContainText('What owners ask, not what tenants pay.')
  await expect(all).not.toContainText('Asking price, vacant homes, ')
  await expect(all.locator('[data-chart-headline]')).toContainText('$1,919')
  await expect(all).toContainText('Counted differently: Q4 2025.')
  await expect(all).not.toContainText(/share of the price|Year of rent/)
})

for (const width of [1440, 768, 390, 320]) test(`late regions of what is asked keep their place, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries/united-states/property', { waitUntil: 'commit' })
  const ids = ['regions', 'incomes'], before = await topsOf(page, ids, true, 'prices'), after = await topsOf(page, ids, false)
  await expect(regions(page)).toContainText('Median price asked for vacant homes for sale')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  expect(Math.abs((after[1] - after[0]) - (before[1] - before[0])), `${before} ${after}`).toBeLessThanOrEqual(8)
})
