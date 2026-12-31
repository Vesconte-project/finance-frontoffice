import { expect, test, type Page } from '@playwright/test'
import { rateOn } from './fixtures/instrument-currencies.mjs'
import { streamed } from './fixtures/streaming'

/** The pages of currencies on a backend's answers (e2e/fixtures/instrument-currencies.mjs). */

const band = (page: Page) => page.locator('[data-instrument-band]')
const value = (page: Page) => band(page).locator('[data-instrument-value]')
/** With the hidden ones too: to say how many there are, that one is hidden, or what a page without JavaScript was sent. */
const anywhere = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => anywhere(page, id).filter({ visible: true })
const waiting = (page: Page) => page.locator('[data-being-built]')
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
async function open(page: Page, path: string) {
  const response = await page.goto(path)
  await streamed(page)
  return response!
}
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}
const mark = (money: string) => rateOn('currency:qa-mark', money, '2026-12-24')!

/** Each page with how many of its blocks wait. */
const PAGES = [['/currencies/qa-mark', 0], ['/currencies/qa-mark?currency=EUR', 0], ['/currencies/qa-mark?currency=JPY', 0], ['/currencies/qa-mark/rates', 0], ['/currencies/qa-plain/rates', 2], ['/currencies/qa-sen/rates', 3], ['/currencies/qa-dollar', 2], ['/currencies/qa-dollar/rates', 0], ['/currencies/qa-sen', 2], ['/currencies/qa-peg', 2], ['/currencies/qa-plain?currency=ISK', 2]] as const
for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page fits, stands still and has its figures, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen = troubles(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      const kept = window as unknown as { moved: number }
      kept.moved = 0
      new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
    })
    for (const [path, waits] of PAGES) {
      expect((await open(page, path)).status(), path).toBe(200)
      await expect(waiting(page), path).toHaveCount(waits)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      await expect(page.locator('meta[name="robots"][content*="noindex"]'), path).toHaveCount(0)
      await expect(band(page).locator('[data-being-built-badge]'), path).toHaveCount(0)
      expect(await overflow(page), path).toBeLessThanOrEqual(0)
      await page.waitForTimeout(300)
      // One without a basket has a line in the place of a chart: its band closes over the figure it has not, and its chapter too when the server was slow to know.
      if (!path.includes('qa-plain')) expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test("the reader's currency changes the page through the control every page has, and goes to the next tab", async ({ page }) => {
  await open(page, '/currencies/qa-mark')
  await expect(band(page)).toContainText('1 EUR =')
  await expect(value(page)).toContainText(mark('USD').toFixed(4))
  await expect(band(page).locator('time').first()).toHaveText('Dec 24, 2026')
  await band(page).getByRole('button', { name: 'Currency: USD' }).click()
  // Only the currencies of the list, and never one that only converts amounts.
  await expect(page.getByRole('dialog').locator('[data-currency-option]')).toHaveCount(15)
  await page.getByRole('dialog').locator('[data-currency-option="JPY"]').click()
  await expect(page).toHaveURL(/\/currencies\/qa-mark\?currency=JPY$/)
  await expect(value(page)).toContainText(mark('JPY').toFixed(2))
  await expect(chapter(page, 'study').getByText(/Japanese yen for 1 Qa mark/)).toBeVisible()
  await page.getByRole('link', { name: 'Rates', exact: true }).first().click()
  await expect(page).toHaveURL(/\/currencies\/qa-mark\/rates\?currency=JPY$/)
  await expect(value(page)).toContainText(mark('JPY').toFixed(2))
})

test('a reader who has the currency reads its basket, and one without a basket is led to dollars', async ({ page }) => {
  await open(page, '/currencies/qa-mark?currency=EUR')
  await expect(chapter(page, 'study').getByText(/against its trade basket/)).toBeVisible()
  await expect(band(page)).toContainText('Trade basket, 2020 = 100', { timeout: 15_000 })
  await open(page, '/currencies/qa-plain?currency=ISK')
  await expect(chapter(page, 'study').getByText('No trade basket for Qa plain')).toBeVisible()
  await expect(anywhere(page, 'related')).toBeHidden()
  await chapter(page, 'study').getByRole('link', { name: 'See in dollars' }).click()
  await expect(page).toHaveURL(/\/currencies\/qa-plain$/)
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Exchange rate', exact: true })).toBeVisible()
})

test('a code without a page is not a currency of this page, and is not said to be', async ({ page }) => {
  await open(page, '/currencies/qa-mark?currency=EGP')
  await expect(band(page).getByText('EGP not offered')).toBeVisible()
  await expect(value(page)).toContainText(mark('USD').toFixed(4))
})

test('the others are counted in the currency, over a period the reader chooses, and a late one has its day', async ({ page }) => {
  await open(page, '/currencies/qa-mark')
  const others = page.getByRole('list', { name: /Change of each currency in euros/ })
  await expect(page.getByText('Each in euros, to Dec 24, 2026')).toBeVisible()
  await expect(others.getByRole('listitem')).toHaveCount(6)
  await expect(others.getByRole('listitem').filter({ hasText: 'Qa late' })).toContainText('to Dec 18, 2026')
  const before = await others.getByRole('listitem').allTextContents()
  await chapter(page, 'against-others').getByRole('radio', { name: '5Y', exact: true }).click()
  await expect.poll(async () => page.getByRole('list', { name: /Change of each currency in euros, 5Y/ }).getByRole('listitem').allTextContents()).not.toEqual(before)
})

test('the countries that use a currency lead to their pages, and one tied to none has no such chapter', async ({ page }) => {
  await open(page, '/currencies/qa-mark')
  await expect(chapter(page, 'users').getByRole('link')).toHaveText(['Qa Coast', 'Qa Harbour', 'Qa Hills'])
  await open(page, '/currencies/qa-sen')
  await expect(chapter(page, 'related')).toBeVisible()
  await expect(anywhere(page, 'users')).toHaveCount(0)
})

test('one tied to the dollar has no orbit in dollars, and has one in euros', async ({ page }) => {
  await open(page, '/currencies/qa-peg')
  await expect(chapter(page, 'related').getByText('Nothing to compare in US dollars')).toBeVisible()
  await open(page, '/currencies/qa-peg?currency=EUR')
  await expect(chapter(page, 'related').getByText('Nothing to compare')).toHaveCount(0)
  await expect(chapter(page, 'related').getByText('Nearer is stronger').first()).toBeAttached()
  await open(page, '/currencies/qa-mark')
  await expect(chapter(page, 'related').getByText('In US dollars, Qa peg moves less than 0.1% in a typical week, so it is not drawn.')).toBeVisible()
})

test('figures that come after the band are said in it when they come', async ({ page }) => {
  await page.goto('/currencies/qa-slow', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa slow')
  await expect(chapter(page, 'study').locator('[aria-busy="true"]')).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Exchange rate', exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(band(page)).toContainText('1 CZK =', { timeout: 15_000 })
})

test('the Rates tab has both places by name, and the reader’s currency changes the other one', async ({ page }) => {
  await open(page, '/currencies/qa-mark/rates')
  const policy = page.getByRole('region', { name: 'Policy rates', exact: true })
  await expect(policy).toContainText('Qa Union deposit rate')
  await expect(policy).toContainText('Qa Reserve policy rate')
  await expect(policy).toContainText('euro less US dollar')
  await expect(page.getByRole('region', { name: 'Yields in both currencies', exact: true })).toContainText('counted the same way')
  await expect(page.getByRole('region', { name: 'Policy rate after inflation', exact: true })).toContainText('Same as inflation')
  await open(page, '/currencies/qa-mark/rates?currency=ISK')
  await expect(policy).toContainText('Qa Still Bank policy rate')
  await expect(policy).not.toContainText('Qa Reserve')
})

for (const width of [1440, 768, 360]) test(`nothing being read moves when a late answer comes, ${width} wide, without scroll anchoring`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 })
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { const style = document.createElement('style'); style.textContent = '* { overflow-anchor: none !important }'; document.head.append(style) }))
  const tops = () => page.locator('[data-research-chapter]').evaluateAll((all) => all.map((one) => [one.getAttribute('data-research-chapter'), Math.round(one.getBoundingClientRect().top + window.scrollY)]))
  // The fund's answer in the currency of this page takes three seconds, and so do its shares. The place of the fund is the last, that of the shares has chapters under it, and both are there from the start.
  await page.goto('/currencies/qa-partial', { waitUntil: 'commit' })
  const fund = chapter(page, 'your-return'), busy = fund.locator('[aria-busy="true"]')
  // The page comes in parts, and one is in it twice while it is put in its place.
  await expect(fund).toHaveCount(1)
  await expect(busy).toBeVisible()
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(2)
  await expect(chapter(page, 'against-others').locator('[aria-busy="true"]')).toBeVisible()
  const before = await tops(), low = (await fund.boundingBox())!.height
  expect(before.at(-1)![0]).toBe('your-return')
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
  await expect(page.getByRole('region', { name: 'Qa partial and shares' })).toContainText(/Link with the Qa partial: \u22120\.31.*Luck alone gives a link at least this far from 0 in/)
  await expect(fund.getByRole('group', { name: 'Return by year in each currency' }).or(fund.locator('[data-instrument-panel]')).first()).toBeVisible()
  expect(await tops()).toEqual(before)
  expect((await fund.boundingBox())!.height).toBeGreaterThan(low)

  // One market takes the height of one: where the block stands alone in its row, nothing is under its note.
  if (width === 360) {
    await open(page, '/currencies/qa-slow')
    const block = page.getByRole('region', { name: 'Qa slow and shares' }), note = block.getByText(/^Each market is counted in its own money/)
    await expect(block.getByRole('heading', { level: 3 })).toHaveCount(1)
    const [outer, last] = [(await block.boundingBox())!, (await note.boundingBox())!]
    expect(outer.y + outer.height - last.y - last.height).toBeLessThan(40)
  }

  // The bank of the peg's place takes seven: the tab waits as one, with the band as it stays, and is drawn once.
  await page.goto('/currencies/qa-peg/rates', { waitUntil: 'commit' })
  const main = page.locator('main'), loading = main.getByRole('status', { name: /^Loading/ })
  await expect(loading.first()).toBeVisible()
  await expect(page.locator('[data-research-chapter]')).toHaveCount(0)
  await expect(band(page)).toContainText('1 HKD =')
  const named = await band(page).boundingBox()
  await expect(anywhere(page, 'after-inflation')).toHaveCount(1, { timeout: 20_000 })
  await expect(page.getByRole('region', { name: 'Policy rates', exact: true })).toBeVisible()
  const first = await tops()
  await page.waitForTimeout(700)
  expect(await tops()).toEqual(first)
  expect(await band(page).boundingBox()).toEqual(named)
})

test('a rate set years before the range is drawn over all of it, and read on any day of it', async ({ page }) => {
  await open(page, '/currencies/qa-late/rates')
  const policy = page.getByRole('region', { name: 'Policy rates', exact: true }), chart = policy.getByRole('slider', { name: 'Policy rates', exact: true })
  await expect(policy).toContainText('Qa Calm Bank policy rate')
  await policy.getByRole('radio', { name: '10Y', exact: true }).click()
  const wide = (await chart.boundingBox())!.width, drawn = policy.locator('path[class*="line"][data-line]')
  // The chart is measured first and its lines come after.
  await expect(drawn).toHaveCount(2, { timeout: 20_000 })
  const lines = await drawn.evaluateAll((all) => all.map((line) => { const { x, width } = (line as SVGPathElement).getBBox(); return [x, width] }))
  expect(lines).toHaveLength(2)
  for (const [x, width] of lines) { expect(x).toBeLessThan(6); expect(width).toBeGreaterThan(wide * 0.8) }
  await chart.focus()
  await page.keyboard.press('Home')
  await expect(chart).toHaveAttribute('aria-valuetext', /: Qa Calm Bank policy rate 0\.10%, Qa Reserve policy rate \d\.\d+%$/)
  // Inflation by the quarter stands at the last month of it, beside that month of the other.
  const after = page.getByRole('slider', { name: 'Policy rate after inflation', exact: true })
  await after.focus()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(after).toHaveAttribute('aria-valuetext', /^Q3 2026: Qa Calm Bank policy rate −?\d\.\d%, Qa Reserve policy rate −?\d\.\d% \(Sep 2026\)$/)
})

test('a limit, a failure, a refusal and a broken answer keep the page and say what happened', async ({ page }) => {
  await open(page, '/currencies/qa-limit')
  await expect(page.getByText(/More pages like this open in about 4 minutes/)).toHaveCount(1)
  for (const [slug, name] of [['qa-down', 'Qa down'], ['qa-broken', 'Qa broken'], ['qa-refused', 'Qa refused']]) {
    await open(page, `/currencies/${slug}`)
    await expect(page.getByRole('heading', { level: 1 }), slug).toHaveText(name)
    await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' }), slug).toBeVisible()
  }
  // Two answers of three failed: the rate stands.
  await open(page, '/currencies/qa-partial')
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Exchange rate', exact: true })).toBeVisible()
  await expect(page.getByText('Change by currency didn’t load')).toBeVisible()
  await expect(page.getByText('Related currencies didn’t load')).toBeVisible()
})

test('an answer that never comes is said not to have loaded, and the rest of the page stands', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/currencies/qa-stuck', { waitUntil: 'commit' })
  await expect(chapter(page, 'study').getByText('Qa stuck didn’t load').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa stuck')
})

test('a currency the backend has in its list and no figure of yet waits, and one nobody has is no page', async ({ page }) => {
  await open(page, '/currencies/qa-new')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa new')
  await expect(waiting(page).first()).toBeVisible()
  for (const slug of ['egyptian-pound', 'qa-nobody']) expect((await page.goto(`/currencies/${slug}`))!.status(), slug).toBe(404)
})

test('the euro waits on its own page while the backend does not list it', async ({ page }) => {
  await open(page, '/currencies/euro')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Euro')
  await expect(waiting(page).first()).toBeVisible()
  await expect(page.locator('main').getByText('Companies', { exact: true })).toHaveCount(0)
})

test('the tabs that left are no address', async ({ page }) => {
  await open(page, '/currencies/qa-mark')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Companies', exact: true })).toHaveCount(0)
  await page.goto('/currencies/qa-mark/companies')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page doesn’t exist')
})

test('without JavaScript the page has its name, its figure and what waits', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage()
  await page.goto('/currencies/qa-mark')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa mark')
  await expect(value(page)).toContainText(mark('USD').toFixed(4))
  await expect(waiting(page).first()).toBeAttached()
  await context.close()
})

test('the search finds a currency by its name and by its code, and a pair opens in the other money', async ({ page }) => {
  for (const [typed, name, address] of [['qa mark', 'Qa mark', /\/currencies\/qa-mark$/], ['EUR', 'Qa mark', /\/currencies\/qa-mark$/], ['EURJPY', 'Qa mark', /\/currencies\/qa-mark\?currency=JPY$/]] as const) {
    await open(page, '/countries')
    await page.getByRole('combobox').first().fill(typed)
    const row = page.getByRole('option').filter({ hasText: name }).first()
    await expect(row, typed).not.toContainText('Being built')
    await row.click()
    await expect(page, typed).toHaveURL(address)
  }
})
