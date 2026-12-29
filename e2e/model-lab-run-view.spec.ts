import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { pageLength } from './fixtures/page-length'
import { streamed } from './fixtures/streaming'

/*
 * ENG-1724: on a finished run a reader changes the comparison, the currency and what idle money earns.
 * Every choice is in the address, nothing is sent to run again, and the official result stays on the
 * page, named, whatever is chosen. On the synthetic runs of `lib/model-lab/fixtures/run-view.ts`.
 */
const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const BEAT = `/lab/runs/${fixtureId('test:one-1')}`
const RISE = `/lab/runs/${fixtureId('test:one-3')}`

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, path: string, state = '', onTab = false) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(`role=investor;detail=v2;${state}`), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
  await expect(page.locator(onTab ? '[data-other-falls]' : '[data-job-measure]')).toBeVisible()
}

const choices = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)
const row = (page: Page, id: string) => page.getByRole('row').filter({ has: page.locator(`[data-comparison="${id}"]`) })
/** The comparisons stand behind one line. */
const compare = (page: Page) => page.getByRole('button', { name: /^Compared with/ }).press('Enter')
const official = (page: Page) => page.locator('[data-official-line]')
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('the currency, idle money and one more comparison, by keyboard, with the official result beside them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const written: string[] = []
  page.on('request', (r) => { if (r.method() !== 'GET' && r.url().includes('/model-lab/')) written.push(r.url()) })
  await open(page, RISE)
  await expect(page.locator('[data-plain-result]')).toContainText('Of every 100 days with a stock held')
  await expect(page.locator('[data-view-money]')).toHaveText('In US dollars. Idle money earns no interest.')
  await expect(official(page)).toHaveCount(0)
  // The run, then its official comparison, then the others, and cash last.
  expect(await page.locator('[data-comparison]').evaluateAll((els) => els.map((e) => e.getAttribute('data-comparison')))).toEqual(['run', 'SPY', 'QQQ', 'VTI', 'IWM', 'cash'])
  await compare(page)
  await expect(row(page, 'SPY')).toContainText('Official comparison')
  const before = await page.locator('[data-job-measure]').innerText()

  // The currency.
  await page.getByRole('button', { name: 'Currency: USD' }).press('Enter')
  await page.locator('[data-currency-option="EUR"]').press('Enter')
  await expect(page.locator('[data-view-money]')).toContainText('In euros.')
  await expect(official(page)).toHaveText(`Official result: ${before}, in US dollars, without interest.`)
  await expect(page.locator('[data-report-cards] ~ [data-official-note]')).toContainText('Costs and checks show the official figures')

  // The rate of my bank: a comma is read, a word is refused beside the field.
  const idle = page.locator('[data-idle-money]')
  await idle.press('Enter')
  const field = page.getByLabel('The rate of my bank, in percent a year')
  await field.fill('two')
  await field.press('Enter')
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Type a number from −5 to 200, such as 1.5.')
  await field.fill('1,5')
  await field.press('Enter')
  await expect(page.locator('[data-view-money]')).toContainText('Idle money earns 1.5% a year.')
  await expect(idle).toBeFocused()
  await expect(row(page, 'cash')).toContainText('Cash, 1.5% a year')

  // One more fund, from the listings; then another from the table. The big number does not follow it.
  const big = await page.locator('[data-job-measure]').innerText()
  await page.getByRole('button', { name: 'Add another' }).press('Enter')
  await page.getByLabel('Search a fund or a stock').fill('FXA1')
  await page.getByLabel('Search a fund or a stock').press('Enter')
  await expect(row(page, 'FXA1')).toContainText('On the chart')
  expect(choices(page)).toEqual({ currency: 'EUR', idle: '1.5', against: 'FXA1' })
  await page.getByRole('link', { name: 'Show QQQ on the chart' }).press('Enter')
  await expect(row(page, 'QQQ')).toContainText('On the chart')
  await expect(row(page, 'FXA1')).toHaveCount(0)
  await expect(page.locator('[data-fall-of="SPY"]')).toBeVisible()
  await expect(page.locator('[data-fall-of="QQQ"]')).toBeVisible()
  await expect(page.locator('[data-job-measure]')).toHaveText(big)

  // The choices go to the other tabs, and what is official there says so.
  await page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name: 'Checks' }).click()
  await expect(page.locator('[data-official-note]').first()).toContainText('Official figures: in US dollars')
  expect(choices(page)).toEqual({ tab: 'checks', currency: 'EUR', idle: '1.5', against: 'QQQ' })
  expect(written).toEqual([])
})

test('a model that learned to beat its comparison offers no other, and the central bank rate is named', async ({ page }) => {
  await open(page, `${BEAT}?idle=central_bank`)
  await expect(page.getByRole('button', { name: 'Add another' })).toHaveCount(0)
  expect(await page.locator('[data-comparison]').evaluateAll((els) => els.map((e) => e.getAttribute('data-comparison')))).toEqual(['run', 'SPY', 'cash'])
  await expect(page.locator('[data-comparison-rule]')).toContainText('This model learned to beat SPY. Another comparison needs a new test.')
  await expect(page.locator('[data-bank-rate]')).toContainText('Fed funds target range, upper limit: 4.25% to 4.5% a year in this test, known to')
})

test('a choice that is not taken says which, shows the official figures and leads back', async ({ page }) => {
  for (const [path, reason, title] of [
    [`${RISE}?currency=XXX`, 'unsupported_currency', 'This currency is not offered'],
    [`${RISE}?idle=lots`, 'unsupported_idle_rate', 'This rate cannot be used'],
    [`${RISE}?against=not+one`, 'choice_unreadable', 'This choice cannot be read'],
    [`${BEAT}?against=QQQ`, 'benchmark_is_hypothesis', 'This model learned to beat SPY'],
  ]) {
    await open(page, path)
    await expect(page.locator(`[data-view-problem="${reason}"]`)).toContainText(title)
    await expect(page.locator('[data-view-money]')).toHaveText('These are the official figures.')
    await expect(page.locator('[data-compared-with]')).toHaveCount(0)
  }
  await page.getByRole('link', { name: 'Back to official' }).click()
  await compare(page)
  await expect(page.locator('[data-compared-with]')).toBeVisible()
  expect(choices(page)).toEqual({})
})

test('a line without figures says why; so do an older run and one that cannot be read now', async ({ page }) => {
  await open(page, `${RISE}?against=NOPE`)
  await expect(row(page, 'NOPE')).toContainText('This test has no prices for NOPE.')
  await page.getByRole('link', { name: 'Remove NOPE' }).click()
  await expect(row(page, 'NOPE')).toHaveCount(0)

  await open(page, `${RISE}?idle=central_bank`, 'view=no-rates')
  await compare(page)
  await expect(page.locator('[data-view-money]')).toContainText('The central bank rates cannot be read right now.')
  await expect(row(page, 'cash')).toContainText('The central bank rates cannot be read right now.')

  await open(page, RISE, 'view=old')
  await expect(page.locator('[data-view-problem="return_days_not_recorded"]')).toContainText('This run is from before its days were kept.')
  await expect(page.locator('[data-view-problem]').getByRole('link', { name: 'Test again' })).toBeVisible()

  await expect(page.locator('[data-money-controls]')).toHaveCount(0)

  await open(page, RISE, 'view=busy')
  await expect(page.locator('[data-view-problem="unavailable"]').getByRole('button', { name: 'Try again' })).toBeVisible()
  await open(page, `${RISE}?currency=EUR`, 'view=broken')
  await expect(page.locator('[data-view-problem="failed-verification"]').getByRole('button', { name: 'Try again' })).toHaveCount(0)
})

test('stocks in several currencies: each in its own until one is chosen', async ({ page }) => {
  await open(page, RISE, 'view=several')
  await compare(page)
  await expect(page.getByRole('button', { name: 'Currency: Each stock’s own' })).toBeVisible()
  await expect(page.locator('[data-view-money]')).toContainText('Each stock in its own currency: British pounds and US dollars.')
  await expect(row(page, 'QQQ')).toContainText('Choose a currency')
  await expect(page.locator('[data-choose-currency]')).toHaveText('The stocks are in several currencies, so one must be chosen.')
  await expect(row(page, 'SPY')).toContainText('%')
  await open(page, `${RISE}?currency=USD`, 'view=several')
  await compare(page)
  await expect(row(page, 'QQQ')).toContainText('%')
})

test('on a phone the table opens from one line, and nothing is cut', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // The falls are the longest tab with the choices above them.
  for (const path of [RISE, `${RISE}?tab=falls&currency=EUR&against=QQQ`, `${RISE}?currency=EUR&idle=central_bank&against=QQQ`, `${RISE}?currency=XXX`]) {
    await open(page, path, '', path.includes('tab='))
    expect(await fits(page)).toBeLessThanOrEqual(0)
    // A choice that was not taken adds its notice above the whole report.
    if (!path.includes('XXX')) expect(await pageLength(page, 390), path).toBeLessThanOrEqual(1700)
  }
  await open(page, `${RISE}?currency=EUR&idle=central_bank&against=QQQ`)
  await page.getByRole('button', { name: 'Compared with SPY, QQQ, VTI, IWM and cash' }).click()
  await expect(row(page, 'cash')).toBeVisible()
  expect(await fits(page)).toBeLessThanOrEqual(0)
  const table = page.locator('[data-compared-with] table')
  expect(await table.evaluate((t) => t.getBoundingClientRect().right <= document.documentElement.clientWidth)).toBe(true)
  await page.locator('[data-idle-money]').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await fits(page)).toBeLessThanOrEqual(0)
})
