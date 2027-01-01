import { expect, test, type Page } from '@playwright/test'

/** Lines read in another money whose exchange rates come from another source since a day, on every kind of page (e2e/fixtures/instrument-rate-breaks.mjs). One that comes late moves nothing: `parts-and-bonds.spec.ts`. */

const NOTE = 'Exchange rate from another source since Sep 16, 2026.', ACROSS = 'with exchange rates from two sources'
/** Each page with how many charts have the day in them, and the same address in its own money, which has nothing of it. */
const PAGES: [path: string, marks: number, own: string][] = [
  ['/countries/qa-two-rates?currency=USD', 1, '/countries/qa-two-rates'],
  ['/crypto/qa-two-rates?currency=EUR', 1, '/crypto/qa-two-rates'],
  ['/commodities/qa-two-rates?currency=EUR', 1, '/commodities/qa-two-rates'],
  ['/stocks/QAFTR?currency=EUR', 1, '/stocks/QAFTR'],
]
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})
const WIDTHS = [1440, 1024, 768, 390, 320]
const marksIn = (page: Page) => page.locator('svg').filter({ visible: true }).locator('line[data-apart]')

for (const [path, marks, own] of PAGES) {
  test(`${path} marks the day, says since when, and fits at every width`, async ({ page }) => {
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await wider(page)
    expect((await page.goto(path))!.status()).toBe(200)
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
    const main = page.getByRole('main')
    await expect(marksIn(page)).toHaveCount(marks)
    await expect(main).not.toContainText(/didn[’']t load/)
    await expect(main.getByText(NOTE).filter({ visible: true })).toHaveCount(marks)
    await expect(main).toContainText(ACROSS)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width} wide`).toBeLessThanOrEqual(0)
      const out = await main.getByText(/another source|two sources/).filter({ visible: true }).evaluateAll((all) => all.filter((one) => { const { left, right } = one.getBoundingClientRect(); return left < 0 || right > innerWidth }).map((one) => one.textContent))
      expect(out, `${width} wide`).toEqual([])
    }
    await page.goto(own)
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
    await expect(marksIn(page)).toHaveCount(0)
    await expect(main).not.toContainText(/another source|two sources/)
    expect(seen).toEqual([])
  })
}

test.describe('with a finger too', () => {
test.use({ hasTouch: true })
test('the first day at the other rate is read with the keyboard, the pointer and a finger', async ({ page }) => {
  await page.goto('/crypto/qa-two-rates?currency=EUR')
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  const study = page.locator('[data-research-chapter="study"]').filter({ visible: true }), days = study.getByRole('slider').first()
  // Over all its years a finger covers weeks.
  await study.getByRole('radio', { name: '1Y', exact: true }).click()
  const at = async () => (await days.getAttribute('aria-valuetext'))!
  await days.focus()
  await page.keyboard.press('End')
  for (let step = 0; step < 120 && !/Sep 16, 2026/.test(await at()); step++) await page.keyboard.press('ArrowLeft')
  expect(await at()).toMatch(/Sep 16, 2026.*, exchange rate from another source$/)
  await page.keyboard.press('ArrowLeft')
  expect(await at()).not.toMatch(/another source/)
  for (const read of [(x: number, y: number) => page.mouse.move(x, y), (x: number, y: number) => page.touchscreen.tap(x, y)]) {
    await page.keyboard.press('End')
    await expect(days).not.toHaveAttribute('aria-valuetext', /another source/)
    const mark = (await study.locator('svg line[data-apart]').boundingBox())!
    await read(mark.x, mark.y + mark.height / 2)
    await expect(days).toHaveAttribute('aria-valuetext', /Sep 16, 2026.*another source/)
    // The sentence of the reading, and not the note under the chart.
    await expect(study.getByText('Exchange rate from another source', { exact: true })).toBeVisible()
  }
})
})

test('where a return came from says it under its parts', async ({ page }) => {
  await page.goto('/countries/qa-two-rates?currency=USD')
  await expect(page.locator('[data-research-chapter="sources"]').filter({ visible: true })).toContainText('Exchange rates from two sources.')
})

for (const width of [1440, 390]) {
  test(`the markets of all countries say it once under the table, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/countries?columns=market&currency=SEK')
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
    const said = 'Some changes over 1M, 1Y and 5Y have exchange rates from two sources.', main = page.getByRole('main')
    await expect(main.getByText(said)).toHaveCount(1)
    const rows = main.getByRole('table', { name: /^Stock markets/ }).filter({ visible: true }).getByRole('row')
    await expect(rows.filter({ hasText: 'Qa Hungary' })).toHaveCount(1)
    await expect(rows.filter({ hasText: /two sources/ })).toHaveCount(0)
    // A name is as tall as in a money without the words.
    const tall = async () => (await rows.filter({ hasText: 'Qa Hungary' }).boundingBox())!.height, height = await tall()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    // On the map the change keeps its period.
    const country = page.locator('[data-country="hungary"]').filter({ visible: true })
    await expect(country).toHaveAttribute('aria-label', /1 year.*, with exchange rates from two sources/)
    await expect(page.locator('[data-country="iceland"]').filter({ visible: true })).not.toHaveAttribute('aria-label', /two sources/)
    await country.focus()
    await expect(page.getByText('From two sources', { exact: true })).toBeVisible()
    await page.goto('/countries?columns=market&currency=EUR')
    await expect(main.getByText(/^Changes in euros/)).toBeVisible()
    await expect(main).not.toContainText(/two sources/)
    expect(await tall()).toBe(height)
  })
}

test('the funds that hold a coin say it once under them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('/crypto/qa-two-rates-funds/funds-companies?currency=EUR')
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  await expect(page.getByRole('main').getByText(/two sources/).filter({ visible: true })).toHaveCount(1)
  await expect(page.getByRole('main')).toContainText('Changes over 1 year have exchange rates from two sources.')
})

test('a shorter range that starts after the day has neither the mark nor the note', async ({ page }) => {
  await page.goto('/crypto/qa-two-rates?currency=EUR')
  const study = page.locator('[data-research-chapter="study"]').filter({ visible: true })
  await expect(study.locator('line[data-apart]')).toHaveCount(1)
  await study.getByRole('radio', { name: '1M', exact: true }).or(study.getByRole('button', { name: '1M', exact: true })).first().click()
  await expect(study.locator('line[data-apart]')).toHaveCount(0)
  await expect(study).not.toContainText(/another source|two sources/)
})

test('the year that goes over the day says so in its reading', async ({ page }) => {
  await page.goto('/stocks/QAFTR/exposure?currency=EUR')
  const years = page.getByRole('slider').filter({ visible: true }).and(page.locator('[aria-valuetext*="Exchange rate"]')).first()
  await expect(years).toHaveAttribute('aria-valuetext', new RegExp(`^2026, to .+, ${ACROSS}: `))
  // The chart can be drawn a moment before it hears a key.
  await expect(async () => {
    await years.press('End')
    await years.press('ArrowLeft')
    await expect(years).toHaveAttribute('aria-valuetext', /^2025: /, { timeout: 300 })
  }).toPass()
})

test('the change of a commodity by period says it once under its bars', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/commodities/qa-two-rates?currency=EUR')
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
    const periods = page.locator('[data-research-chapter="returns"]').filter({ visible: true })
    await periods.getByRole('radio', { name: 'As traded' }).click()
    await expect(periods.getByText(/Exchange rates from two sources\.$/).filter({ visible: true })).toHaveCount(1)
    await expect(periods.getByText(/two sources/).filter({ visible: true })).toHaveCount(1)
  }
})

for (const [slug, notes] of [['qa-two-rates-late', 1], ['qa-one-rate-late', 0]] as const) for (const width of [1440, 768, 430, 390, 360, 320]) {
  test(`the change by period of ${slug} keeps the room of its place when it comes late, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await wider(page)
    await page.goto(`/commodities/${slug}?currency=EUR`, { waitUntil: 'commit' })
    const periods = page.locator('[data-research-chapter="returns"]').filter({ visible: true }), tall = async () => (await periods.boundingBox())!.height
    // A press before the page listens is lost: it is made until it is heard.
    await expect(async () => { const one = periods.getByRole('radio', { name: 'As traded' }); await one.click(); await expect(one).toBeChecked({ timeout: 500 }) }).toPass({ timeout: 8_000 })
    await expect(periods.locator('[aria-busy="true"]')).toHaveCount(1)
    await page.evaluate(() => document.fonts.ready)
    const before = await tall()
    await expect(periods.getByText(/over more than a month/).filter({ visible: true })).toHaveCount(1, { timeout: 15_000 })
    await expect(periods.getByText(/two sources/).filter({ visible: true })).toHaveCount(notes)
    expect(Math.abs(await tall() - before)).toBeLessThanOrEqual(1)
  })
}
