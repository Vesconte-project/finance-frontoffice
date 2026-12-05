import { expect, test } from '@playwright/test'

/*
 * Models on the fixtures (MODEL_LAB_FIXTURES=true): kept models grouped by job, each
 * with its served question and its measure tagged "Not yet" (the platform does not name
 * it), the job filter only with two jobs, and the one "Combine models" row that is not
 * built yet.
 */

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('models group by job, each with its question, its measure tagged Not yet, and Combine models is Not yet', async ({ page }) => {
  await page.goto('/lab/models')
  await expect(page.getByRole('heading', { name: 'Models', level: 1 })).toBeVisible()
  const groups = page.locator('[data-job-group]')
  await expect(groups).toHaveCount(2)
  await expect(page.locator('[data-job-group="beat"]')).toContainText('Will it do better than the benchmark?')
  // The platform does not serve a job's measure: a tag, never a measure stated as fact.
  for (const job of ['beat', 'rise']) await expect(page.locator(`[data-job-group="${job}"] [data-job-measure]`)).toContainText('Not yet')
  await expect(page.locator('[data-job-group]').first()).not.toContainText(/Measured by|Hit rate|Points ahead of SPY/)
  const combine = page.locator('[data-combine-models]')
  await expect(combine).toContainText('Combine models')
  await expect(combine).toContainText('Not yet')
  await expect(combine.getByRole('link')).toHaveCount(0)
  await expect(combine.getByRole('button')).toHaveCount(0)
})

test('the job filter shows one job at a time', async ({ page }) => {
  await page.goto('/lab/models')
  await page.getByRole('radiogroup', { name: 'Job' }).getByRole('radio', { name: 'Go up' }).click()
  await expect(page).toHaveURL(/job=rise/)
  await expect(page.locator('[data-job-group]')).toHaveCount(1)
})

test('a model card opens under its job and keeps its content', async ({ page }) => {
  await page.goto('/lab/models')
  await page.locator('[data-model-row]').first().getByRole('link').first().click()
  await expect(page.locator('[data-model-card]')).toBeVisible()
  await expect(page.locator('.sentence')).toBeVisible()
})

test('with no kept model the page links to a new thesis', async ({ page }) => {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('account=empty'), url: process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100' }])
  await page.goto('/lab/models')
  await expect(page.getByRole('heading', { name: 'No models yet' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'New thesis' }).last()).toHaveAttribute('href', '/lab/new')
  await expect(page.locator('[data-job-group]')).toHaveCount(0)
})
