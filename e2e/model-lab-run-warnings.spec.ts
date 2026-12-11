import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { SEVERAL_WARNINGS, SURVIVORSHIP_WARNING } from '../lib/model-lab/fixtures/warnings'
import { streamed } from './fixtures/streaming'

/*
 * ENG-600: the run page shows the warnings stored with the run (`receipt.findings`, the
 * survivorship notice of finance-backend #238 among them) in the composer's finding list, with
 * the backend's words; a receipt without warnings draws nothing, not an empty box.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// Without Clerk Development keys (a cloud agent), E2E_CLERK_PLACEHOLDER=1 stops Clerk's development handshake. Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const SINGLE = `/lab/runs/${fixtureId('test:one-1')}`
const SET = `/lab/runs/${fixtureId('results:set-1')}`
const SIGNAL = `/lab/runs/${fixtureId('test:signal-1')}`

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, path: string, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
}

const warnings = (page: Page) => page.locator('[data-run-warnings]')
const items = (page: Page) => page.getByRole('list', { name: 'Run warnings' }).getByRole('listitem')

async function capture(page: Page, name: string) {
  if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: `test-results/run-warnings-${name}-${page.viewportSize()!.width}.png` })
}

/** Nothing wider than the page: the list re-lays inside the phone's width. */
async function fitsWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  const box = await warnings(page).boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
}

test('a run with the survivorship warning shows its title and detail as stored, on every tab, with no fix', async ({ page }) => {
  await open(page, SINGLE, 'role=investor;warnings=survivorship')
  await expect(page.locator('[data-run-report]')).toBeVisible()
  await expect(warnings(page)).toHaveCount(1)
  await expect(items(page)).toHaveCount(1)
  await expect(items(page).first()).toHaveAttribute('data-severity', 'warn')
  await expect(items(page).first().getByText(SURVIVORSHIP_WARNING.title, { exact: true })).toBeVisible()
  await expect(items(page).first().getByText(SURVIVORSHIP_WARNING.detail, { exact: true })).toBeVisible()
  await expect(items(page).first().getByRole('img', { name: 'Worth a look' })).toBeVisible()
  await expect(warnings(page).getByRole('button')).toHaveCount(0)
  await capture(page, 'one')
  await page.goto(`${SINGLE}?tab=falls`)
  await streamed(page)
  await expect(items(page)).toHaveCount(1)
})

test('a run whose receipt stores no warning draws nothing in their place', async ({ page }) => {
  await open(page, SINGLE, 'role=investor;warnings=none')
  await expect(page.locator('[data-run-report]')).toBeVisible()
  await expect(warnings(page)).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Run warnings' })).toHaveCount(0)
  await capture(page, 'none')
})

test('a set with several warnings lists each in the stored order, two sharing one title', async ({ page }) => {
  await open(page, SET, 'role=investor;warnings=several')
  await expect(page.locator('[data-run-report]')).toBeVisible()
  await expect(items(page)).toHaveCount(SEVERAL_WARNINGS.length)
  await expect(items(page).locator('[data-finding-detail]')).toHaveText(SEVERAL_WARNINGS.map((f) => f.detail))
  await expect(items(page).filter({ hasText: 'Adjusted to what the data allows' })).toHaveCount(2)
  await capture(page, 'several')
  // The set's variants page carries them too.
  await page.goto(`${SET}?tab=variants`)
  await streamed(page)
  await expect(items(page)).toHaveCount(SEVERAL_WARNINGS.length)
})

test('a signal test shows its stored warning above its blocks', async ({ page }) => {
  await open(page, SIGNAL, 'role=investor;warnings=survivorship')
  await expect(items(page)).toHaveCount(1)
  await expect(items(page).first().getByText(SURVIVORSHIP_WARNING.detail, { exact: true })).toBeVisible()
})

for (const width of [390, 320]) {
  test(`at ${width} px the warnings stay inside the page`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 568 })
    for (const [state, name, path] of [['survivorship', 'one', SINGLE], ['several', 'several', SET]] as const) {
      await open(page, path, `role=investor;warnings=${state}`)
      await expect(warnings(page)).toHaveCount(1)
      await fitsWidth(page)
      await capture(page, name)
    }
    await open(page, SINGLE, 'role=investor;warnings=none')
    await expect(warnings(page)).toHaveCount(0)
    await capture(page, 'none')
  })
}
