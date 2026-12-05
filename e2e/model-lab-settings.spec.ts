import { expect, test, type Page } from '@playwright/test'

/*
 * B4.8 (ENG-346): presets and model settings drawn from the platform's settings
 * catalogue (fixture: finance-backend `configs/model-lab-settings/v1.json`).
 * Functional only; the UI pass (ENG-347) owns the layout.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SHOTS = process.env.MODEL_LAB_SHOTS?.trim()

async function open(page: Page, settings: 'on' | 'off' | 'absent') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(`settings=${settings}`), url: BASE },
  ])
  await page.goto('/lab/new?step=stocks')
  await expect(page.getByRole('heading', { name: 'New thesis', level: 1 })).toBeVisible()
  const search = page.getByLabel('Add a stock')
  for (const symbol of ['FXA1', 'FXA2']) {
    await search.fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeVisible({ timeout: 30_000 })
  // The model settings sit on the Model step (FO-3).
  await page.getByRole('navigation', { name: 'New thesis steps' }).getByRole('button', { name: /Model/ }).click()
}

const summary = (page: Page) => page.getByRole('complementary', { name: 'This run' })

async function shot(page: Page, name: string) {
  if (SHOTS) await page.locator('[data-model-settings]').screenshot({ path: `${SHOTS}/${name}.png` })
}

test('the preset starts on the catalogue default; a changed value makes it Custom and a compared value adds variants', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'on')
  const section = page.locator('[data-model-settings]')
  await expect(section).toBeVisible()
  await expect(section.getByRole('radio', { name: 'Prudent for few rows' })).toBeChecked()
  await expect(section.locator('[data-preset-reason]')).not.toBeEmpty()
  await expect(section.getByRole('radio', { name: 'Custom' })).toHaveCount(0)
  await expect(summary(page)).toContainText('1 variant')

  const advanced = section.locator('[data-model-advanced="gbm"]')
  await advanced.locator('summary').click()
  await expect(advanced.locator('[data-model-reason]')).not.toBeEmpty()
  await shot(page, 'settings-on-prudent')

  // Max depth: compare the preset's 3 with the library's 6.
  const depth = advanced.locator('[data-param="gbm.max_depth"]')
  await depth.getByRole('button', { name: '+ Try several' }).click()
  await depth.getByRole('button', { name: '6', exact: true }).click()
  await expect(depth.getByRole('slider')).toHaveCount(2)
  await expect(section.getByRole('radio', { name: 'Custom' })).toBeChecked()
  await expect(section).toContainText('From Prudent for few rows.')
  await expect(summary(page)).toContainText('2 variants', { timeout: 30_000 })
  await shot(page, 'settings-on-custom-compared')

  // Picking a preset again clears the changes.
  await section.getByRole('radio', { name: 'Standard' }).click()
  await expect(section.getByRole('radio', { name: 'Custom' })).toHaveCount(0)
  await expect(summary(page)).toContainText('1 variant', { timeout: 30_000 })
})

test('a setting that does not apply is hidden: svm degree shows only for the poly kernel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'on')
  await page.getByRole('list', { name: 'Model', exact: true }).getByRole('button', { name: 'Support vector machine' }).click()
  const advanced = page.locator('[data-model-advanced="svm"]')
  await advanced.locator('summary').click()
  await expect(advanced.locator('[data-param="svm.degree"]')).toHaveCount(0)
  await advanced.getByRole('radiogroup', { name: 'Kernel', exact: true }).getByRole('radio', { name: 'Polynomial' }).click()
  await expect(advanced.locator('[data-param="svm.degree"]')).toHaveCount(1)
  await shot(page, 'settings-svm-poly')
})

for (const state of ['off', 'absent'] as const) {
  test(`with the settings route ${state}, the section is left out and the quote still prices`, async ({ page }) => {
    await open(page, state)
    await expect(page.locator('[data-model-settings]')).toHaveCount(0)
    await expect(summary(page)).toContainText('1 variant')
  })
}
