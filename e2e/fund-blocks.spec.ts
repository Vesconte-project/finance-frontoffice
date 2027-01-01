import { expect, test, type Page } from './fixtures/test'
import { streamed } from './fixtures/streaming'

/**
 * The blocks of a fund's page that come when the reader gets to them: its candles, its expanded chart and its technicals, from one
 * answer, and what is known of it besides its list. QAFLC has no P/E, event or filing of its own in the made-up answers, so those of
 * a company stand in for them; QAFILED has filings.
 */
const button = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true })
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
/** What the page asks the site's own route of funds for, from now on. */
function partsOf(page: Page) {
  const asked: string[] = []
  page.on('request', (request) => { const [, part] = /\/api\/funds\/[^/]+\/([a-z]+)/.exec(request.url()) ?? []; if (part) asked.push(part) })
  return asked
}
/** The whole page, as a reader goes down it. */
async function readToTheEnd(page: Page) {
  for (let at = 0; at < await page.evaluate(() => document.body.scrollHeight); at += 500) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), at)
    await page.waitForTimeout(60)
  }
  await expect(page.locator('main [data-instrument-panel="loading"]:visible')).toHaveCount(0)
}
const standIn = (page: Page, part: string) => page.route(`**/api/funds/QAFLC/${part}*`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace('QAFLC', 'QAS') }) }))

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`a fund opens without its bars, and its candles, expanded chart and technicals share one answer (${width} wide)`, async ({ page }) => {
    const asked = partsOf(page), errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height })
    await page.goto('/funds/QAFLC')
    await streamed(page)
    await page.waitForLoadState('networkidle')
    expect(asked).toEqual([])
    await button(page, 'Show candles').press('Enter')
    await button(page, 'Show line').press('Enter')
    // Back at the line, the keyboard is where it was.
    await expect(button(page, 'Show candles')).toBeFocused()
    await button(page, 'Expand chart').press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(button(page, 'Expand chart')).toBeFocused()
    await readToTheEnd(page)
    await expect(chapter(page, 'signals')).toContainText('Averages')
    expect(asked.filter((part) => part === 'bars')).toHaveLength(1)
    expect([...new Set(asked)].sort()).toEqual(['atlas', 'bars', 'events', 'multiple'])
    expect(asked).toHaveLength(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })
}

test('without the bars the line stays, and the reader can ask for them again', async ({ page }) => {
  let broken = true
  await page.route('**/api/funds/QAFLC/bars*', (route) => (broken ? route.fulfill({ status: 502, json: { error: 'backend_unavailable' } }) : route.continue()))
  await page.goto('/funds/QAFLC')
  const growth = page.getByRole('main').locator('svg[role="img"], [role="img"]').first()
  await expect(growth).toBeVisible()
  await expect(async () => { await button(page, 'Show candles').click(); await expect(button(page, 'Try again').first()).toBeVisible({ timeout: 1_000 }) }).toPass()
  await expect(growth).toBeVisible()
  broken = false
  await button(page, 'Try again').first().click()
  await expect(button(page, 'Show line')).toBeVisible()
})

test('a last year without the whole history is not opened as if it were whole: the line stays, and the reader can ask again', async ({ page }) => {
  let broken = true
  await page.route('**/api/funds/QAFLC/bars*', async (route) => {
    const response = await route.fetch(), bars = await response.json()
    await route.fulfill({ response, json: broken ? { ...bars, full: { ...bars.full, status: 'error', rows: [] } } : bars })
  })
  await page.goto('/funds/QAFLC')
  await streamed(page)
  for (const name of ['Show candles', 'Expand chart']) {
    await button(page, name).press('Enter')
    await expect(button(page, 'Try again').first()).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('main').getByText(/since 20\d\d, with payouts/).first()).toBeVisible()
    await expect(button(page, name)).toBeVisible()
  }
  broken = false
  await button(page, 'Try again').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('a block that does not come says so and comes when asked again, and the others are there', async ({ page }) => {
  let broken = true
  await standIn(page, 'events')
  await page.route('**/api/funds/QAFLC/events*', (route) => (broken ? route.fulfill({ status: 502, json: { error: 'backend_unavailable' } }) : route.fallback()))
  await page.goto('/funds/QAFLC')
  await streamed(page)
  await readToTheEnd(page)
  const events = page.locator('[data-fund-part="events"]')
  await expect(events.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(chapter(page, 'related-companies')).toBeVisible()
  broken = false
  await events.getByRole('button', { name: 'Try again' }).click()
  await expect(chapter(page, 'documents')).toBeVisible()
})

test('a fund has its P/E and its events on the Overview, and its payout dates on Income', async ({ page }) => {
  for (const part of ['multiple', 'events']) await standIn(page, part)
  await page.goto('/funds/QAFLC')
  await streamed(page)
  await readToTheEnd(page)
  // The day of today's figure stands beside it.
  await expect(chapter(page, 'multiples')).toContainText(/P\/E today · as of [A-Z][a-z]{2} \d+, \d{4}/)
  await expect(chapter(page, 'events')).toBeVisible()
  await expect(chapter(page, 'documents')).toBeVisible()
  await expect(chapter(page, 'events').getByText(/dividend/i)).toHaveCount(0)
  await page.goto('/funds/QAFLC/income')
  await streamed(page)
  await readToTheEnd(page)
  await expect(chapter(page, 'payout-dates')).toBeVisible()
  await expect(chapter(page, 'documents')).toHaveCount(0)
})

test('a fund’s filings are the last block of its Overview, and a link to them arrives there', async ({ page }) => {
  await page.goto('/funds/QAFILED#documents')
  await expect(chapter(page, 'documents').getByRole('heading', { level: 2 })).toBeInViewport({ timeout: 15_000 })
  await expect(chapter(page, 'documents').getByRole('link').first()).toHaveAttribute('href', /sec\.gov/)
  expect(await page.locator('main [data-research-chapter]:visible').last().getAttribute('data-research-chapter')).toBe('documents')
})

test('a fund can be kept and taken to a spreadsheet, as a company can', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const code of ['QAFLC', 'QAFUND']) {
    await page.goto(`/funds/${code}`)
    await expect(page.getByRole('button', { name: /watchlist/i }).or(page.getByRole('link', { name: /watchlist/i })).filter({ visible: true }).first()).toBeVisible()
    const trigger = page.getByRole('button', { name: `Export ${code} data as CSV` }).filter({ visible: true }), dialog = page.getByRole('dialog', { name: `Export ${code} to a spreadsheet` })
    await expect(async () => { await trigger.click(); await expect(dialog).toBeVisible({ timeout: 1_000 }) }).toPass()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  }
})

test('a fund quoted in pence is read in pounds: its candles, its expanded chart and its technicals', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/funds/QAFGB')
  await streamed(page)
  await button(page, 'Show candles').press('Enter')
  const growth = chapter(page, 'study')
  await expect(growth).toContainText('£80.00')
  await expect(growth).not.toContainText(/£[\d,]{4,}|7,500|GBp/)
  await button(page, 'Show line').press('Enter')
  await button(page, 'Expand chart').press('Enter')
  await expect(page.getByRole('dialog')).toContainText('C £75.00')
  await expect(page.getByRole('dialog')).not.toContainText(/£[\d,]{4,}|7,500|GBp/)
  await page.keyboard.press('Escape')
  await readToTheEnd(page)
  await expect(chapter(page, 'signals')).toContainText('£75.00')
  await expect(chapter(page, 'signals')).not.toContainText(/£[\d,]{4,}|7,500|GBp/)
  await expect(page.getByRole('main')).not.toContainText('GBp')
  // In another currency the bars are the converted ones; the technicals stay as quoted.
  await page.goto('/funds/QAFGB?currency=EUR')
  await streamed(page)
  await button(page, 'Show candles').press('Enter')
  await expect(growth).toContainText(/€\d{2,3}\.\d{2}/)
  await expect(growth).not.toContainText(/€[\d,]{4,}/)
  await readToTheEnd(page)
  await expect(chapter(page, 'signals')).toContainText('£75.00')
})
