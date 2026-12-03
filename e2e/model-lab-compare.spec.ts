import { expect, test, type Page } from '@playwright/test'

/*
 * Compare runs (F2.4, plan Phase 2 exit criterion 4) on the synthetic fixtures. The
 * four facts come first; two runs of one thesis on the same facts get one axis and
 * A − B with its range; runs whose facts differ keep their own charts and get no
 * difference figure. Reached from a run and from a thesis's runs, never a nav item.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.context().addCookies([
    { name: 'model_lab_preview', value: 'thesis=full', url: BASE },
    { name: 'model_lab_depth', value: 'advanced', url: BASE },
  ])
})

async function quietRun(page: Page) {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Quiet, low-volatility/ }).first().click()
  await page.getByRole('link', { name: /^Open single run/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: /^Run of/ })).toBeVisible()
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

test('two runs of one thesis on the same facts: one axis, A − B with its 90% range, paired years, only differing settings', async ({ page }) => {
  await quietRun(page)
  await page.getByRole('link', { name: 'Compare with…' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  // This thesis first.
  const picker = page.locator('[data-run-picker]')
  await expect(picker.locator('h3').first()).toHaveText('This thesis')
  await picker.getByRole('link', { name: /Set of 4 variants/ }).click()
  // A set asks for its variant.
  await expect(page.getByRole('heading', { name: 'Pick a variant for B' })).toBeVisible()
  await page.getByRole('list', { name: 'Variants' }).getByRole('link', { name: /v002/ }).click()

  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'yes')
  const facts = page.locator('[data-fact]')
  await expect(facts).toHaveCount(4)
  for (const fact of ['period', 'snapshot', 'benchmark', 'costs']) await expect(page.locator(`[data-fact="${fact}"]`)).toHaveAttribute('data-state', 'same')
  await expect(page.locator('[data-overlay]')).toBeVisible()
  await expect(page.locator('[data-side-by-side]')).toHaveCount(0)
  const difference = page.locator('[data-difference]')
  await expect(difference.locator('[data-range-row]')).toHaveCount(2)
  await expect(difference.locator('[data-range]').first()).toBeVisible()
  await expect(page.locator('[data-difference-chart] [data-band]')).toHaveCount(1)
  await expect(page.locator('[data-paired-years] li').first()).toBeVisible()
  // Only settings that differ, both sides named.
  const rows = page.locator('[data-config-diff] tbody tr')
  expect(await rows.count()).toBeGreaterThan(0)
  // No verdict words in what the page says about the two runs (the thesis sentence is the reader's own).
  for (const block of ['[data-facts]', '[data-difference]', '[data-config-diff]']) await expect(page.locator(block)).not.toContainText(/\b(better|worse|winner|beats|significant)\b/i)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('runs whose facts differ: facts marked, charts side by side, no difference figure', async ({ page }) => {
  await quietRun(page)
  await page.getByRole('link', { name: 'Compare with…' }).click()
  // A run of another thesis: another data snapshot.
  const picker = page.locator('[data-run-picker]')
  const other = picker.locator('[data-picker-group="other"]').first()
  await other.getByRole('link', { name: /Single run/ }).first().click()

  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'no')
  await expect(page.locator('[data-fact="snapshot"]')).toHaveAttribute('data-state', 'differs')
  await expect(page.locator('[data-fact="snapshot"]').getByRole('img', { name: 'Differs' })).toBeVisible()
  await expect(page.locator('[data-side-by-side] figure')).toHaveCount(2)
  await expect(page.locator('[data-overlay]')).toHaveCount(0)
  await expect(page.locator('[data-difference]')).toHaveCount(0)
  await expect(page.locator('[data-difference-chart]')).toHaveCount(0)
  await expect(page.locator('[data-no-difference]')).toHaveAttribute('data-no-difference', 'not_comparable')
  await expect(page.locator('[data-no-difference]')).toContainText('Differs on data snapshot')
  // B can be changed; the run pages are one click away.
  await expect(page.locator('[data-compare-side="B"]').getByRole('link', { name: 'Change' })).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a thesis offers Compare on its finished runs', async ({ page }) => {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Quiet, low-volatility/ }).first().click()
  await page.getByRole('link', { name: /^Compare single run/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  await expect(page.locator('[data-run-picker]')).toBeVisible()
})
