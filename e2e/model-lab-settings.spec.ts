import { expect, test, type Page } from './fixtures/test'
import { streamed } from './fixtures/streaming'
import { inOwnWorld } from './fixtures/own-world'
import { openReviewFolds } from './setup/review-folds'

/*
 * B4.8 (ENG-346): presets and model settings drawn from the platform's settings
 * catalogue (fixture: finance-backend `configs/model-lab-settings/v1.json`).
 * Functional only; the UI pass (ENG-347) owns the layout.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SHOTS = process.env.MODEL_LAB_SHOTS?.trim()

async function open(page: Page, settings: 'on' | 'absent', extra = '') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(`settings=${settings}${extra}`)), url: BASE },
  ])
  await page.goto('/lab/new/money?step=stocks')
  await streamed(page)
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

test('with the settings route not served, the section is left out and the quote still prices', async ({ page }) => {
  await open(page, 'absent')
  await expect(page.locator('[data-model-settings]')).toHaveCount(0)
  await expect(summary(page)).toContainText('1 variant')
})

/*
 * ENG-836: "Search settings for me". With its feature closed in the backend's feature catalogue it keeps
 * its served tag and reason; served on (`search=on`) the switch draws, the quote gains its `search` line and
 * the draft sends `search`.
 */
const quoteBody = (page: Page, match: (body: Record<string, unknown>) => boolean) =>
  page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/api/model-lab/quotes') && match(r.postDataJSON() as Record<string, unknown>))

test('search served off: the served Not yet tag and reason, no switch, and no search in the draft', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'on')
  const search = page.locator('[data-model-search]')
  await expect(search).toContainText('Search settings for me')
  await expect(search).toContainText('Not yet')
  await expect(search.getByText('Search settings for me is not available yet.')).toHaveCount(1)
  await expect(search.getByRole('switch')).toHaveCount(0)
  await expect(page.locator('[data-model-settings]')).not.toContainText('Being built')
})

test('search served on: turning it on adds the search line to the quote and sends search in the draft', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'on', ';search=on')
  const section = page.locator('[data-model-settings]')
  const toggle = section.getByRole('switch', { name: 'Search settings for me' })
  await expect(toggle).not.toBeChecked()
  const sent = quoteBody(page, (b) => !!b.search)
  await toggle.check()
  const body = (await sent).postDataJSON() as { search: unknown }
  expect(body.search).toEqual({ catalogue: 1, budget: 20, space: {} })
  // The served budgets, 20 first picked, and the served default ranges on the searched rows.
  await expect(section.getByRole('radiogroup', { name: 'Settings tried per window' }).getByRole('radio', { name: '20' })).toBeChecked()
  const depth = section.locator('[data-hyper-row="gbm.max_depth"]')
  await expect(depth.locator('[data-search-row="range"] input[data-hyper-value]')).toHaveValue('3–9')
  await expect(section.locator('[data-hyper-row="gbm.scale_pos_weight"] [data-search-row="kept"]')).toHaveCount(1)
  await shot(page, 'settings-search-on')

  // A narrowed range and another budget go in the draft as the catalogue spells them.
  const narrowed = quoteBody(page, (b) => JSON.stringify(b.search ?? null).includes('"gbm.max_depth":{"min":4,"max":6}') && (b.search as { budget: number }).budget === 40)
  const input = depth.locator('input[data-hyper-value]')
  await input.fill('4-6')
  await input.press('Enter')
  await section.getByRole('radiogroup', { name: 'Settings tried per window' }).getByRole('radio', { name: '40' }).click()
  await narrowed
  await expect(input).toHaveValue('4–6')

  // The quote draws its search line.
  await page.getByRole('navigation', { name: 'New thesis steps' }).getByRole('button', { name: /Review/ }).click()
  await openReviewFolds(page)
  const line = page.locator('[data-quote-line="search"]').first()
  await expect(line).toContainText('Search · 40 settings per window', { timeout: 30_000 })
  await expect(line).toContainText('Each configuration tried counts as a trial')

  // Off again: the quote on screen has no search line (the draft without it was already priced).
  await page.getByRole('navigation', { name: 'New thesis steps' }).getByRole('button', { name: /Model/ }).click()
  await section.getByRole('switch', { name: 'Search settings for me' }).uncheck()
  await expect(section.locator('[data-search-budget]')).toHaveCount(0)
  await page.getByRole('navigation', { name: 'New thesis steps' }).getByRole('button', { name: /Review/ }).click()
  await openReviewFolds(page)
  await expect(page.getByText('Price by step')).toBeVisible()
  await expect(page.locator('[data-quote-line="search"]')).toHaveCount(0, { timeout: 30_000 })
})

async function againId(page: Page): Promise<string> {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Recent strong performers among my quality stocks/ }).first().click()
  const href = await page.getByRole('link', { name: 'Test again' }).first().getAttribute('href')
  return new URL(href!, BASE).searchParams.get('again')!
}

test('Test again of a searched run: it starts on, as run; while the platform does not search it is held, not run without it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = (search: string) => page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(`role=investor;settings=on;composer=again-search;search=${search}`)), url: BASE }])
  await state('on')
  const id = await againId(page)
  const sent = quoteBody(page, (b) => !!b.search)
  await page.goto(`/lab/new/money?again=${id}&step=model`)
  // Dumped back with its null fields, the run's own search is read and sent as run.
  expect(((await sent).postDataJSON() as { search: unknown }).search).toEqual({ catalogue: 1, budget: 40, space: { 'gbm.max_depth': { min: 4, max: 6 } } })
  await expect(page.locator('[data-model-settings]').getByRole('switch', { name: 'Search settings for me' })).toBeChecked()
  await expect(page.locator('[data-again-held]')).toHaveCount(0)

  await state('off')
  await page.goto(`/lab/new/money?again=${id}&step=model`)
  await expect(page.locator('[data-composer-step="model"] [data-again-held]')).toContainText("This run's model settings can't be sent now")
  await expect(summary(page).locator('[data-composer-status="settings-held"]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
})

test('search on and several values of a searched setting: the served conflict reason, and the quote refuses', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'on', ';search=on')
  const section = page.locator('[data-model-settings]')
  await section.getByRole('switch', { name: 'Search settings for me' }).check()
  await section.getByRole('button', { name: '+ Try several' }).click()
  const depth = section.locator('[data-hyper-row="gbm.max_depth"] input[data-hyper-value]')
  await depth.fill('3, 6')
  await depth.press('Enter')
  await expect(section.locator('[data-search-conflict]')).toContainText('Search settings for me picks values for you; it cannot also try several values of the same setting.')
  await expect(section.locator('[data-hyper-row="gbm.max_depth"] [data-search-row="conflict"]')).toHaveCount(1)
  await expect(summary(page).getByText(/cannot also try several values/).first()).toBeVisible({ timeout: 30_000 })
  await shot(page, 'settings-search-conflict')
})
