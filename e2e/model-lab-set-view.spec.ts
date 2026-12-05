import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/*
 * A set's Variants tab is its set view (frame §4.1 O1–O3 and S2, §4.3; plan F2.1; FO-4):
 * every variant on one scale with its 90% range, the count in words, the chance line on the
 * Sharpe strip, the kept variant ringed, failed variants as dashed dots, one small chart per
 * varied setting, and `?variant=` opening one variant's report. The set opens on its
 * Overview, led by the kept variant, else the base one, never the best.
 * CONTACT_SHEET_DIR=<dir> also saves the set view at Guided and Full, light and dark.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// Without Clerk Development keys (a cloud agent), E2E_CLERK_PLACEHOLDER=1 stops Clerk's development handshake. Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function openSet(page: Page, state: string, depth: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Recent strong performers/ }).first().click()
  await page.getByRole('link', { name: 'Open set of 27 variants' }).click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await page.locator('[data-variants-link]').click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}\?tab=variants$/)
  await expect(page.locator('[data-setting-grid]')).toBeVisible()
  // Every variant with its range and the honest set results sit under Details (round 3: the variants page is the grid).
  await page.goto(`${page.url().split('?')[0]}?tab=details`)
  await streamed(page)
  await expect(page.locator('[data-set-view]')).toBeVisible()
}

const order = (page: Page) => page.locator('[data-strip-row]:not([data-failed])').evaluateAll((els) => els.map((e) => e.getAttribute('data-strip-row')))

test('a set opens on every variant with its range, the count in words and the kept one ringed', async ({ page }) => {
  await openSet(page, 'role=investor;set=kept', 'guided')
  const view = page.locator('[data-set-view]')
  await expect(view.locator('[data-trial-count]')).toHaveText('27 of 27 trials')
  await expect(view.locator('[data-strip-row]')).toHaveCount(27)
  await expect(view.locator('[data-dot-cell="netReturn"] [data-whisker]')).toHaveCount(27)
  await expect(view.locator('[data-kept-ring]')).toHaveCount(1)
  await expect(view.locator('[data-strip-row][data-kept]')).toContainText('Kept')
  // Guided shows the return strip only; the Sharpe strip and its chance line come at Advanced.
  await expect(view.locator('[data-strip-head="sharpe"]')).toHaveCount(0)
  await expect(view.locator('[data-failed]')).toHaveCount(0)

  // Setting order by default; sorting is an explicit action that shows the trial count.
  const before = await order(page)
  expect(before).toEqual([...before].sort())
  await view.locator('[data-sort-toggle]').click()
  await expect(view.locator('[data-sort-toggle]')).toHaveAttribute('aria-pressed', 'true')
  await expect(view.locator('[data-sorted-note]')).toContainText('27 of 27 trials')
  expect(await order(page)).not.toEqual(before)
  await view.locator('[data-sort-toggle]').click()
  expect(await order(page)).toEqual(before)

  // One small chart per varied setting, the kept value marked with its neighbours' bracket.
  const slices = view.locator('[data-slice]')
  await expect(slices).toHaveCount(3)
  await expect(slices.locator('[data-chosen]')).toHaveCount(3)
  await expect(slices.locator('[data-bracket]')).toHaveCount(3)
  expect(await slices.first().locator('[data-slice-line]').count()).toBeGreaterThan(1)
  // No colour fills by size anywhere in the view.
  expect(await page.content()).not.toMatch(/#b45309|#0f766e/i)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test('Advanced adds the Sharpe strip with the chance line; the return figures do not change', async ({ page }) => {
  // The chance line is the luck block: internal plan only (ENG-352).
  await openSet(page, 'role=investor;plan=internal;set=kept', 'guided')
  const label = await page.locator('[data-strip-row] a').nth(4).getAttribute('aria-label')
  await page.getByRole('radio', { name: 'Advanced' }).click()
  const head = page.locator('[data-strip-head="sharpe"]')
  await expect(head).toBeVisible()
  await expect(head.locator('[data-chance-words]')).toContainText(/best of \d+ by chance ≈ [+−]\d\.\d\d \(assuming independent trials\)/)
  await expect(page.locator('[data-dot-cell="sharpe"] [data-chance-mark]')).toHaveCount(27)
  const after = await page.locator('[data-strip-row] a').nth(4).getAttribute('aria-label')
  expect(after).toContain(label!.split('. ')[1])
})

test('a set with a failed variant keeps its place as a dashed dot', async ({ page }) => {
  await openSet(page, 'role=investor;set=partial', 'advanced')
  const view = page.locator('[data-set-view]')
  await expect(view.locator('[data-trial-count]')).toHaveText('26 of 27 trials')
  await expect(view.locator('[data-failed]')).toHaveCount(1)
  await expect(view.locator('[data-failed-dot]')).toHaveCount(2)
  await expect(view.locator('[data-strip-key]')).toContainText('No result')
})

test('nothing kept: no ring, no chosen mark, and the reason is said once', async ({ page }) => {
  await openSet(page, 'role=investor', 'guided')
  const view = page.locator('[data-set-view]')
  await expect(view.locator('[data-kept-ring]')).toHaveCount(0)
  await expect(view.locator('[data-chosen]')).toHaveCount(0)
  await expect(view.locator('[data-no-kept]')).toHaveText('No variant of this set has been kept.')
})

test('the set opens on its Overview, led by the kept variant, never the best', async ({ page }) => {
  await openSet(page, 'role=investor;set=kept', 'guided')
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
  await page.goto(`${run}?tab=details`)
  await streamed(page)
  await expect(page.locator(`[data-strip-row="${kept}"][data-kept]`)).toHaveCount(1)
  await expect(page.locator('[data-set-view]')).toBeVisible()
})

test('?variant= opens one variant in the report, with a way back to the set', async ({ page }) => {
  await openSet(page, 'role=investor;set=kept', 'guided')
  await page.locator('[data-strip-row] a').nth(2).click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}\?variant=v003$/)
  await expect(page.locator('[data-report-variant="v003"]')).toBeVisible()
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await expect(page.locator('[data-set-view]')).toHaveCount(0)
  await expect(page.locator('[data-variant-values]')).toBeVisible()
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

test('an honest set leads with the base and the picked-forward line, each with its 90% range (R5 G3, D6)', async ({ page }) => {
  // Picking as you go, the fluke chance and the joint bar are the set's luck parts: internal plan only (ENG-352).
  await openSet(page, 'role=investor;plan=internal;set=honest', 'guided')
  const head = page.locator('[data-set-headline]')
  await expect(head.locator('[data-headline-row]')).toHaveCount(2)
  await expect(head.locator('[data-headline-row="base"]')).toContainText('v001')
  await expect(head.locator('[data-headline-value="picked"]')).toHaveText(/%.*\(.*% to .*%\)/)
  await expect(head.locator('[data-headline-band]')).toHaveCount(2)
  await expect(head.locator('[data-forward-line]')).toBeVisible()
  await expect(head.locator('[data-picked-facts]')).toContainText('not charged')
  // Distinct work from the stage counts, in words.
  await expect(page.locator('[data-set-view] [data-stage-counts]')).toHaveText(/^27 variants · \d+ trainings? · \d+ rule sets?$/)
  // The best is never the headline: its row carries the joint bar and the chance it fails, at every depth.
  await expect(page.locator('[data-best-row]')).toHaveCount(1)
  await expect(page.locator('[data-best-row]')).toContainText(/joint bar .* fails out of sample \d+%/)
  await expect(page.locator('[data-overfit]')).toHaveText(/^\d+%$/)
  // The kept variant is not the base: it reads picked after results.
  await expect(page.locator('[data-strip-row][data-kept] [data-picked-after-row]')).toHaveText('Picked after results')
  // No verdict words in the headline.
  await expect(head).not.toContainText(/significant|overfit|passes|fails the/i)
})

test('a variant picked after results says its claims can hold only on the hold-out', async ({ page }) => {
  await openSet(page, 'role=investor;plan=internal;set=honest', 'advanced')
  await expect(page.locator('[data-joint-bar-mark]')).toHaveCount(1)
  const keptLink = page.locator('[data-strip-row][data-kept] a')
  await expect(keptLink).toHaveAttribute('href', /\?variant=v\d{3}$/)
  await page.goto((await keptLink.getAttribute('href'))!)
  await expect(page).toHaveURL(/\?variant=v\d{3}$/)
  await expect(page.locator('[data-picked-after-tag]').first()).toHaveText('Picked after results')
  await page.getByRole('link', { name: 'Checks', exact: true }).click()
  await expect(page.locator('[data-run-report="checks"]')).toBeVisible()
  await expect(page.getByText('Picked after results: can hold only on the hold-out.').first()).toBeVisible()
  await expect(page.locator('[data-family-check][data-check-family="claim"][data-check-state="holds"]')).toHaveCount(0)
  // The receipt counts distinct work; it stands in full on Details.
  await page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name: 'Details' }).click()
  await expect(page.locator('[data-result-block="honesty.envelope"] [data-stage-counts]')).toHaveText(/^27 variants · \d+ trainings? · \d+ rule sets?$/)
})

for (const scheme of ['light', 'dark'] as const) {
  test(`contact sheet: honest set ${scheme}`, async ({ page }) => {
    const sheet = process.env.CONTACT_SHEET_DIR?.trim()
    test.skip(!sheet, 'CONTACT_SHEET_DIR not set')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await openSet(page, 'role=investor;set=honest', 'advanced')
    await page.addStyleTag({ content: 'header { visibility: hidden !important; }' })
    await page.locator('[data-set-view]').screenshot({ path: `${sheet}/honest-set-${scheme}.png`, animations: 'disabled' })
  })
}

const SHEET = process.env.CONTACT_SHEET_DIR?.trim()
for (const scheme of ['light', 'dark'] as const) {
  for (const depth of ['guided', 'lab'] as const) {
    test(`contact sheet: set view ${depth} ${scheme}`, async ({ page }) => {
      test.skip(!SHEET, 'CONTACT_SHEET_DIR not set')
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await openSet(page, 'role=admin;set=partial', depth)
      await page.addStyleTag({ content: 'header { visibility: hidden !important; }' })
      await page.locator('[data-set-view]').screenshot({ path: `${SHEET}/set-view-${depth === 'lab' ? 'full' : depth}-${scheme}.png`, animations: 'disabled' })
    })
  }
}
