import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/*
 * The Feature Lab v1 (FO-8, N-decisions §6) on the fixture server: Catalogue, Dossier and Sets,
 * read-only, drawn from the capabilities payload as served (finance-backend 483d953). The v1
 * payload has no feature definitions, so they read "Needs data"; statistics are tagged.
 */

async function preview(page: Page, state: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url }])
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('the catalogue lists the served families and features, with tags and no invented definitions', async ({ page }) => {
  await page.goto('/lab/features')
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
  // Round-3 FeaturesCatalogue: Model Lab / Feature Lab, then the title; no Lab-wide row (FV-32).
  const path = page.getByRole('navigation', { name: 'Path' })
  await expect(path.getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  await expect(path.getByText('Feature Lab')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('[data-in-runs]')).toHaveText('14 in runs today')
  const families = page.getByRole('navigation', { name: 'Families' })
  for (const id of ['Always in', 'Momentum', 'Quality', 'Value', 'Volatility', 'Liquidity', 'Growth']) await expect(families.locator(`[data-family-card="${id}"]`)).toBeVisible()
  await expect(families.locator('[data-family-card="Value"]')).toContainText('Needs data')
  await expect(families.locator('[data-family-card="Quality"]')).toContainText('Not yet')
  await expect(page.locator('[data-feature-row]')).toHaveCount(14)
  await expect(page.locator('[data-catalogue-tags]')).toContainText('Needs data')
  await expect(page.locator('[data-catalogue-tags]')).toContainText('Statistics')
  await expect(page.locator('[data-not-in-v1]')).toContainText('Not in version one')
})

test('a family card filters the list; an empty family shows its empty state and the way back', async ({ page }) => {
  await page.goto('/lab/features')
  await page.locator('[data-family-card="Momentum"]').click()
  await expect(page).toHaveURL(/family=Momentum/)
  await expect(page.locator('[data-feature-row]')).toHaveCount(6)
  await page.goto('/lab/features?family=Growth')
  await expect(page.getByText('Family has no features')).toBeVisible()
  await page.getByRole('link', { name: 'Show all families' }).click()
  await expect(page.locator('[data-feature-row]')).toHaveCount(14)
})

test('a row opens the dossier: family, runs, jobs, and tagged statistics', async ({ page }) => {
  await page.goto('/lab/features')
  await page.locator('[data-feature-row="ret_20d"]').click()
  await expect(page).toHaveURL(/\/lab\/features\/ret_20d$/)
  await expect(page.getByRole('heading', { name: 'ret_20d', level: 1 })).toBeVisible()
  await expect(page.locator('[data-dossier-facts]')).toContainText('Momentum')
  await expect(page.locator('[data-dossier-facts]')).toContainText('With Momentum')
  // Which jobs take a feature is not served: not evaluated, tagged, never inferred (review C6).
  const jobs = page.getByRole('region', { name: 'Jobs that can use it' })
  await expect(jobs).toHaveAttribute('data-block-state', 'not_evaluated')
  await expect(jobs).toContainText('Not yet')
  await expect(page.locator('[data-dossier-stats] [data-block-state="not_evaluated"]')).toHaveCount(4)
})

test('an unknown feature is not found', async ({ page }) => {
  await page.goto('/lab/features/not_a_feature')
  await expect(page.getByText('Not in your Model Lab')).toBeVisible()
})

test('sets: the three families a run can take today; your own sets are tagged', async ({ page }) => {
  await page.goto('/lab/features/sets')
  await expect(page.locator('[data-feature-set]')).toHaveCount(3)
  await expect(page.locator('[data-sets-tags]')).toContainText('Not yet')
})

test('capabilities not served: the Feature Lab says it is not open yet', async ({ page }) => {
  await preview(page, 'capabilities=absent')
  await page.goto('/lab/features')
  await expect(page.getByText('Features, their links and sets')).toBeVisible()
})

test('capabilities fail: an error with a retry, inside the frame', async ({ page }) => {
  await preview(page, 'capabilities=fail')
  await page.goto('/lab/features')
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

for (const width of [390, 320]) {
  test(`at ${width} px the catalogue does not overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/lab/features')
    await expect(page.locator('[data-feature-row]').first()).toBeVisible()
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  })
}

test('a feature dossier fits one screen plus one fold on a phone (FV-35)', async ({ page }) => {
  for (const state of ['capabilities=v1', 'capabilities=rich']) {
    await preview(page, state)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/lab/features/adv_20')
    await streamed(page)
    await expect(page.locator('[data-dossier-facts]')).toBeVisible()
    const bottom = await page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))
    expect(bottom).toBeLessThan(1700)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  }
})

test('with no Lab-wide row, the composer’s Features step is the way into the Feature Lab (round-3 HomeMap)', async ({ page }) => {
  await page.goto('/lab/new?step=features')
  const open = page.getByRole('link', { name: 'Open Feature Lab' })
  await expect(open).toHaveAttribute('href', '/lab/features')
  await open.click()
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
})
