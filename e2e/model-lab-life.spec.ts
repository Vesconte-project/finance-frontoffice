import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { LIFE } from '../lib/model-lab/fixtures/life'
import { expect, test } from './fixtures/test'

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100'
/** Opens a page on the made-up world `life`. `state`: more of the preview cookie; `qa=open` opens kept models. */
async function open(page: Page, path: string, life: string, state = 'qa=open') {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent([state, `life=${life}`].filter(Boolean).join(';')), url: BASE },
    ...(process.env.E2E_CLERK_PLACEHOLDER === '1' ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  return page.goto(path)
}
const PRICES = `/lab/models/${LIFE.prices}`

test('the front page opens with a sentence to fill, what each model says now, and the tests with money under them', async ({ page }) => {
  await open(page, '/lab', 'full')
  await expect(page.getByRole('heading', { name: 'Model Lab', level: 1 })).toBeVisible()
  const rows = page.locator('[data-model]')
  await expect(rows).toHaveCount(6)
  await expect(rows.first()).toContainText('+2.7%')
  await expect(rows.first()).toContainText('7 of 9 nearer')
  await expect(rows.first()).toContainText('Luck alone does that 9 in 100 times')
  await expect(rows.first().getByRole('img')).toHaveAccessibleName('7 of 9 nearer than the simplest guess, 1 waiting')
  await expect(page.locator('[data-with-money]')).toBeVisible()
  await expect(page.locator('[data-home-theses]')).toBeVisible()
  await expect(page.getByRole('link', { name: /Bring in a model/ })).toHaveAttribute('href', '/lab/bring-in')
  await rows.first().getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`${PRICES}$`))
})

test('the sentence is filled by keyboard, and Make it opens the page to ask with the question', async ({ page }) => {
  await open(page, '/lab', 'full')
  const what = page.getByRole('button', { name: /^What to forecast/ })
  await expect(async () => {
    await what.press('Enter')
    await expect(page.getByRole('combobox', { name: /thing|Find/i })).toBeFocused({ timeout: 1000 })
  }).toPass()
  await page.keyboard.press('Escape')
  await expect(what).toBeFocused()
  const sent = page.waitForRequest((request) => request.url().endsWith('/api/model-lab/question/ask') && request.method() === 'POST')
  await page.getByRole('button', { name: /^How far ahead/ }).press('Enter')
  await page.getByRole('menuitemradio', { name: '12 months after' }).press('Enter')
  expect((await sent).postDataJSON().moves).toEqual([{ do: 'set', path: 'lines.rate_after.to', value: '+12 months' }])
  await expect(page.locator('[data-life-home] [aria-busy="true"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Make it' }).press('Enter')
  await expect(page).toHaveURL(/\/lab\/new$/)
  await expect(page.locator('[data-ask-page="question"]')).toBeVisible()
})

test('one model says where it is in its life, its forecast, and five numbers, each leading to its place', async ({ page }) => {
  await open(page, PRICES, 'full')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Prices in shops, Spain, next figure')
  await expect(page.locator('[data-now]')).toHaveText('+2.7%')
  await expect(page.locator('[data-step="now"]')).toContainText('10 made, 9 known')
  await expect(page.locator('[data-five-numbers] li')).toHaveCount(5)
  await expect(page.locator('[data-number="gain"]')).toContainText('from 0.03 worse to 0.14 nearer')
  await expect(page.locator('[data-number="tries"] a')).toHaveAttribute('href', /\/lab\/questions\//)
  const rows = page.locator('[data-forecasts] tbody tr')
  await expect(rows).toHaveCount(5)
  await page.getByRole('button', { name: '5 more' }).click()
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText('On Jan 15, 2027')
  await page.getByRole('button', { name: 'Check the lock' }).click()
  await expect(page.locator('[data-lock]')).toContainText('The list of its night is not closed yet')
})

test('stopping asks first, goes back to its button, and says what stays', async ({ page }) => {
  await open(page, PRICES, 'full')
  const stop = page.getByRole('button', { name: 'Stop its forecasts' })
  await stop.press('Enter')
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(stop).toBeFocused()
  await page.route('**/kept-models/*/stop', (route) => route.fulfill({ status: 503, json: {} }), { times: 1 })
  await stop.press('Enter')
  await page.getByRole('button', { name: 'Stop them' }).click()
  await expect(page.getByRole('dialog')).toContainText('It did not stop. Try again.')
  await page.getByRole('button', { name: 'Stop them' }).click()
  await expect(page.locator('[data-stopped]')).toBeFocused()
  await expect(page.locator('[data-stopped]')).toContainText('still judged')
})

test('every forecast stands in one list with what came, what does not count, and a choice kept in the address', async ({ page }) => {
  await open(page, '/lab/forecasts', 'full')
  await expect(page.locator('[data-forecast-facts]')).toContainText('2 taken away')
  await expect(page.locator('[data-not-counted] li')).toHaveCount(3)
  await expect(page.locator('[data-forecasts] tbody tr').first()).toContainText('House prices, Portugal')
  await page.getByRole('radio', { name: 'Waiting' }).click()
  await expect(page).toHaveURL(/state=waiting/)
  await expect(page.locator('[data-forecasts] [data-result="nearer"]')).toHaveCount(0)
  await page.getByLabel('Model', { exact: true }).selectOption({ label: 'US recession' })
  await expect(page).toHaveURL(/model=/)
  await expect(page.locator('[data-forecasts] tbody tr').first()).toContainText('US recession')
  await page.getByLabel('Maker').selectOption('outside')
  await expect(page.locator('main')).toContainText('No forecast matches')
  await page.getByRole('link', { name: 'Clear filters' }).click()
  await expect(page).toHaveURL(/\/lab\/forecasts$/)
})

test('a program reads the same list, and the file has every forecast', async ({ page }) => {
  await open(page, '/lab/forecasts', 'full')
  const link = page.getByRole('link', { name: 'For a program: JSON' })
  const answer = await page.request.get((await link.getAttribute('href'))!)
  const total = (await answer.json()).total
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  const lines = readFileSync(await (await file).path(), 'utf8').trim().split('\r\n')
  expect(lines).toHaveLength(total.places + 1)
})

test('a file is read in the browser, each line says whether it counts, and only those that do are sent', async ({ page }) => {
  await open(page, '/lab/bring-in', 'full')
  const bring = page.locator('section').getByRole('button', { name: /^Bring it in/ })
  await expect(bring).toHaveAttribute('aria-disabled', 'true')
  await expect(async () => {
    await page.getByRole('button', { name: /^What it forecasts/ }).press('Enter')
    await expect(page.getByRole('option').first()).toBeVisible({ timeout: 2000 })
  }).toPass()
  await page.getByRole('option').first().click()
  await expect(page.getByLabel('Its name here')).not.toHaveValue('')
  await page.getByLabel('Choose a file').setInputFiles({ name: 'jobless-pt.csv', mimeType: 'text/csv', buffer: Buffer.from('for,value\n2026-Q4,6.1\n2026-Q3,6.2\n2026-Q2,6.0\n2027-Q1,\n,5.9\n') })
  await expect(page.locator('[data-lines] tbody tr')).toHaveCount(5)
  await expect(page.locator('main')).toContainText('5 lines: 1 will count, 4 will not')
  await expect(page.locator('[data-lines]')).toContainText('There is no number')
  // The model is made, its lines are lost on the way: the same press goes on, and makes no second model.
  const made: string[] = []
  page.on('request', (request) => { if (request.method() === 'POST' && request.url().endsWith('/kept-models/outside')) made.push(request.url()) })
  await page.route('**/kept-models/*/statements', (route) => route.fulfill({ status: 503, json: {} }), { times: 1 })
  await bring.click()
  await expect(page.locator('main')).toContainText('its lines did not arrive')
  const sent = page.waitForRequest((request) => request.url().endsWith('/statements'))
  await bring.click()
  expect((await sent).postDataJSON().lines).toEqual([{ for: '2026-Q4', value: '6.1' }])
  await expect(page).toHaveURL(new RegExp(`/lab/models/${LIFE.houses}$`))
  expect(made).toHaveLength(1)
})

test('a file without the two columns says what it needs', async ({ page }) => {
  await open(page, '/lab/bring-in', 'full')
  await expect(async () => {
    await page.getByLabel(/^Choose/).setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('when,what\n1,2\n') })
    await expect(page.locator('main')).toContainText('needs two columns', { timeout: 1000 })
  }).toPass()
})

test('the first day: every forecast waits with its estimated day, and no number of trust is made up', async ({ page }) => {
  await open(page, '/lab/forecasts', 'day-one')
  const rows = page.locator('[data-forecasts] tbody tr')
  await expect(rows.first()).toContainText('estimated')
  await expect(page.locator('[data-result]:not([data-result="waiting"])')).toHaveCount(0)
  await expect(page.locator('[data-forecast-facts]')).toContainText('Not counted yet')
  await expect(page.locator('[data-forecast-filters]')).toHaveCount(0)
  await open(page, PRICES, 'day-one')
  await expect(page.locator('[data-five-numbers]')).toContainText('None yet')
  await expect(page.locator('[data-five-numbers] [data-range-strip]')).toHaveCount(0)
  await open(page, '/lab', 'day-one')
  await expect(page.locator('[data-model]').first()).toContainText('None known yet')
})

test('nothing yet, a closed value, a failed read, no right and an old backend each say what they are', async ({ page }) => {
  await open(page, '/lab/forecasts', 'empty')
  await expect(page.locator('main')).toContainText('No forecasts yet')
  await open(page, '/lab', 'empty')
  await expect(page.locator('main')).toContainText('No models yet')
  await open(page, '/lab/forecasts', 'hidden')
  await expect(page.locator('[data-forecasts]')).toContainText('Closed until its final test')
  await expect(page.locator('[data-forecasts]')).toContainText('Its source was withdrawn')
  await open(page, '/lab/forecasts', 'error')
  await expect(page.locator('main').getByRole('button', { name: /again/i })).toBeVisible()
  await open(page, '/lab/forecasts', 'no-access')
  await expect(page.locator('[data-forecasts]')).toHaveCount(0)
  await open(page, '/lab/forecasts', 'old')
  await expect(page.locator('main')).toContainText('Forecasts are not kept yet')
})

test('where kept models are closed the Lab is as it was, and every forecast has its way in', async ({ page }) => {
  await open(page, '/lab', 'full', '')
  await expect(page.locator('[data-life-home]')).toHaveCount(0)
  await expect(page.locator('[data-forecasts-link]')).toHaveAttribute('href', '/lab/forecasts')
  expect((await open(page, '/lab/bring-in', 'full', ''))?.status()).toBe(404)
  await open(page, PRICES, 'full', '')
  await expect(page.locator('[data-one-model]')).toHaveCount(0)
  await open(page, '/lab', 'old', '')
  await expect(page.locator('[data-home-links]')).toBeVisible()
  await expect(page.locator('[data-forecasts-link]')).toHaveCount(0)
})

for (const [width, theme] of [[320, 'light'], [390, 'dark'], [768, 'light'], [1440, 'dark']] as const) {
  test(`the four pages fit ${width} px in the ${theme} theme, and a press has its room`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/lab', PRICES, `/lab/models/${LIFE.houses}`, '/lab/forecasts', '/lab/bring-in']) {
      await open(page, path, 'full')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
      const small = await page.locator('[data-life-home], [data-one-model], [data-all-forecasts], [data-bring-in]').evaluate((root, least) => [...root.querySelectorAll<HTMLElement>('a[href], button, select, summary')].filter((one) => { const { width, height } = one.getBoundingClientRect(); return width > 0 && height < least && !one.closest('[data-model]') }).map((one) => `${one.textContent} ${one.getBoundingClientRect().height}`), 24)
      expect(small, path).toEqual([])
    }
  })
}
