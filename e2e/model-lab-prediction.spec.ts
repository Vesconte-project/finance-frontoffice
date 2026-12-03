import { expect, test, type Page } from '@playwright/test'

/*
 * The run page's prediction block (finance-backend #153) on the synthetic fixtures:
 * in and out of sample per fold on a fold timeline (S4/K4), inputs as dot and range
 * across folds (A2), and predicted against what happened with the diagonal (P7).
 * A part the bundle cannot answer keeps its place with its reason.
 * CONTACT_SHEET_DIR=<dir> also saves the two blocks at Guided and Full, light and dark.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function openRun(page: Page, state: string, depth: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
  ])
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Quiet, low-volatility/ }).first().click()
  await page.getByRole('region', { name: 'Latest run' }).getByRole('link', { name: 'Open run' }).click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
}

test('a v2 bundle: folds as paired dots on their windows, inputs as ranges, predicted against what happened', async ({ page }) => {
  await openRun(page, 'role=investor;detail=v2', 'guided')
  const sure = page.locator('[data-run-block="sure"]')
  const pairs = sure.locator('[data-fold-pairs]')
  await expect(pairs).toHaveAttribute('data-metric', 'roc_auc')
  await expect(pairs.locator('[data-fold]')).toHaveCount(5)
  await expect(pairs.locator('[data-coin]')).toHaveCount(5)
  await expect(pairs.locator('[data-gap]').first()).toHaveText(/^[+−]\d\.\d\d$/)
  await expect(sure.locator('[data-base-rates]')).toContainText(/1: 0\.\d\d → 0\.\d\d/)
  await expect(sure.locator('[data-fold-table]')).toHaveCount(0)

  const why = page.locator('[data-run-block="why"]')
  const drivers = why.locator('[data-drivers] [data-driver]')
  await expect(drivers).toHaveCount(6)
  await expect(drivers.first().locator('[data-folds-reported]')).toHaveText('5 of 5')
  // The engine keeps sizes only: direction holds its place with its reason, never a guessed sign.
  await expect(why.locator('[data-part="Direction of each input"] [data-missing-value]')).toHaveAttribute('data-reason', 'Not recorded')
  await expect(why.locator('[data-part="Direction of each input"]')).toContainText('direction was not kept')
  const calibration = why.locator('[data-calibration]')
  await expect(calibration.locator('[data-diagonal]')).toHaveCount(1)
  await expect(calibration.locator('circle[data-bin]')).toHaveCount(8)
  await expect(calibration.locator('circle[data-bin] title').first()).toHaveText(/^0\.\d\d–0\.\d\d: [\d,]+ predictions, predicted 0\.\d\d, happened 0\.\d\d$/)
  // Calibration is built: block 5's one not-built line (F4.1a) no longer names it.
  await expect(why.locator('[data-not-built]')).toHaveCount(1)
  await expect(why.locator('[data-not-built]')).not.toContainText('predicted against what happened')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test('Full adds the tables with the same figures', async ({ page }) => {
  await openRun(page, 'role=admin;detail=v2', 'lab')
  const sure = page.locator('[data-run-block="sure"]')
  const first = await sure.locator('[data-fold-pairs] [data-fold="0"] [data-gap]').textContent()
  await expect(sure.locator('[data-fold-table]')).toContainText(first!.trim())
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-driver-table] tbody tr')).toHaveCount(6)
  await expect(why.locator('[data-bin-table] tbody tr')).toHaveCount(10)
  // An empty bin has no means: the mark with its reason, never 0.
  await expect(why.locator('[data-bin-table] tbody tr').first().locator('[data-missing-value]')).toHaveCount(2)
})

test('a v1 bundle keeps the fold and input parts in place with their reason; the bins still draw', async ({ page }) => {
  await openRun(page, 'role=investor', 'advanced')
  const sure = page.locator('[data-run-block="sure"]')
  await expect(sure.locator('[data-part="In and out of sample, per fold"]')).toHaveAttribute('data-absent', 'Not recorded')
  await expect(sure.locator('[data-part="In and out of sample, per fold"]')).toContainText('keep no folds')
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-part="Inputs the model leaned on"]')).toHaveAttribute('data-absent', 'Not recorded')
  await expect(why.locator('[data-part="Direction of each input"]')).toHaveCount(0)
  await expect(why.locator('[data-calibration] [data-diagonal]')).toHaveCount(1)
})

const SHEET = process.env.CONTACT_SHEET_DIR?.trim()
for (const scheme of ['light', 'dark'] as const) {
  for (const depth of ['guided', 'lab'] as const) {
    test(`contact sheet: ${depth} ${scheme}`, async ({ page }) => {
      test.skip(!SHEET, 'CONTACT_SHEET_DIR not set')
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await openRun(page, 'role=admin;detail=v2', depth)
      // The sticky site header would sit over a block captured below the fold.
      await page.addStyleTag({ content: 'header { visibility: hidden !important; }' })
      for (const id of ['sure', 'why']) await page.locator(`[data-run-block="${id}"]`).screenshot({ path: `${SHEET}/run-${id}-${depth === 'lab' ? 'full' : depth}-${scheme}.png`, animations: 'disabled' })
    })
  }
}
