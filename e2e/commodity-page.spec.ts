import { expect, test, type Locator, type Page } from './fixtures/test'
import { CURVE, instrumentCommoditiesFixture, priceOn } from './fixtures/instrument-commodities.mjs'
import { heightOf, topsOf } from './fixtures/late-room'
import { streamed } from './fixtures/streaming'

/** The pages of commodities, and the positions of every kind that has them, on a backend's answers (e2e/fixtures/instrument-commodities.mjs). */

const band = (page: Page) => page.locator('[data-instrument-band]')
const value = (page: Page) => band(page).locator('[data-instrument-value]')
/** With the hidden ones too: to say how many there are, that one is hidden, or what a page without JavaScript was sent. */
const anywhere = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => anywhere(page, id).filter({ visible: true })
const waiting = (page: Page) => page.locator('[data-being-built]')
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const two = (number: number) => number.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const OIL = 'commodity:qa-oil', LAST = '2026-12-24'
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
/** Each page with the chapters it has of those that are new. */
const PAGES: readonly (readonly [path: string, deliveries: number, positions: number])[] = [
  ['/commodities/qa-oil', 1, 1], ['/commodities/qa-oil?currency=EUR&grade=front_brent', 1, 1], ['/commodities/qa-corn', 1, 1], ['/commodities/qa-gold', 1, 0], ['/commodities/qa-coal', 0, 0],
  ['/commodities/qa-oil/economy', 0, 0], ['/commodities/qa-cacao', 0, 1], ['/commodities/qa-gas?grade=front_europe', 1, 1], ['/commodities/qa-gas?grade=monthly_europe', 1, 1],
  ['/currencies/qa-mark', 0, 1], ['/indices/qa-prices', 0, 1], ['/crypto/qa-bit', 0, 1], ['/yields/qa-land', 0, 1], ['/indices/qa-small', 0, 0],
]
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
    for (const [path, deliveries, positions] of PAGES) {
      expect((await open(page, path)).status(), path).toBe(200)
      await expect(anywhere(page, 'deliveries'), path).toHaveCount(deliveries)
      await expect(anywhere(page, 'positions'), path).toHaveCount(positions)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      await expect(value(page), path).toContainText(/\d/)
      expect(await overflow(page), path).toBeLessThanOrEqual(0)
      await page.waitForTimeout(300)
      expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('the reader chooses the grade and the money, and the band, the chapters and the address follow', async ({ page }) => {
  await open(page, '/commodities/qa-oil')
  await expect(value(page)).toContainText(two(priceOn(OIL, 'front', LAST)!))
  await expect(band(page)).toContainText('Front contract, US dollars a barrel')
  await expect(band(page)).toContainText('Feb 2027 contract')
  await band(page).getByRole('button', { name: /Price/ }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Qa sea oil', exact: true }).click()
  await expect(page).toHaveURL(/\/commodities\/qa-oil\?grade=front_brent$/)
  await expect(value(page)).toContainText(two(priceOn(OIL, 'front_brent', LAST)!))
  await band(page).getByRole('button', { name: /Currency/ }).click()
  await page.getByRole('dialog').getByRole('link', { name: /Euro/ }).click()
  await expect(page).toHaveURL(/currency=EUR/)
  await expect(page).toHaveURL(/grade=front_brent/)
  await expect(value(page)).toContainText(two(priceOn(OIL, 'front_brent', LAST, 'EUR')!))
  await expect(chapter(page, 'study').getByText(/^since .*, front contract, in euros a barrel/)).toBeVisible()
  await expect(chapter(page, 'deliveries').getByText(/in euros a barrel/)).toBeVisible()
  await open(page, '/commodities/qa-oil?currency=EUR&grade=monthly')
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
  await expect(chapter(page, 'study').getByText(/^since .*, average of the month, in US dollars a barrel/)).toBeVisible()
})

test('a change that can run from one contract to the next is not said in the band, and a money nobody counts in is not said to be chosen', async ({ page }) => {
  await open(page, '/commodities/qa-gold')
  await expect(value(page)).toContainText('$')
  await expect(band(page)).not.toContainText(/since|%/)
  await open(page, '/commodities/qa-corn?currency=ZZZ')
  await expect(value(page)).toContainText('¢')
  await expect(band(page)).toContainText('CurrencyUSD')
  await expect(band(page).getByText('ZZZ not offered')).toBeVisible()
})

test('what a commodity did in the falls of shares and by period is of its line, and one that is not known yet waits', async ({ page }) => {
  await open(page, '/commodities/qa-oil')
  const falls = chapter(page, 'falls'), periods = chapter(page, 'returns')
  await expect(falls.getByText('Prices in 6 of 7 falls since 1970')).toBeVisible()
  await expect(falls.getByText('Was not below it').first()).toBeVisible()
  await expect(falls.getByText(/^No price before Mar 1983/)).toBeVisible()
  for (const period of ['1 year', '3 years', '10 years', 'Since 1983', '2022']) await expect(periods.getByText(period, { exact: true }).filter({ visible: true }).first(), period).toBeVisible()
  for (const block of [falls, periods]) await expect(block.getByText('The line joins one contract to the next.')).toBeVisible()
  await open(page, '/commodities/qa-gold')
  for (const block of [falls, periods]) await expect(block.locator('[data-being-built]')).toHaveCount(1)
})

test('the readings under a price after inflation say that they are as traded and keep their place, and one that did not load moves nothing', async ({ page }) => {
  test.setTimeout(90_000)
  // A reading that is pressed brings its pane into view: at once, so that the next press is not on a page that moves.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const price = chapter(page, 'study'), aside = price.locator('[data-chapter-aside]')
  // Letters a fiftieth of their size further apart, because they are wider on some machines: a wording that just fits there is where the other one does not.
  await page.addInitScript(() => {
    const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
    add()
  })
  for (const width of [1440, 768, 480, 390, 375, 360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, '/commodities/qa-oil')
    const under = price.getByText(/^(Below the last high|Middle daily move over 3 months, up or down), /)
    /** The words over the lower pane, and the card, for each reading. */
    const tall = async () => {
      const heights: number[] = []
      for (const reading of ['Daily move', 'Below high']) {
        await aside.getByRole('button', { name: reading }).click()
        heights.push(...await Promise.all([under, aside].map(async (one) => Math.round((await one.boundingBox())!.height))))
      }
      return heights
    }
    const before = await tall()
    await price.getByRole('radio', { name: 'After inflation' }).click()
    await expect(under).toHaveText('Below the last high, as traded, in US dollars a barrel')
    expect(await tall(), `${width} wide`).toEqual(before)
    await expect(aside.getByText('As traded', { exact: true })).toBeVisible()
    await expect(aside.getByText('Dec 24, 2026', { exact: true })).toHaveCount(await aside.getByRole('listitem').count())
    await open(page, '/commodities/qa-halved')
    const next = async () => (await chapter(page, 'falls').boundingBox())!.y + (await page.evaluate(() => window.scrollY)), stood = await next()
    await price.getByRole('radio', { name: 'After inflation' }).click()
    await expect(price).toContainText(/Price after inflation didn’t load/)
    expect(await next(), `${width} wide`).toBeCloseTo(stood, 0)
  }
})

for (const colorScheme of ['light', 'dark'] as const) test(`the price after inflation is a line beside the price as traded, and fits at every width, ${colorScheme}`, async ({ page }) => {
  test.setTimeout(90_000)
  const seen = troubles(page), price = chapter(page, 'study'), real = price.getByRole('radio', { name: 'After inflation' }), plot = price.getByRole('slider', { name: 'Price', exact: true })
  await page.emulateMedia({ colorScheme })
  // Letters a fiftieth of their size further apart, because they are wider on some machines.
  await page.addInitScript(() => {
    const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
    add()
  })
  for (const [slug, says] of [['qa-oil', /since Jan 1990, average of the month, in Oct 2026 US\$ a barrel/], ['qa-recounted', /After inflation: counted in another way since Jan 2008\./], ['qa-halved', /Price after inflation didn’t load/]] as const) {
    await open(page, `/commodities/${slug}`)
    await price.getByRole('radio', { name: 'As traded' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(real).toBeChecked()
    // The chart changes under the choice, which keeps the keyboard.
    await expect(real).toBeFocused()
    await expect(price).toContainText(says)
    if (slug === 'qa-oil') {
      await expect(price.getByRole('radio', { name: 'All', exact: true })).toBeChecked()
      await expect(price.getByRole('list', { name: 'Lines' })).toHaveText('After inflationAs traded')
      await plot.focus()
      await page.keyboard.press('End')
      const [, one, other] = (await plot.getAttribute('aria-valuetext'))!.match(/^Oct 2026: After inflation \$([\d.]+), As traded \$([\d.]+)$/)!
      // What is read beside it is of a day.
      await expect(price).toContainText(/Below high (Sep|Oct) \d+, 2026/)
      expect(one, 'they meet in the month whose money it is').toBe(other)
      await price.getByRole('radio', { name: '5Y', exact: true }).click()
      await expect(price).toContainText(/in 5 years, average of the month/)
      await price.getByRole('radio', { name: 'All', exact: true }).click()
    }
    for (const width of [1440, 1024, 768, 480, 360, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(150)
      expect(await overflow(page), `${slug}, ${width} wide`).toBeLessThanOrEqual(0)
      const [name, choice, figures] = await Promise.all([price.getByRole('heading', { name: 'Price', exact: true }), price.getByRole('radiogroup', { name: 'Prices' }), price.locator('[data-chapter-main]')].map(async (one) => (await one.boundingBox())!))
      expect(choice.x, `${slug}, ${width} wide`).toBeGreaterThan(name.x + name.width)
      expect(choice.x + choice.width, `${slug}, ${width} wide`).toBeLessThanOrEqual(width)
      expect(choice.y + choice.height, `${slug}, ${width} wide`).toBeLessThanOrEqual(figures.y)
    }
  }
  expect(seen.filter((one) => !/500/.test(one))).toEqual([])
})

for (const colorScheme of ['light', 'dark'] as const) test(`a week and a month are of the contract in front, and the days on which the line goes to another are marked, ${colorScheme}`, async ({ page }) => {
  test.setTimeout(90_000)
  const seen = troubles(page), price = chapter(page, 'study'), plot = price.getByRole('slider', { name: 'Price', exact: true }), range = (key: string) => price.getByRole('radio', { name: key, exact: true })
  await page.emulateMedia({ colorScheme })
  await open(page, '/commodities/qa-gas')
  // Over the whole line there would be one mark beside the other.
  await expect(range('All')).toBeChecked()
  await expect(price.getByText(/Contract changes/)).toHaveCount(0)
  await range('1W').click()
  await expect(price).toContainText(/in 1 week, Feb 2027 contract alone, in US dollars a million Btu\. The line joins one contract to the next\./)
  await expect(price.getByText('Contract changes', { exact: true })).toBeVisible()
  await range('1M').click()
  await plot.focus()
  await page.keyboard.press('End')
  await expect(plot).toHaveAttribute('aria-valuetext', /^Dec 24, 2026: .*\. Contract changes: Feb 2027$/)
  await range('1Y').click()
  await expect(price.getByText('Contract changes, known since Jan 15, 2026')).toBeVisible()
  await expect(price).toContainText(/in 1 year, front contract, in US dollars a million Btu/)
  for (const width of [1440, 1024, 768, 480, 360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.waitForTimeout(150)
    // From the top of the chapter: what is said over the chart takes its lines from the chart too.
    const under = async () => Math.round((await range('1W').boundingBox())!.y - (await price.boundingBox())!.y)
    await range('5Y').click()
    const before = await under()
    for (const key of ['1Y', '1W']) {
      await range(key).click()
      // The words that only these ranges have come after the choice, or beside it.
      expect(await under(), `${key}, ${width} wide`).toBe(before)
      expect(await overflow(page), `${key}, ${width} wide`).toBeLessThanOrEqual(0)
      await expect(price.getByText(/^Contract changes/)).toBeVisible()
    }
  }
  await open(page, '/commodities/qa-gold')
  await range('1W').click()
  await expect(price).toContainText(/Dec 24, 2026, front contract, in US dollars a troy ounce\. No change over 1 week: the front contract is unknown/)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  // One whose backend measures every period on the line stays as it was.
  await open(page, '/commodities/qa-oil')
  await range('1W').click()
  await expect(price).toContainText(/in 1 week, front contract, in US dollars a barrel/)
  await expect(price.getByText(/Contract changes/)).toHaveCount(0)
  expect(seen).toEqual([])
})

for (const width of [1440, 768, 360]) test(`the falls and the periods that come late move nothing above them, and are drawn, ${width} wide`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/commodities/qa-many', { waitUntil: 'commit' })
  const periods = chapter(page, 'returns'), falls = chapter(page, 'falls'), top = () => falls.evaluate((block) => block.getBoundingClientRect().top + scrollY)
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
  for (const block of [falls, periods]) await expect(block.locator('[aria-busy="true"]')).toHaveCount(1)
  const before = await top()
  await expect(falls.getByText('Prices in 6 of 7 falls since 1970')).toBeVisible({ timeout: 10_000 })
  await streamed(page)
  await expect(periods.getByText('10 years', { exact: true }).filter({ visible: true }).first()).toBeVisible()
  // The choice of the first chapter comes beside the chapter's name.
  await expect(chapter(page, 'study').getByRole('radio', { name: 'After inflation' })).toBeVisible()
  expect(Math.abs(await top() - before)).toBeLessThan(2)
  await expect(page.locator('[data-research-chapter]').last()).toHaveAttribute('data-research-chapter', 'related')
})

for (const width of [1440, 390, 360]) test(`a price that comes late holds back no other block, and moves nothing, ${width} wide`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 })
  await page.addInitScript(() => {
    const kept = window as unknown as { moved: number }
    kept.moved = 0
    new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
  })
  const study = chapter(page, 'study'), positions = chapter(page, 'positions')
  // Read from the top, and from the block under the place that the price fills.
  for (const [id, slug] of [[null, 'qa-tardy'], ['falls', 'qa-tardy'], ['falls', 'qa-tardy-gas']] as const) {
    await page.goto(`/commodities/${slug}`, { waitUntil: 'commit' })
    await expect(positions.getByText(/Long gains when the price rises/).first()).toBeVisible()
    await expect(chapter(page, 'deliveries').getByText(/Paid on one day/)).toBeVisible()
    // They are read while the price is still on its way.
    await expect(study.getByRole('slider', { name: 'Price', exact: true })).toHaveCount(0)
    if (id) await chapter(page, id).evaluate((block) => block.scrollIntoView())
    await expect(study.getByRole('slider', { name: 'Price', exact: true })).toHaveCount(1, { timeout: 15_000 })
    await streamed(page)
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), id ?? 'from the top').toBeLessThan(0.05)
  }
})

test('falls and periods that did not load are not said to be built, and cost nothing else', async ({ page }) => {
  await open(page, '/commodities/qa-halved')
  for (const [id, name] of [['falls', 'Falls of 20% or more'], ['returns', 'Change by period']]) {
    await expect(chapter(page, id).getByText(`${name} didn’t load`)).toBeVisible()
    await expect(chapter(page, id).getByRole('button', { name: 'Try again' })).toBeVisible()
    await expect(chapter(page, id).locator('[data-being-built]').filter({ visible: true })).toHaveCount(0)
  }
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
})

test('the months of delivery say their holes, and every figure is in the table', async ({ page }) => {
  await open(page, '/commodities/qa-oil')
  const months = chapter(page, 'deliveries')
  await expect(months.getByText('2 months without a price that day')).toBeVisible()
  await expect(months.getByText(/Not a forecast/)).toBeVisible()
  await months.getByRole('button', { name: /Table/ }).or(months.getByText('Table', { exact: true })).first().click()
  const table = months.getByRole('table').first()
  for (const [month, now] of (CURVE[OIL].curve as [string, number | null][]).filter(([key]) => key >= '2027-01')) {
    const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    await expect(table, name).toContainText(name)
    if (now !== null) await expect(table, name).toContainText(two(now))
  }
  await open(page, '/commodities/qa-corn')
  await expect(chapter(page, 'deliveries').getByText('No prices kept from a year before')).toBeVisible()
})

test('contracts not read yet have their place, and say that it is being built', async ({ page }) => {
  await open(page, '/commodities/qa-gold')
  await expect(chapter(page, 'deliveries').locator('[data-being-built]')).toHaveCount(1)
})

test('the reader looks at each holder over time, by keyboard too', async ({ page }) => {
  await open(page, '/commodities/qa-oil')
  const held = chapter(page, 'positions')
  await expect(held.getByText('The highest in 20 years')).toBeVisible()
  await expect(held.getByText(/Counted Dec 21, 2026, public Dec 23, 2026/)).toBeVisible()
  const choice = held.getByRole('combobox')
  await choice.focus()
  await choice.selectOption({ label: 'Hedge funds' })
  await expect(held.getByRole('slider', { name: /Hedge funds/ })).toBeVisible()
  await expect(held.getByText('The highest in 20 years')).toHaveCount(0)
  await expect(held.getByText(/^(Higher|More|Less) than \d+% of reports in 20 years/)).toBeVisible()
})

test('the reader sets the price beside shares or bonds, and opens one of the currencies compared with it', async ({ page }) => {
  await open(page, '/commodities/qa-oil')
  const quarters = chapter(page, 'when-others-fall')
  await expect(quarters.getByText('Qa World Shares ETF, return').first()).toBeVisible()
  const { own, beside: [shares] } = (instrumentCommoditiesFixture(`/v1/instruments/${OIL}/exposure`) as { body: { quarters: { own: number[]; beside: { changes: number[] }[] } } }).body.quarters
  const written = (value: number) => `${value < 0 ? '\u2212' : '+'}${Math.abs(value).toFixed(1)}%`
  await quarters.getByText('Table', { exact: true }).click()
  await expect(quarters.getByRole('row').filter({ hasText: 'Q3 2026' })).toHaveText(`Q3 2026${written(shares.changes.at(-1)!)}${written(own.at(-1)!)}`)
  await quarters.getByRole('radio', { name: 'Bonds' }).or(quarters.getByRole('button', { name: 'Bonds' })).first().click()
  await expect(quarters.getByText('Qa Broad Bond ETF, return').first()).toBeVisible()
  await expect(quarters.getByText('Qa World Shares ETF, return')).toHaveCount(0)
  await open(page, '/commodities/qa-oil/economy')
  const currencies = chapter(page, 'currencies')
  const each = currencies.getByText(/^Between .* Luck alone gives a link at least this far from 0 in ((less|more) than )?[\d.]+ of 100$/)
  await expect(currencies.getByRole('link')).toHaveCount(7)
  await expect(each).toHaveCount(7)
  await currencies.getByRole('radio', { name: '5 years' }).or(currencies.getByRole('button', { name: '5 years' })).first().click()
  // Over five years every range holds 0, and none is left out for it.
  await expect(currencies.getByRole('link')).toHaveCount(7)
  await expect(each).toHaveCount(7)
  // One step below, the same links by their exact names.
  await currencies.getByText('Exact figures').click()
  await expect(currencies.getByRole('columnheader', { name: 'Rank correlation (Spearman)' })).toBeVisible()
  await expect(currencies.getByRole('row')).toHaveCount(8)
  await currencies.getByRole('radio', { name: '10 years' }).or(currencies.getByRole('button', { name: '10 years' })).first().click()
  const link = currencies.getByRole('link').first(), href = await link.getAttribute('href')
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${href}$`))
})

test('what long means is said on each kind, and bonds follow the maturity of the page', async ({ page }) => {
  for (const [path, words] of [['/currencies/qa-mark', /against the US dollar, short when it falls/], ['/indices/qa-prices', /Long gains when the index rises/], ['/yields/qa-land', /bond prices rise, which is when yields fall/]] as const) {
    await open(page, path)
    await expect(chapter(page, 'positions').getByText(words), path).toBeVisible()
  }
  await open(page, '/yields/qa-land?maturity=5y')
  await expect(anywhere(page, 'positions')).toHaveCount(0)
})

test('a limit, a failure, a refusal and a broken answer keep the page and say what happened', async ({ page }) => {
  await open(page, '/commodities/qa-limit')
  await expect(page.getByText(/More pages like this open in about 4 minutes/)).toHaveCount(1)
  // Nor is a heading left over nothing.
  await expect(page.getByRole('heading', { name: 'Falls of 20% or more' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Change by period' })).toHaveCount(0)
  for (const [slug, name] of [['qa-down', 'Qa down ore'], ['qa-broken', 'Qa broken ore'], ['qa-refused', 'Qa refused ore']]) {
    await open(page, `/commodities/${slug}`)
    await expect(page.getByRole('heading', { level: 1 }), slug).toHaveText(name)
    await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' }), slug).toBeVisible()
  }
  await open(page, '/commodities/qa-partial')
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
  await expect(page.getByText('Futures positions didn’t load')).toBeVisible()
  await expect(page.getByText('Price by delivery month didn’t load')).toBeVisible()
  // It has no price by month to be set beside anything.
  await expect(chapter(page, 'when-others-fall').locator('[data-being-built]')).toHaveCount(1)
  await open(page, '/commodities/qa-corn?currency=KRW')
  await expect(chapter(page, 'study').getByText('No rate in South Korean won')).toBeVisible()
})

test('figures that come after the band bring the choice with them, and those that never come are said not to have loaded', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/commodities/qa-slow', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa slow ore')
  await expect(chapter(page, 'study').locator('[aria-busy="true"]')).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(band(page).getByRole('button', { name: /Price/ })).toBeVisible()
  await page.goto('/commodities/qa-stuck', { waitUntil: 'commit' })
  await expect(chapter(page, 'study').getByText('Qa stuck ore didn’t load').first()).toBeVisible({ timeout: 20_000 })
})

/* What a price by month is of: the answers of the backend itself, and the same under another name where one is late, fails or is of a kind nobody knows. */

const WIDTHS = [1440, 1280, 1024, 768, 390, 360]
/** A font a little wider than the one the site is drawn with: what fits by a hair does not. */
const widened = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})

for (const colorScheme of ['light', 'dark'] as const) test(`each kind of price by month says what it is of, before and after inflation, at every width, ${colorScheme}`, async ({ page }) => {
  test.setTimeout(240_000)
  const seen = troubles(page)
  await page.emulateMedia({ colorScheme })
  await widened(page)
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 })
    for (const slug of ['gasoline', 'palladium', 'lean-hogs']) {
      await open(page, `/commodities/${slug}`)
      await chapter(page, 'study').getByRole('radio', { name: 'After inflation' }).click()
      await expect(chapter(page, 'study')).toContainText(/average of the month(’s daily closes)?, in [A-Z][a-z]{2} \d{4} US\$/)
      expect(await overflow(page), `${slug} ${width}`).toBeLessThanOrEqual(0)
    }
    await open(page, '/commodities/lean-hogs?grade=monthly')
    await expect(chapter(page, 'study').getByText('Hogs in live weight, sold by US producers, cash price', { exact: true })).toBeVisible()
    expect(await overflow(page), `by month ${width}`).toBeLessThanOrEqual(0)
  }
  expect(seen).toEqual([])
})

/** The window at a size, once the page has it: nothing is measured at the one before. */
async function resized(page: Page, width: number, height = 900) {
  await page.setViewportSize({ width, height })
  await page.waitForFunction(([wide, high]) => innerWidth === wide && innerHeight === high, [width, height])
}

const OVERVIEW = ['returns', 'when-others-fall', 'falls']
for (const [path, waits, ids] of [['qa-tardy-month', 'when-others-fall', OVERVIEW], ['qa-late-month', 'when-others-fall', OVERVIEW], ['qa-late-month?grade=monthly', 'when-others-fall', OVERVIEW], ['qa-tardy-month/economy', 'currencies', ['currencies']]] as const) test(`a price by month of the front contract that comes late, alone or after its price, moves nothing at any width, ${path}`, async ({ page }) => {
  test.setTimeout(60_000)
  await widened(page)
  // The blocks that say what the month is of. What has come and is not in its place yet is hidden.
  const tall = async () => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, Math.round((await chapter(page, id).boundingBox())!.height)] as const)))
  const said = page.getByText(/^The monthly price is of the front contract/).filter({ visible: true }), before: Record<string, number>[] = []
  await page.goto(`/commodities/${path}`, { waitUntil: 'commit' })
  await expect(chapter(page, waits).locator('[aria-busy="true"]').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const width of WIDTHS) {
    await resized(page, width)
    before.push(await tall())
  }
  expect(await said.count(), 'it is still on its way at the last width').toBe(0)
  await expect(said.first()).toBeVisible({ timeout: 15_000 })
  await streamed(page)
  for (const [at, width] of WIDTHS.entries()) {
    await resized(page, width)
    const after = await tall()
    for (const id of ids) expect(Math.abs(after[id] - before[at][id]), `${width} ${id} ${before[at][id]} ${after[id]}`).toBeLessThan(2)
  }
})

/**
 * How tall the first chapter is at each width, in one visit: while its price is on its way, and once it is here. Its height is of the
 * style sheet alone, so a window that changes says what a new visit would. Looked at only while it waits (`topsOf`), so a price that
 * comes before the last width fails. `most`: how far the two may be from one another. `each`: what else holds at every width.
 */
async function keepsFirst(page: Page, path: string, sizes: readonly (readonly [width: number, height: number])[], most: number, each?: (at: string) => Promise<void>) {
  const tall = async (waits: boolean) => { const [from, to] = await topsOf(page, ['study', 'falls'], waits, 'study'); return to - from }, kept: number[] = []
  await page.goto(`/commodities/${path}`, { waitUntil: 'commit' })
  for (const [width, height] of sizes) {
    await resized(page, width, height)
    kept.push(await tall(true))
  }
  await tall(false)
  for (const [at, [width, height]] of sizes.entries()) {
    await resized(page, width, height)
    const came = await tall(false)
    expect(Math.abs(came - kept[at]), `${width} by ${height}: ${kept[at]} ${came}`).toBeLessThanOrEqual(most)
    await each?.(`${width} by ${height}`)
  }
}

test('a first chart that comes late has the room it was kept, by month too, in a high window and a low one', async ({ page }) => {
  // Its title is its own name, which is not said again.
  await keepsFirst(page, 'qa-late-metal?grade=monthly', [900, 700].flatMap((height) => WIDTHS.map((width) => [width, height] as const)), 6, async (at) => {
    await expect(chapter(page, 'study').locator('[data-lead-stat]').filter({ visible: true }), at).toHaveText(/since .*, average of the month, in US dollars a tonne$/)
  })
})

// The words under the chart take one line or two, by the unit they end in.
for (const path of ['qa-last-month', 'qa-late-month?grade=monthly', 'qa-late-metal?grade=monthly', 'qa-late-goods?grade=monthly']) test(`what is under a price that comes late stays where it is from a phone to a tablet, ${path}`, async ({ page }) => {
  await keepsFirst(page, path, [390, 450, 480, 500, 530, 552, 560, 640, 767, 768].map((width) => [width, 900] as const), 1)
})

for (const [slug, of] of [['qa-late-hogs', 'before the page knows them'], ['qa-late-goods', 'once the page knows them']] as const) test(`a price by month that comes late has room for the goods it is of, ${of}`, async ({ page }) => {
  const lead = chapter(page, 'study').locator('[data-lead-stat]').filter({ visible: true }), plot = chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })
  await keepsFirst(page, `${slug}?grade=monthly`, [...WIDTHS, 600, 320].map((width) => [width, 900] as const), 6, async (at) => {
    await expect(lead, at).toContainText('Hogs in live weight, sold by US producers, cash price')
    // They take it from the chart, which stands clear of them and is still one.
    const [words, drawn] = [(await lead.boundingBox())!, (await plot.boundingBox())!]
    expect(drawn.y, at).toBeGreaterThanOrEqual(words.y + words.height + 8)
    expect(drawn.height, at).toBeGreaterThan(150)
  })
})

test('a price with no reading has no room for one: its chart is as tall as one by itself', async ({ page }) => {
  await open(page, '/commodities/qa-bare')
  const plot = chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })
  // What the style sheet gives a chart without a pane under it, in a window of this height.
  await resized(page, 1440)
  await expect(chapter(page, 'study').getByText(/^Below the last high/)).toHaveCount(0)
  expect(Math.abs((await plot.boundingBox())!.height - (900 - 27 * 16))).toBeLessThanOrEqual(1)
})

test('a price by month of other goods than the page says which', async ({ page }) => {
  await open(page, '/commodities/lean-hogs?grade=monthly')
  await expect(chapter(page, 'study').locator('[data-lead-stat]').filter({ visible: true })).toContainText('Hogs in live weight, sold by US producers, cash price')
})

test('a word nobody knows, or an answer that fails, is of its own block, and one month so far has a value', async ({ page }) => {
  await open(page, '/commodities/qa-word')
  await expect(chapter(page, 'when-others-fall').getByText(/didn.t load/)).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
  await expect(page.locator('main').getByText(/didn.t load/).filter({ visible: true })).toHaveCount(1)
  await open(page, '/commodities/qa-halved-month')
  await expect(chapter(page, 'when-others-fall').getByText(/didn.t load/)).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
  await open(page, '/commodities/qa-month?grade=monthly')
  await expect(value(page)).toContainText('46.25')
  await expect(page.locator('main').getByText('Only one month').filter({ visible: true })).toHaveCount(1)
})

test('a price by month of less than five years opens on all it has', async ({ page }) => {
  await open(page, '/commodities/lumber?grade=monthly')
  const study = chapter(page, 'study')
  await expect(study.getByRole('radio', { name: 'All', exact: true })).toBeChecked()
  await expect(study.getByRole('radio', { name: '5Y', exact: true })).toHaveCount(0)
  await expect(page.getByText(/Source: Insee, updated on Dec 17, 2026/).filter({ visible: true }).first()).toBeVisible()
})

for (const slug of ['qa-many-early', 'qa-many']) test(`quarters and currencies keep the room of an early estimate, with and without one, at any width, ${slug}`, async ({ page }) => {
  test.setTimeout(60_000)
  const early = slug === 'qa-many-early', widths = [1440, 768, 390, 320], block = chapter(page, 'when-others-fall')
  /** A block that comes late, in one visit: as tall once it is here as its room was, at each width. */
  const keeps = async (path: string, id: string, says: RegExp) => {
    const kept: number[] = [], said = chapter(page, id).getByText(says).filter({ visible: true })
    await page.goto(path, { waitUntil: 'commit' })
    for (const width of widths) {
      await resized(page, width)
      kept.push(await heightOf(page, id, true))
    }
    await expect(said).toHaveCount(1, { timeout: 10_000 })
    for (const [at, width] of widths.entries()) {
      await resized(page, width)
      await expect(said, `${width}`).toHaveCount(1)
      const came = await heightOf(page, id, false)
      expect(Math.abs(came - kept[at]), `${width} ${id} ${kept[at]} ${came}`).toBeLessThan(2)
    }
  }
  await keeps(`/commodities/${slug}`, 'when-others-fall', early ? /^One dot for each quarter, the last with an early estimate\. / : /^One dot for each quarter\. /)
  await block.getByText('Table', { exact: true }).click()
  for (const width of widths) {
    await resized(page, width)
    await expect(block.getByRole('row', { name: early ? /^Q3 2026, early estimate/ : /^Q3 2026 / }), `${width}`).toBeVisible()
    await expect(block.getByRole('row', { name: /early estimate/ }), `${width}`).toHaveCount(early ? 1 : 0)
  }
  await keeps(`/commodities/${slug}/economy`, 'currencies', early ? /to Nov 2026, early estimate\. / : /to Nov 2026\. /)
  for (const width of widths) {
    await resized(page, width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0)
  }
})

for (const width of [390, 1440]) test(`quarters and many currencies that come late take the room that was kept for them, ${width} wide`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/commodities/qa-many', { waitUntil: 'commit' })
  const quarters = await heightOf(page, 'when-others-fall', true)
  await expect(chapter(page, 'when-others-fall').getByText('Qa World Shares ETF, return').first()).toBeVisible({ timeout: 10_000 })
  await expect.poll(async () => Math.abs(await heightOf(page, 'when-others-fall', false) - quarters) / quarters).toBeLessThan(0.06)
  // Among so many small dots the ones above the level are full, and the others a thinner ring.
  const look = (open: boolean) => chapter(page, 'when-others-fall').locator(`circle[data-quiet][data-open="${open}"]`).first().evaluate((dot) => { const { fill, stroke } = getComputedStyle(dot); return { fill, stroke } })
  const [full, ring] = [await look(false), await look(true)]
  expect([ring.fill, full.fill === ring.fill, full.fill === ring.stroke]).toEqual(['rgba(0, 0, 0, 0)', false, false])
  await page.goto('/commodities/qa-many/economy', { waitUntil: 'commit' })
  const block = chapter(page, 'currencies'), kept = await heightOf(page, 'currencies', true)
  await expect(block.getByText(/The ranges and the luck count all 27 that were compared/)).toBeVisible({ timeout: 10_000 })
  await expect.poll(async () => Math.abs(await heightOf(page, 'currencies', false) - kept) / kept).toBeLessThan(0.06)
  // The rest waits behind one button, the strongest first.
  await expect(block.getByRole('link')).toHaveCount(width < 768 ? 5 : 8)
  await block.getByRole('button', { name: 'Show all 27' }).click()
  await expect(block.getByRole('link')).toHaveCount(27)
})

test('one the backend lists and has no figure of waits, and one nobody has is no page', async ({ page }) => {
  for (const [path, name] of [['/commodities/qa-new', 'Qa new ore'], ['/commodities/crude-oil', 'Crude oil']]) {
    await open(page, path)
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(name)
    await expect(waiting(page).first(), path).toBeVisible()
  }
  expect((await page.goto('/commodities/qa-nobody'))!.status()).toBe(404)
})

test('without JavaScript the page has its name, its price and its positions', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage()
  await page.goto('/commodities/qa-oil')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa oil')
  await expect(value(page)).toContainText(two(priceOn(OIL, 'front', LAST)!))
  await expect(anywhere(page, 'positions').getByText('Producers and users').first()).toBeAttached()
  await context.close()
})

test('the search finds a commodity by its name, and does not say that it is being built', async ({ page }) => {
  await open(page, '/countries')
  await page.getByRole('combobox').first().fill('Qa corn')
  const row = page.getByRole('option').filter({ hasText: 'Qa corn' }).first()
  await expect(row).not.toContainText('Being built')
  await row.click()
  await expect(page).toHaveURL(/\/commodities\/qa-corn$/)
})

test('nothing runs over the edge of the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  for (const path of ['/commodities/qa-oil', '/commodities/qa-corn?currency=EUR', '/commodities/qa-coal', '/commodities/qa-oil/economy', '/commodities/qa-gas?grade=front_europe&currency=EUR', '/yields/qa-land', '/currencies/qa-mark']) { await open(page, path); expect(await overflow(page), path).toBeLessThanOrEqual(0) }
})

/* ---------- The other views of its two blocks ---------- */

const own = (falls: Locator) => falls.getByRole('radio', { name: 'Falls of the price' }).click()
const traded = (periods: Locator) => periods.getByRole('radio', { name: 'As traded' }).click()

test('the falls of the price itself and its changes as traded are one press away, before and after inflation', async ({ page }) => {
  test.setTimeout(90_000)
  await open(page, '/commodities/qa-oil')
  const falls = chapter(page, 'falls'), periods = chapter(page, 'returns')
  await expect(falls.getByRole('radio', { name: 'After inflation' })).toHaveCount(0)
  await own(falls)
  await expect(falls.getByText('Qa light oil, average of the month, Jan 1982 to Nov 2026')).toBeVisible()
  await expect(falls.getByText('Prices in 6 of 7 falls since 1970')).toHaveCount(0)
  await expect(falls.getByRole('slider', { name: 'Below the last high' })).toBeVisible()
  await falls.getByRole('radio', { name: 'From the peak' }).click()
  await expect(falls.getByRole('slider', { name: /counted from each peak/ })).toBeVisible()
  const deepest = falls.getByRole('list', { name: 'Deepest falls' }).getByRole('button').first()
  await deepest.focus()
  await page.keyboard.press('Enter')
  await expect(deepest).toHaveAttribute('aria-pressed', 'true')
  await falls.getByRole('radio', { name: 'After inflation' }).click()
  await expect(falls.getByText(/after Qa inflation, Jan 1990 to Oct 2026/)).toBeVisible()
  await expect(falls.getByRole('slider', { name: 'Below the last high, after inflation', exact: true })).toBeVisible()
  await expect(falls.getByRole('list', { name: 'Deepest falls' }).getByRole('button').first()).toBeVisible()
  await traded(periods)
  await expect(periods.getByText('1 week', { exact: true })).toBeVisible()
  await expect(periods.getByText(/^These changes include the step between two contracts, which nobody earns/)).toBeVisible()
  await periods.getByRole('radio', { name: 'After inflation' }).click()
  await expect(periods.getByText(/after Qa inflation, to Oct 2026/)).toBeVisible()
  await expect(periods.getByText(/which nobody earns/)).toHaveCount(0)
  await expect(periods.getByText('1 week', { exact: true })).toHaveCount(0)
  // One whose backend sends no line lists them.
  await open(page, '/commodities/qa-corn')
  await own(falls)
  await falls.getByRole('radio', { name: 'After inflation' }).click()
  await expect(falls.getByRole('slider')).toHaveCount(0)
  await expect(falls.getByRole('list', { name: 'Deepest falls' }).getByRole('button').first()).toBeVisible()
  await open(page, '/commodities/qa-cacao')
  await own(falls)
  await falls.getByRole('radio', { name: 'After inflation' }).click()
  await expect(falls.getByText('There is no current index of consumer prices to compare this price with.')).toBeVisible()
  await open(page, '/commodities/qa-gold')
  await traded(periods)
  await expect(periods.getByText(/No change since the day before, over 1 week or over 1 month: the front contract is unknown/)).toBeVisible()
  await expect(periods.getByText('Contract not known')).toHaveCount(2)
  await open(page, '/commodities/qa-gas')
  await traded(periods)
  await expect(periods.getByText(/^Changes over more than a month include the step between two contracts, which nobody earns\.$/)).toBeVisible()
  await open(page, '/commodities/qa-month?grade=monthly')
  await traded(periods)
  await expect(page.locator('main').getByText('Only one month').filter({ visible: true })).toHaveCount(2)
})

test('a blank in the falls says all its months and why, and one line says it under the drawing', async ({ page }) => {
  await open(page, '/commodities/qa-metal')
  const falls = chapter(page, 'falls'), plot = falls.getByRole('slider', { name: 'Below the last high, after inflation', exact: true }), tall = async () => Math.round((await falls.boundingBox())!.height)
  await own(falls)
  await falls.getByRole('radio', { name: 'After inflation' }).click()
  await expect(falls.getByText('Blank: no price index or not in the five deepest falls', { exact: true })).toBeVisible()
  await plot.scrollIntoViewIfNeeded()
  /** The place of a month in the drawing, whose numbers stand at its right. */
  const from = Date.UTC(1990, 0, 1), to = Date.UTC(2026, 9, 1), box = (await plot.locator('svg rect').last().boundingBox())!
  const over = async (year: number, month: number) => { await page.mouse.move(box.x + ((Date.UTC(year, month - 1, 15) - from) / (to - from)) * box.width, box.y + box.height / 2) }
  const reading = plot.locator('[data-chart-reading]')
  // In its middle, beside a fall, and before the first one.
  for (const [year, month, months] of [[1992, 9, 'Jun 1991 to Feb 1994'], [1991, 7, 'Jun 1991 to Feb 1994'], [1990, 3, 'Jan 1990 to Jun 1990']] as const) {
    await over(year, month)
    await expect(reading).toHaveText(`${months}Not in the five deepest falls`)
    await expect(plot).toHaveAttribute('aria-valuetext', `${months}: Not in the five deepest falls`)
  }
  await over(2000, 6)
  await expect(reading).toContainText('%')
  await expect(plot).toHaveAttribute('aria-valuetext', /^(May|Jun|Jul) 2000: \u2212/)
  // The arrow keys stop once at each.
  await plot.focus()
  await page.keyboard.press('Home')
  await expect(plot).toHaveAttribute('aria-valuetext', /^Jan 1990 to Jun 1990:/)
  await page.keyboard.press('ArrowRight')
  await expect(plot).toHaveAttribute('aria-valuetext', /^Jul 1990: 0/)
  // The line takes its room from the drawing.
  for (const width of [1440, 360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await overflow(page), `${width} wide`).toBeLessThanOrEqual(0)
    const real = await tall()
    await falls.getByText('Blank:', { exact: false }).evaluate((line) => { line.style.display = 'none' })
    expect(await tall(), `${width} wide`).toBe(real)
    await falls.getByText('Blank:', { exact: false }).evaluate((line) => { line.style.display = '' })
  }
})

test('each kind of price by month says of what goods it is in both of its other views, at every width', async ({ page }) => {
  test.setTimeout(120_000)
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 })
    for (const [slug, goods, step] of [['gasoline', 'US gasoline, RBOB (NYMEX), front futures contract, average of the month’s daily closes', true], ['palladium', 'Palladium (NYMEX), front futures contract, average of the month', true], ['lean-hogs', 'Hogs in live weight, sold by US producers, cash price, average of the month', false]] as const) {
      await open(page, `/commodities/${slug}`)
      const falls = chapter(page, 'falls'), periods = chapter(page, 'returns')
      await own(falls)
      await expect(falls.getByText(goods).first(), `${slug} ${width}`).toBeVisible()
      await expect(falls.getByText('Falls can include the step between two contracts, which nobody earns.')).toHaveCount(step ? 1 : 0)
      await periods.getByRole('radio', { name: 'After inflation' }).click()
      await expect(periods.getByText(step ? /As traded follows daily contracts and this follows monthly averages/ : /As traded follows futures, and this another price by month/)).toBeVisible()
      expect(await overflow(page), `${slug} ${width}`).toBeLessThanOrEqual(0)
    }
  }
})

for (const width of [1440, 768, 360]) test(`a price by month that is late holds back its own views only, and moves nothing when it comes, ${width} wide`, async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width, height: 900 })
  const periods = chapter(page, 'returns'), falls = chapter(page, 'falls'), tall = async (block: Locator) => (await block.boundingBox())!.height
  // As many falls as the room holds, and two alone.
  for (const [slug, listed] of [['qa-many', 5], ['qa-many-two', 2]] as const) {
    await page.goto(`/commodities/${slug}`, { waitUntil: 'commit' })
    // A press before the page listens is lost: it is made until it is heard.
    await expect(async () => { await own(falls); await expect(falls.getByRole('radio', { name: 'After inflation' })).toBeVisible({ timeout: 500 }) }).toPass({ timeout: 10_000 })
    await traded(periods)
    await expect(periods.getByText('1 week', { exact: true })).toBeVisible()
    await expect(falls.locator('[aria-busy="true"]'), slug).toHaveCount(1)
    const before = [await tall(falls), await tall(periods)]
    await expect(falls.getByRole('list', { name: 'Deepest falls' }).getByRole('listitem').filter({ visible: true }), slug).toHaveCount(listed, { timeout: 10_000 })
    await streamed(page)
    for (const [at, block] of [falls, periods].entries()) expect(Math.abs(await tall(block) - before[at]), `${slug} ${at}`).toBeLessThan(2)
  }
  // Listed without a drawing they leave no room for one, and nor does a price without falls in percent.
  await open(page, '/commodities/qa-corn')
  await own(falls)
  await falls.getByRole('radio', { name: 'After inflation' }).click()
  const list = (await falls.getByRole('list', { name: 'Deepest falls' }).boundingBox())!, block = (await falls.boundingBox())!
  expect(block.y + block.height - list.y - list.height).toBeLessThan(120)
  await open(page, '/commodities/qa-many-none')
  await own(falls)
  await expect(falls).toContainText('its falls have no percentage')
  expect(await tall(falls)).toBeLessThan(420)
})

for (const path of ['/commodities/qa-many', '/commodities/qa-late-corn', '/central-banks/qa-calm', '/indices/qa-small', '/indices/qa-late-paid', '/countries/qa-south', '/yields/qa-coast']) test(`the falls and the changes that come after the page hardly push it down at any width, in letters a little narrower or wider, ${path}`, async ({ page }) => {
  test.setTimeout(60_000)
  const widths = [320, 344, 360, 375, 380, 390, 412, 430, 744, 768, 850, 900, 960, 1024, 1440], ids = ['falls', 'returns'], kept: number[][] = []
  const tall = (waits: boolean) => page.waitForFunction(({ ids, waits }) => {
    const blocks = ids.map((id) => [...document.querySelectorAll<HTMLElement>(`[data-research-chapter="${id}"]`)].find((one) => one.getClientRects().length > 0))
    return document.fonts.status === 'loaded' && blocks.every((one) => one && (one.querySelector('[aria-busy="true"]') !== null) === waits) && blocks.map((one) => one!.getBoundingClientRect().height)
  }, { ids, waits }, { timeout: 10_000 }).then((seen) => seen.jsonValue() as Promise<number[]>)
  await resized(page, widths[0])
  await page.goto(path, { waitUntil: 'commit' })
  await tall(true)
  for (const width of widths) { await resized(page, width); kept.push(await tall(true)) }
  await tall(false)
  await streamed(page)
  const off: string[] = []
  // Two browsers do not draw a line of text as wide as each other: no height may hang on one that only just fits.
  for (const spacing of [-0.1, 0, 0.1]) {
    await page.addStyleTag({ content: `[data-research-chapter] * { letter-spacing: ${spacing}px !important; }` })
    for (const [at, width] of widths.entries()) {
      await resized(page, width)
      for (const [which, height] of (await tall(false)).entries()) if (height - kept[at][which] > 24) off.push(`${ids[which]}, ${width} wide, letters ${spacing}px apart: ${Math.round(height - kept[at][which])}px`)
    }
  }
  expect(off).toEqual([])
})

test('on a phone a bar on both sides of zero has the width of its column, and its figure stands over it', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const address of ['/central-banks/qa-reserve', '/commodities/qa-oil', '/indices/qa-swings']) {
      await open(page, address)
      for (const id of ['falls', 'returns']) {
        const drawn = await chapter(page, id).locator('[data-two-sided]').evaluateAll((cells) => cells.map((cell) => {
          const [column, bar, figure] = [cell, cell.querySelector('i')!, cell.querySelector('b')!].map((part) => part.getBoundingClientRect())
          return { column: column.width, left: bar.left - column.left, right: bar.right - column.left, over: figure.bottom <= bar.top + 1, inside: figure.right <= column.right + 1 }
        }))
        expect(drawn.length, `${address} ${id}`).toBeGreaterThan(1)
        expect(drawn.every(({ over, inside }) => over && inside), `${address} ${id} ${width}`).toBe(true)
        // The furthest on each side together fill it.
        expect(Math.max(...drawn.map(({ right }) => right)) - Math.min(...drawn.map(({ left }) => left)), `${address} ${id} ${width}`).toBeGreaterThan(drawn[0].column * 0.95)
      }
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    }
  }
})

test('a late price without a line by month stops offering it, and says so to a reader who chose it', async ({ page, request }) => {
  await page.goto('/commodities/qa-tardy-ore', { waitUntil: 'commit' })
  const periods = chapter(page, 'returns'), falls = chapter(page, 'falls'), monthly = (block: Locator) => block.getByRole('radio', { name: 'After inflation' })
  await expect(async () => { await monthly(periods).click({ timeout: 500 }); await expect(monthly(periods)).toBeChecked({ timeout: 300 }) }).toPass({ timeout: 4_000 })
  const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`
  expect((await (await request.post(`${stub}/__qa/held?instrument=commodity:qa-tardy-ore`)).json()).released, 'its price was still on its way').toBe(1)
  await expect(periods.getByText('This price has no monthly figures.')).toBeVisible({ timeout: 10_000 })
  await expect(periods.getByText('Being built')).toHaveCount(0)
  await own(falls)
  // One kind of price is no choice: the falls as traded stand alone.
  await expect(falls.getByRole('radio', { name: 'Falls of the price' })).toBeChecked()
  await expect(monthly(falls)).toHaveCount(0)
  // Left, it is not offered again.
  await periods.getByRole('radio', { name: 'Yearly' }).click()
  await expect(monthly(periods)).toHaveCount(0)
})

test('a view that fails is said where it is asked for, and costs the others nothing', async ({ page }) => {
  await open(page, '/commodities/qa-halved')
  const periods = chapter(page, 'returns'), falls = chapter(page, 'falls')
  await traded(periods)
  await expect(periods.getByText('1 week', { exact: true })).toBeVisible()
  await periods.getByRole('radio', { name: 'After inflation' }).click()
  await expect(periods.getByText(/Change after inflation didn.t load/)).toBeVisible()
  await traded(periods)
  await expect(periods.getByText('1 week', { exact: true })).toBeVisible()
  await own(falls)
  await expect(falls.getByText(/Deepest falls didn.t load/)).toBeVisible()
})

test('the switches of the falls stand together at the left on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 })
  await open(page, '/commodities/qa-oil')
  const falls = chapter(page, 'falls'), left = await falls.evaluate((block) => block.getBoundingClientRect().left)
  await own(falls)
  for (const name of ['Falls of the price', 'As traded', 'From the peak']) {
    const group = falls.getByRole('radiogroup').filter({ has: page.getByRole('radio', { name }) })
    expect((await group.boundingBox())!.x - left, name).toBeLessThan(24)
  }
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})
