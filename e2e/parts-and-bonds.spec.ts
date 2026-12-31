import { expect, test, type Page } from '@playwright/test'

/** Where a return came from (e2e/fixtures/instrument-markets.mjs, instrument-countries.mjs), and the companies above a bond (instrument-market-companies.mjs). */

const profits = (page: Page) => page.getByRole('region', { name: 'Profit and bond yields', exact: true }).filter({ visible: true })
/** With the hidden ones too: to say how many there are, that one is hidden, or what a page without JavaScript was sent. */
const anywhere = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => anywhere(page, id).filter({ visible: true })
const list = (page: Page) => page.locator('[data-company-list]')
/** Each way the blocks can be: whole, a yield under zero, few companies, no yield, every note, and those of a fund. */
const PAGES = ['/yields/qa-land/stocks', '/yields/united-states/stocks', '/yields/qa-under/stocks', '/yields/qa-few/stocks', '/yields/qa-old/stocks', '/yields/euro-area/stocks', '/countries/qa-north?currency=USD', '/countries/iceland?currency=EUR', '/countries/egypt?currency=EUR', '/countries/qa-tardy-fund?currency=EUR', '/indices/qa-paid']
/** Many companies, three, none and one that failed: at the reader's limit there is one message for the tab, and its other blocks go. And of a return its two parts, three, those of a fund, one alone, and a backend that does not know them. */
const LATE = [...['', '-few', '-none', '-down'].map((way) => `/yields/qa-long${way}/stocks`), '/countries/qa-tardy', '/countries/qa-tardy?currency=EUR', '/countries/qa-tardy-fund', '/countries/qa-tardy-fund?currency=EUR', '/countries/qa-tardy-one', '/countries/qa-tardy-old', '/countries/qa-two-rates-late?currency=USD']

for (const width of [1440, 768, 320]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`no page is wider than the screen, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(90_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const path of PAGES) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
    expect(seen).toEqual([])
  })
}

for (const width of [1440, 768, 390, 320]) {
  test(`an answer that comes late moves nothing, whatever it says, ${width} wide`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height: 900 })
    // In letters a fiftieth of their size further apart than here, because they are wider on some machines: the room has to hold there too.
    // The top of every chapter, and of the list under the count, each time one of them changes, once the fonts are here.
    await page.addInitScript(() => {
      const kept = window as unknown as { tops: Record<string, number[]> }
      kept.tops = {}
      const wider = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(wider) }
      wider()
      const look = () => {
        if (document.fonts.status === 'loaded') for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter], h2, h3')) {
          if (!node.offsetParent || (node.tagName !== 'SECTION' && !['Dividend yield', 'Profit and bond yields'].includes(node.textContent!)) || getComputedStyle(node).visibility === 'hidden') continue
          const name = node.dataset.researchChapter ?? node.textContent!, top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[name] ??= [])
          if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
        }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    const moved: Record<string, unknown> = {}
    for (const path of LATE) {
      await page.goto(path)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
      await page.waitForTimeout(400)
      const tops = await page.evaluate(() => (window as unknown as { tops: Record<string, number[]> }).tops), away = Object.entries(tops).filter(([, seen]) => seen.length > 1)
      expect(Object.keys(tops).length, path).toBeGreaterThan(0)
      if (away.length) moved[path] = away
    }
    expect(moved).toEqual({})
    // The whole page of an index comes with its figures: what is asked is that the parts take the room their place had.
    await page.goto('/indices/qa-slow', { waitUntil: 'commit' })
    const room = async () => { const [top, next] = await Promise.all(['moved', 'map'].map(async (id) => (await chapter(page, id).boundingBox())!.y)); return Math.round(next - top) }
    await expect(chapter(page, 'map')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const kept = await room()
    await expect(chapter(page, 'moved')).toContainText('The parts multiply', { timeout: 20_000 })
    expect(Math.abs(await room() - kept)).toBeLessThanOrEqual(1)
  })
}

test('the reader chooses the period of the parts, by hand and with the keys, and nothing under them moves', async ({ page }) => {
  await page.goto('/countries/qa-north?currency=USD')
  const parts = chapter(page, 'sources'), height = async () => (await parts.boundingBox())!.height
  await expect(parts).toContainText('Dec 23, 2016 to Dec 24, 2026')
  await expect(parts.getByRole('radio', { name: '10Y' })).toBeChecked()
  const before = await height()
  await parts.getByRole('radio', { name: '1Y', exact: true }).click()
  await expect(parts).toContainText('Return over 1 year, with dividends, in US dollars')
  await expect(parts).toContainText('Dec 24, 2025 to Dec 24, 2026')
  await page.keyboard.press('ArrowRight')
  await expect(parts).toContainText('Dec 24, 2021 to Dec 24, 2026')
  expect(await height()).toBe(before)
})

test('an index offers only the periods it has, each with its own days', async ({ page }) => {
  await page.goto('/indices/qa-paid')
  const parts = chapter(page, 'moved')
  await expect(parts.getByRole('radio')).toHaveCount(3)
  await parts.getByRole('radio', { name: 'All' }).click()
  await expect(parts).toContainText('Mar 1, 2012 to Dec 24, 2026')
})

test('a country or an index with nothing to tell apart has no such chapter', async ({ page }) => {
  for (const [path, id] of [['/countries/iceland', 'sources'], ['/countries/qa-bent', 'sources'], ['/indices/qa-small', 'moved']]) {
    await page.goto(path)
    await expect(page.locator('[data-research-chapter]').first(), path).toBeVisible()
    await expect(anywhere(page, id), path).toHaveCount(0)
  }
})

test('the list above a bond is read by sector and a hundred at a time, and stays above it', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { const url = new URL(request.url()); if (url.pathname.endsWith('/market-companies')) asked.push(url.searchParams.get('over') ?? 'none') })
  await page.goto('/yields/qa-land/stocks?maturity=2y')
  const paying = chapter(page, 'paying')
  await expect(paying).toContainText('above the 2-year, 2.45% on Dec 22, 2026')
  await expect(paying.getByRole('radio', { name: 'Listed in the country' })).toHaveCount(0)
  await list(page).getByRole('button', { name: 'Show 100', exact: true }).click()
  await expect(list(page).getByRole('link')).toHaveCount(100)
  await list(page).getByRole('button', { name: /^Show \d+ more$/ }).click()
  await expect(list(page).getByRole('button', { name: /more$/ })).toHaveCount(0)
  await paying.getByRole('combobox', { name: 'Sector' }).selectOption('Energy')
  await expect(list(page).getByRole('cell', { name: 'Technology' })).toHaveCount(0)
  expect(await list(page).getByRole('link').count()).toBeGreaterThan(0)
  expect(asked.length).toBeGreaterThan(1)
  expect(new Set(asked)).toEqual(new Set(['2y']))
})

/** Every page of the list comes when the test lets it. */
async function held(page: Page) {
  let go = () => {}
  const wait = new Promise<void>((done) => { go = done })
  await page.route('**/market-companies?**', async (route) => { await wait; await route.continue() })
  return () => go()
}

for (const [path, before, after] of [['/yields/qa-land/stocks', 'Dividend yield', 'Market value'], ['/countries/qa-north/companies', 'Market value', 'Dividend yield']]) for (const width of [1440, 390]) {
  test(`while another order is on its way, the heads and the bars are those of the rows, ${path}, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const go = await held(page), rows = list(page), order = rows.getByRole('combobox', { name: 'Order' })
    const bars = () => rows.locator('[data-bar]').evaluateAll((all) => all.filter((bar) => bar.getBoundingClientRect().width > 0).map((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width))
    const isIn = async (label: string) => {
      await expect(rows.locator('thead [aria-sort]')).toHaveText(label)
      const drawn = await bars()
      expect(drawn.length).toBeGreaterThan(4)
      // The first is the longest, and none is longer than the one before it.
      expect(drawn.every((one, at) => one <= (drawn[at - 1] ?? 1) + 0.01), JSON.stringify(drawn.slice(0, 8))).toBe(true)
    }
    await page.goto(path)
    await expect(rows.getByRole('table')).toBeVisible()
    await isIn(before)
    if (width < 700) await order.selectOption({ label: after })
    else await rows.getByRole('button', { name: after, exact: true }).click()
    await expect(rows).toHaveAttribute('aria-busy', 'true')
    if (width < 700) await expect(order.locator('option:checked')).toHaveText(after)
    await isIn(before)
    go()
    await expect(rows).not.toHaveAttribute('aria-busy')
    await isIn(after)
  })
}

test('a list of another reading than the count above it says so, for as long as it is', async ({ page }) => {
  await page.goto('/yields/qa-turned/stocks')
  const paying = chapter(page, 'paying'), rows = list(page), said = rows.getByRole('status'), WORDS = 'This list and “Companies above bonds” are from two readings and can differ.'
  const above = Number(await paying.locator('strong').first().textContent())
  await expect(paying).toContainText(`${above} companies, in US dollars`)
  await expect(said).toHaveCount(0)
  await rows.getByRole('button', { name: 'Market value' }).click()
  await expect(said).toHaveText(WORDS)
  await expect(paying).not.toContainText(`${above} companies, in US dollars`)
  await rows.getByRole('button', { name: 'Show 100', exact: true }).click()
  await rows.getByRole('button', { name: /^Show \d+ more$/ }).click()
  await expect(rows.getByRole('button', { name: /more$/ })).toHaveCount(0)
  await expect(said).toHaveText(WORDS)
  await rows.getByRole('button', { name: 'Dividend yield' }).click()
  await expect(said).toHaveCount(0)
  await paying.getByRole('combobox', { name: 'Sector' }).selectOption('Energy')
  await expect(said).toHaveText(WORDS)
})

test('the table of the bars says how many of the one the yield falls in are above it', async ({ page }) => {
  await page.goto('/yields/qa-land/stocks')
  const paying = chapter(page, 'paying')
  await paying.getByText('Table', { exact: true }).click()
  const table = paying.getByRole('region', { name: 'Companies by dividend yield' })
  await expect(table.getByRole('cell', { name: /^\d+, \d+ above$/ })).toHaveCount(1)
  await expect(table.getByRole('rowheader').last()).toHaveText(/^\d\.\d% or more$/)
})

test('the profits over the price stand around the yield of the chosen maturity, with the losses apart and what the bond promises', async ({ page }) => {
  await page.goto('/yields/qa-land/stocks?maturity=2y')
  const block = profits(page)
  await expect(block).toContainText('Today, 9 in 10 values from Dec 23, 2026 or later')
  await expect(block).toContainText('of the share price is the profit of the middle company')
  await expect(block).toContainText('companies counted are above the 2-year, 2.45% on Dec 22, 2026')
  await expect(block).toContainText('Of those counted, 26 had a loss or no profit')
  await expect(block).toContainText('30 other companies have no known profit over price and are not counted')
  await expect(block).toContainText('The interest of a bond is agreed beforehand; a profit is not')
  // The keys read the losses first, and then each bar.
  const chart = block.getByRole('slider')
  await chart.focus()
  await page.keyboard.press('ArrowRight')
  await expect(chart).toHaveAttribute('aria-valuetext', 'Loss or no profit: 26 companies')
  await page.keyboard.press('End')
  await expect(chart).toHaveAttribute('aria-valuetext', /^11% or more: \d+ compan/)
  await block.getByText('Table', { exact: true }).click()
  await expect(block.getByRole('cell', { name: /^\d+, \d+ above$/ })).toHaveCount(1)
})

test('where there is no profit to compare the block says why, keeps its place or tells what failed', async ({ page }) => {
  for (const [slug, said] of [['qa-few', 'Fewer than 5 companies'], ['qa-old', 'No bond yield of the last week'], ['qa-partial', 'Profit and bond yields didn’t load']]) {
    await page.goto(`/yields/${slug}/stocks`)
    await expect(page.getByText(said).filter({ visible: true }).first(), slug).toBeVisible()
  }
  for (const slug of ['qa-long-none', 'qa-older']) {
    await page.goto(`/yields/${slug}/stocks`)
    await expect(page.locator('[data-being-built]').filter({ visible: true, hasText: 'What companies earn on their share price today' }), slug).toHaveCount(1)
  }
  // At the reader's limit there is one message for the tab.
  await page.goto('/yields/qa-long-over/stocks')
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
  await expect(page.locator('[data-instrument-panel="notice"]').filter({ visible: true })).toHaveCount(1)
})
