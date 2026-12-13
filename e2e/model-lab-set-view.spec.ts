import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'
import { openByAddress, RUN_ADDRESS, THESIS_ADDRESS } from './fixtures/open-by-address'

/*
 * A set's variants page (round-3 board RunSet; FO-4): the kept variant's card, "By setting" with
 * one cell per variant and the kept one ringed, "What each setting changed" as dots per setting
 * value, and "Could the pick be luck?" locked below internal. `?variant=` opens one variant's
 * report with a way back. The set opens on its Overview, led by the kept variant, else the base
 * one, never the best. The first rebuild's set view (strip, slices, sort, honest headline) stood
 * on the Details tab, which no board draws: FV-36 dropped it from the run report.
 * CONTACT_SHEET_DIR=<dir> also saves the variants page, light and dark.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// Without Clerk Development keys (a cloud agent), E2E_CLERK_PLACEHOLDER=1 stops Clerk's development handshake. Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function openSet(page: Page, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto('/lab')
  await openByAddress(page, page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Recent strong performers/ }).first(), THESIS_ADDRESS)
  await openByAddress(page, page.getByRole('link', { name: 'Open set of 27 variants' }), RUN_ADDRESS)
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await page.locator('[data-variants-link]').click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}\?tab=variants$/)
  await streamed(page)
  await expect(page.locator('[data-setting-grid]')).toBeVisible()
}

const cells = (page: Page) => page.locator('[data-setting-grid] [data-grid-cell]:not([data-grid-cell="empty"])')

test('the variants page: the kept card, one cell per variant with the kept one ringed, the dots per setting', async ({ page }) => {
  await openSet(page, 'role=investor;set=kept')
  await expect(page.getByRole('heading', { level: 1, name: '27 variants' })).toBeVisible()
  const card = page.locator('[data-kept-card]')
  await expect(card).toContainText(/Kept/)
  await expect(card.locator('[data-kept-points]')).toHaveText(/^[+−]\d+\.\d pts$/)
  await expect(cells(page)).toHaveCount(27)
  await expect(page.locator('[data-setting-grid] [data-grid-cell]').filter({ hasText: 'Kept' })).toHaveCount(1)
  // One row of dots per value of each varied setting, each dot a variant.
  const dots = page.locator('[data-setting-dots]')
  await expect(dots.locator('[data-setting-value]')).toHaveCount(9)
  await expect(dots.locator('[data-setting-value] [role="img"]').first()).toHaveAttribute('aria-label', /^\d+ variants: /)
  // No colour fills by size anywhere on the page.
  expect(await page.content()).not.toMatch(/#b45309|#0f766e/i)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test('the variants page on every plan: the luck block locked below internal, with its names and no value', async ({ page }) => {
  for (const plan of ['free', 'pro', 'internal'] as const) {
    await openSet(page, `role=investor;plan=${plan};set=kept`)
    await expect(cells(page), plan).toHaveCount(27)
    const luck = page.locator('[data-result-block="honesty.set_results"]')
    await expect(luck, plan).toBeVisible()
    if (plan === 'internal') {
      await expect(luck.locator('[data-block-state]').first()).toHaveAttribute('data-block-state', 'ok')
    } else {
      await expect(luck.locator('[data-block-state]').first(), plan).toHaveAttribute('data-block-state', 'locked')
      await expect(luck.locator('[data-locked-row]'), plan).toHaveText(['Fluke chance', 'Luck line, best Sharpe', 'Picking as you go'])
      expect(await luck.locator('[data-locked-body]').innerText(), plan).not.toMatch(/\d/)
      await expect(luck, plan).toContainText('Not shown on your plan.')
    }
  }
})

test('a set with a failed variant keeps its cell, with its reason', async ({ page }) => {
  await openSet(page, 'role=investor;set=partial')
  await expect(page.locator('[data-grid-cell="empty"] [data-missing-value]')).toHaveCount(1)
})

test('nothing kept: no ring and the card says so', async ({ page }) => {
  await openSet(page, 'role=investor')
  await expect(page.locator('[data-kept-card]')).toContainText('Not kept yet')
  await expect(page.locator('[data-setting-grid] [data-grid-cell]').filter({ hasText: 'Kept' })).toHaveCount(0)
})

test('the set opens on its Overview, led by the kept variant, never the best', async ({ page }) => {
  await openSet(page, 'role=investor;set=kept')
  const run = page.url().split('?')[0]
  await page.goto(run)
  await streamed(page)
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await expect(page.locator('[data-variants-link]')).toHaveText('27 variants')
  await expect(page.locator('[data-variant-chosen="kept"]')).toBeVisible()
  const kept = await page.locator('[data-report-variant]').getAttribute('data-report-variant')
  await page.goto(`${run}?tab=variants`)
  await streamed(page)
  await expect(page.locator(`[data-grid-cell="${kept}"]`)).toContainText('Kept')
})

test('?variant= opens one variant in the report, with a way back to the set', async ({ page }) => {
  await openSet(page, 'role=investor;set=kept')
  await page.locator('[data-grid-cell="v003"] a').click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}\?variant=v003$/)
  await expect(page.locator('[data-report-variant="v003"]')).toBeVisible()
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await expect(page.locator('[data-setting-grid]')).toHaveCount(0)
  // The tabs keep the variant in their address.
  await page.getByRole('link', { name: 'Checks', exact: true }).click()
  await expect(page.locator('[data-run-report="checks"]')).toBeVisible()
  await expect(page).toHaveURL(/[?&]variant=v003/)
  await expect(page.locator('[data-report-variant="v003"]')).toBeVisible()
  await page.locator('[data-back-to-set]').click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}\?tab=variants$/)
  await expect(page.locator('[data-setting-grid]')).toBeVisible()

  // A variant the set does not have is not found, with the way back to the set.
  const run = page.url().split('?')[0]
  await page.goto(`${run}?variant=v999`)
  await streamed(page)
  await expect(page.getByRole('link', { name: 'Back to the set' })).toBeVisible()
})

test('an honest set reads its kept variant as picked after results', async ({ page }) => {
  await openSet(page, 'role=investor;plan=internal;set=honest')
  await expect(page.locator('[data-kept-card] [data-picked-after="yes"]')).toContainText('Picked after results')
})

const SHEET = process.env.CONTACT_SHEET_DIR?.trim()
for (const scheme of ['light', 'dark'] as const) {
  test(`contact sheet: variants page ${scheme}`, async ({ page }) => {
    test.skip(!SHEET, 'CONTACT_SHEET_DIR not set')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await openSet(page, 'role=investor;set=kept')
    await page.screenshot({ path: `${SHEET}/variants-${scheme}.png`, fullPage: true, animations: 'disabled' })
  })
}
