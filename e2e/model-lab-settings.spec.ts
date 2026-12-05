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
  // Priced: the total stands over Run test and Run is on (the old label carried the price).
  await expect(summary(page).locator('[data-composer-total]')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Run test', exact: true }).first()).toBeEnabled({ timeout: 30_000 })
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
  await expect(section.getByRole('radio', { name: 'Custom' })).toHaveCount(0)
  await expect(summary(page)).toContainText('1 variant')
  // Composer5: the model's settings are open, one row each, with no process note (no ticket id, no day-first date).
  const grid = section.locator('[data-model-advanced="gbm"]')
  await expect(grid.locator('[data-hyper-row]').first()).toBeVisible()
  await expect(section).not.toContainText(/ENG-\d+|\b\d{2}\/\d{2}\/\d{4}\b/)
  await expect(section.locator('[data-hyper-legend]')).toContainText('Library default')
  await shot(page, 'settings-on-prudent')

  // Max depth: compare the preset's 3 with the library's 6.
  await section.getByRole('button', { name: '+ Try several' }).click()
  const depth = grid.locator('[data-hyper-row="gbm.max_depth"] input[data-hyper-value]')
  await depth.fill('3, 6')
  await depth.press('Enter')
  await expect(depth).toHaveValue('3, 6')
  await expect(section.getByRole('radio', { name: 'Custom' })).toBeChecked()
  await expect(section).toContainText('From Prudent for few rows.')
  await expect(summary(page)).toContainText('2 variants', { timeout: 30_000 })
  await shot(page, 'settings-on-custom-compared')

  // Picking a preset again clears the changes.
  await section.getByRole('radio', { name: 'Standard' }).click()
  await expect(section.getByRole('radio', { name: 'Custom' })).toHaveCount(0)
  await expect(summary(page)).toContainText('1 variant', { timeout: 30_000 })
})

test('a setting that does not apply stays in place as Off for this setup: svm degree is on only for the poly kernel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'on')
  await page.getByRole('list', { name: 'Model', exact: true }).getByRole('button', { name: /Support vector machine/ }).click()
  const grid = page.locator('[data-model-advanced="svm"]')
  const degree = grid.locator('[data-hyper-row="svm.degree"]')
  await expect(degree.locator('[data-off-setting]')).toHaveCount(1)
  await expect(degree).toContainText('Off for this setup')
  await grid.getByRole('radiogroup', { name: 'Kernel', exact: true }).getByRole('radio', { name: 'Polynomial' }).click()
  await expect(degree.locator('[data-off-setting]')).toHaveCount(0)
  await expect(degree.locator('input[data-hyper-value]')).toBeVisible()
  await shot(page, 'settings-svm-poly')
})

for (const state of ['off', 'absent'] as const) {
  test(`with the settings route ${state}, the section is left out and the quote still prices`, async ({ page }) => {
    await open(page, state)
    await expect(page.locator('[data-model-settings]')).toHaveCount(0)
    await expect(summary(page)).toContainText('1 variant')
  })
}
