import { expect, test, type Page } from '@playwright/test'
import { BEING_BUILT, blocksOf, builtTabs } from '../lib/instruments/being-built'
import { examplePath, OPEN_PAGES } from '../lib/instruments/examples/open'
import { instrumentHref } from '../lib/instruments/href'
import { FALLS_TITLE } from '../lib/instruments/times'
import { WITHOUT_FIGURES } from '../lib/instruments/without-figures'
import { instrumentListedRows } from './fixtures/instrument-listed.mjs'

/** The pages of funds, countries, currencies and the rest, as a reader meets them: found in the search, open to everyone. */

/** What a page says went wrong. A resource the page asked for and did not get counts. */
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}

/** The invented backend answers for these with figures, and `rates-page.spec.ts` and `country-property.spec.ts` open them. Here one of their kind that it has none of stands for each. */
const WITH_FIGURES_HERE = ['yields:united-states', 'country:portugal']
const PAGES = WITHOUT_FIGURES.map((one) => WITH_FIGURES_HERE.includes(one.id) ? instrumentListedRows().find(({ kind }) => kind === one.kind)! : one)
/** Every address of a page that is being built: each tab of each instrument. */
const BUILT = PAGES.flatMap(({ kind, slug, name }) => Object.entries(builtTabs(kind, slug)).map(([key, tab]) => ({ path: instrumentHref(kind, slug, key), name, blocks: blocksOf(tab).length })))
const SCREENS = [{ width: 390, height: 844 }, { width: 1440, height: 900 }]

for (const { path, name, blocks } of BUILT) {
  test(`${path} says «Being built» in the place of each block, and no figure`, async ({ page }) => {
    const seen = troubles(page)
    for (const screen of SCREENS) {
      await page.setViewportSize(screen)
      expect((await page.goto(path))!.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
      const places = page.locator('[data-being-built]')
      await expect(places).toHaveCount(blocks)
      await expect(places.locator('[data-being-built-badge]')).toHaveCount(blocks)
      // The page's own says so too, beside the name.
      await expect(page.locator('[data-being-built-badge]')).toHaveCount(blocks + 1)
      // The name of the index, the maturity of a bond or a rate and the title of the falls have a number in them, and nothing else has.
      const words = (await page.locator('main').innerText()).replaceAll('S&P 500', '').replaceAll(FALLS_TITLE, '').replace(/\b(1|10)-year\b/gi, '')
      expect(words).not.toMatch(/\d/)
      await expect(page.locator('main svg[role="img"], main canvas[role="img"], main table, [data-example]')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    }
    expect(seen).toEqual([])
  })
}

for (const { kind, slug, name } of [...instrumentListedRows(), { kind: 'macro' as const, slug: 'qa-unread', name: 'Qa Unread prices' }, { kind: 'macro' as const, slug: 'qa-quiet', name: 'Qa Quiet prices' }]) {
  test(`${kind}:${slug}, which only the backend lists, has its page being built`, async ({ page }) => {
    const seen = troubles(page), path = instrumentHref(kind, slug)
    await page.setViewportSize(SCREENS[0])
    expect((await page.goto(path))!.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
    await expect(page).toHaveTitle(new RegExp(`^${name}\\b`))
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', `${name}: this page is being built.`)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    await expect(page.locator('[data-being-built]')).toHaveCount(blocksOf(BEING_BUILT[kind].overview).length)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(seen).toEqual([])
    expect((await page.goto(instrumentHref(kind, 'qa-nobody')))!.status()).toBe(404)
  })
}

test('a page with figures keeps the description of the site', async ({ page }) => {
  await page.goto('/economy/qa-prices')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Vesconte/)
})

test('the search opens a central bank that only the backend lists', async ({ page }) => {
  await page.goto('/countries')
  const search = page.locator('input[role="combobox"]:visible').first()
  await search.click()
  await search.fill('qa land central')
  const row = page.getByRole('option').filter({ hasText: 'Qa Land Central Bank' }).first()
  // Whether it has figures is an answer of the page, block by block, and the search does not guess.
  await expect(row).not.toContainText('Being built')
  await row.click()
  await expect(page).toHaveURL(/\/central-banks\/qa-land$/)
  await expect(page.locator('[data-instrument-band] [data-being-built-badge]')).toBeVisible()
})

test('the search says which pages are being built', async ({ page }) => {
  await page.goto('/countries')
  const search = page.locator('input[role="combobox"]:visible').first()
  await search.click()
  await search.fill('bitcoin')
  const row = page.getByRole('option').filter({ hasText: 'Bitcoin' }).first()
  await expect(row).toContainText('Being built')
  await expect(row).not.toContainText('Example data')
})

test('a tab the page does not have opens the page', async ({ page }) => {
  await page.goto('/commodities/gold/futures')
  // The loading state has already gone out with a 200, so the browser makes the redirect: a second page load, which has the time of one.
  await page.waitForURL(/\/commodities\/gold$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Gold' })).toBeVisible()
})

/* The drawn pages, on invented figures, are in the gallery alone. */

const DRAWN = [...Object.entries(OPEN_PAGES).flatMap(([kind, slugs]) => slugs.map((slug) => examplePath(kind, slug))), '/qa/instruments/countries']

for (const path of DRAWN) {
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

test('the tabs and links of a gallery page stay in the gallery', async ({ page }) => {
  await page.goto(examplePath('central-bank', 'federal-reserve'))
  await page.getByRole('link', { name: 'Rate path' }).first().click()
  await expect(page).toHaveURL(/\/qa\/instruments\/central-bank\/federal-reserve\/path$/)
  await page.goto('/qa/instruments/countries')
  const outside = await page.locator('main a[href]').evaluateAll((links) => links.map((link) => link.getAttribute('href')!).filter((href) => /^\/(indices|countries|currencies|commodities|crypto|central-banks|yields|credit)\b/.test(href)))
  expect(outside).toEqual([])
})

for (const [what, path, mark] of [['being built', '/commodities/gold', '[data-instrument-band] [data-being-built-badge]'], ['example', examplePath('commodity', 'gold'), '[data-example]']]) {
  test(`the ${what} mark stays when the band folds on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(path)
    await page.mouse.move(200, 500)
    await expect(async () => {
      await page.mouse.wheel(0, 300)
      await expect(page.locator('html.chrome-scrolled')).toHaveCount(1, { timeout: 500 })
    }).toPass()
    await expect(page.locator(mark).first()).toBeInViewport()
  })
}

test("a fund's tab asked of a ticker that has no fund page opens the ticker", async ({ page }) => {
  await page.goto('/stocks/QAS/holdings')
  await expect(page).toHaveURL(/\/stocks\/QAS$/)
})
