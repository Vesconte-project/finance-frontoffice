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
  }
})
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
