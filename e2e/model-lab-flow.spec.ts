import { expect, test, type Page } from '@playwright/test'

/*
 * The Model Lab end to end on its synthetic fixtures: pages, states and the
 * journeys between them. The QA server runs with MODEL_LAB_FIXTURES=true.
 */

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', hasSignals: true },
          { symbol: 'MSFT', name: 'Microsoft Corp.', exchange: 'NASDAQ', hasSignals: true },
        ],
      }),
    })
  )
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function preview(page: Page, state: string, depth?: string) {
  const url = 'http://localhost:3100'
  const cookies = [{ name: 'model_lab_preview', value: state, url }]
  if (depth) cookies.push({ name: 'model_lab_depth', value: depth, url })
  await page.context().addCookies(cookies)
}

test('the home lists theses and opens one with its evidence', async ({ page }) => {
  await page.goto('/models')
  await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
  const depth = page.getByRole('radiogroup', { name: 'How much detail' })
  await expect(depth.locator('[data-segmented-drop]')).toBeVisible()
  await depth.getByRole('radio', { name: 'Guided' }).press('ArrowRight')
  await expect(depth.getByRole('radio', { name: 'Advanced' })).toBeChecked()
  await page.locator('a[href^="/models/theses/"]').first().click()
  await expect(page.getByRole('heading', { name: 'Does it hold up?' })).toBeVisible()
  await expect(page.getByText('not a forecast', { exact: false }).first()).toBeVisible()
})

test('a first test goes from the composer to the run and on to a thesis', async ({ page }) => {
  await page.goto('/models/new')

  const run = page.getByRole('button', { name: /^Run test/ })
  await expect(run).toBeDisabled()
  await expect(page.getByText('Choose at least two stocks')).toBeVisible()

  const search = page.getByLabel('Add a stock')
  for (const symbol of ['AAPL', 'MSFT']) {
    await search.fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
  await expect(page.getByRole('list', { name: 'Chosen stocks' }).getByRole('listitem')).toHaveCount(2)
  await expect(run).toBeEnabled({ timeout: 10_000 })
  await run.click()

  await expect(page).toHaveURL(/\/models\/runs\//)
  await expect(page.getByRole('progressbar', { name: 'Test progress' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your test is ready' })).toBeVisible({ timeout: 60_000 })
  await page.getByRole('link', { name: 'See the evidence' }).click()
  await expect(page.getByRole('heading', { name: 'Does it hold up?' })).toBeVisible()
})

test('a failed run says what happened and that the cost came back', async ({ page }) => {
  await preview(page, 'run=fail')
  await page.goto('/models/new')
  await page.getByRole('button', { name: 'my stocks', exact: true }).click()
  await page.getByRole('button', { name: /US stocks/ }).click()
  const run = page.getByRole('button', { name: /^Run test/ })
  await expect(run).toBeEnabled({ timeout: 10_000 })
  await run.click()
  await expect(page.getByRole('heading', { name: 'The test did not finish' })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('were returned to you')).toBeVisible()
})

test('a set of variants shows a grid and draws pinned cells', async ({ page }) => {
  await page.goto('/models')
  await page.locator('a[href^="/models/theses/"]').first().click()
  await page.getByRole('link', { name: 'Test again' }).first().click()
  await page.getByRole('button', { name: 'two weeks' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: 'a week', exact: true }).click()
  await page.getByRole('button', { name: 'a month', exact: true }).click()
  await expect(page.getByRole('complementary', { name: 'Your test' })).toContainText('3 tests')
})

async function openQuietTests(page: Page) {
  await preview(page, 'role=investor', 'advanced')
  await page.goto('/models')
  await page.getByRole('link', { name: /Quiet, low-volatility stocks/ }).first().click()
  await page.getByRole('link', { name: 'Tests', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tests on this thesis' })).toBeVisible()
}

test('results with gaps say what is not available and never draw what is missing', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Set of variants of 6' }).click()
  await expect(page.getByRole('heading', { name: 'Set of variants', level: 1 })).toBeVisible()
  await expect(page.getByText('It compares with cash', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('There is no single benchmark line for this set.', { exact: false })).toBeVisible()
  await expect(page.getByText('Held-back period: not available yet')).toBeVisible()
  await expect(page.getByText('Sliders to change settings without a new run: not available yet')).toBeVisible()

  // A cell without a number can still be selected; a variant without a series says so.
  await page.getByRole('button', { name: /1 year.*Cash: not available/ }).click()
  await expect(page.getByText('has no daily series to draw', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: /1 year.*The market:/ }).click()
  await page.getByRole('button', { name: /3 years.*The market:/ }).click()
  await expect(page.getByText('each period has its own chart', { exact: false })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Pinned variants against the benchmark' })).toHaveCount(2)

  for (const measure of ['Return after costs', 'Return for the risk taken', 'Held days that gained']) {
    await page.getByRole('button', { name: measure, exact: true }).click()
  }
  await expect(page.getByText('does not measure how often the model predicted correctly', { exact: false })).toBeVisible()
  await expect(page.getByText('The stored per-stock summary could not be read.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Points vs benchmark', exact: true }).click()
  await expect(page.getByText(/The benchmark had no price on 3 of \d+ days/).first()).toBeVisible()
  await expect(page.getByText('The strategy never held a position, so there is nothing to compare.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Return for the risk taken', exact: true }).click()
  await expect(page.getByText('Every daily return was the same, so this ratio is not defined.', { exact: false })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})

test('a result without any benchmark series draws the variants alone and says why', async ({ page }) => {
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Set of variants of 2' }).click()
  await expect(page.getByRole('heading', { name: 'Drawn over time' })).toBeVisible()
  await expect(page.getByText('There is no benchmark line for this result. The stored benchmark series could not be read or does not match the recorded total.')).toBeVisible()
  await expect(page.getByRole('img', { name: /Pinned variants/ })).toHaveCount(0)
  await page.getByRole('table').getByRole('button').first().click()
  await expect(page.getByRole('img', { name: 'Pinned variants', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Lines' }).getByText('Benchmark', { exact: false })).toHaveCount(0)
})

test('a result without proof of every benchmark day opens on returns and says why', async ({ page }) => {
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Set of variants of 4' }).click()
  await expect(page.getByRole('button', { name: 'Return after costs', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('There is no benchmark line for this result. This run did not record whether the benchmark had a price every day', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Points vs benchmark', exact: true }).click()
  await expect(page.getByText('Points vs benchmark is not available for these variants. This run did not record', { exact: false })).toBeVisible()
})

test('results that failed verification say so and offer no retry', async ({ page }) => {
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Set of variants of 5' }).click()
  const alert = page.getByRole('alert').filter({ hasText: 'These results cannot be shown' })
  await expect(alert).toContainText('Trying again will not change this.')
  await expect(alert.getByRole('link', { name: 'All theses' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
})

test('an expired test has its own state and shows no numbers', async ({ page }) => {
  await openQuietTests(page)
  const row = page.getByRole('row').filter({ hasText: 'Expired' })
  await expect(row).toContainText('Not recorded')
  await row.getByRole('link', { name: 'Set of variants of 3' }).click()
  await expect(page.getByRole('heading', { name: 'These results have expired' })).toBeVisible()
  await expect(page.getByText('The cost receipt is not available.', { exact: false })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('img', { name: /Pinned variants/ })).toHaveCount(0)
})

test('panels list, build and open', async ({ page }) => {
  await page.goto('/models/panels')
  await expect(page.getByRole('heading', { name: 'Panels', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'New panel' }).click()
  await expect(page).toHaveURL(/\/models\/panels\/new/, { timeout: 30_000 })
  const create = page.getByRole('button', { name: 'Create panel' })
  await expect(create).toBeDisabled()
  await page.getByLabel('Panel name').fill('E2E panel')
  const models = page.getByRole('button', { pressed: false }).filter({ hasText: 'Logistic regression' })
  await models.nth(0).click()
  await models.nth(0).click()
  await expect(page.getByText('What these models cover')).toBeVisible()
  await create.click()
  await expect(page).toHaveURL(/\/models\/panels\/[0-9a-f-]{36}/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'E2E panel', level: 1 })).toBeVisible()
  for (const tab of ['Models and rule', 'Evidence', 'Alerts']) {
    await page.getByRole('link', { name: tab, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`tab=${tab === 'Models and rule' ? 'models' : tab.toLowerCase()}`))
  }
})

test('alerts can be filtered and marked as read', async ({ page }) => {
  await page.goto('/models/alerts')
  await expect(page.getByRole('heading', { name: 'Alerts', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Mark all as read' }).click()
  await expect(page.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
  await page.getByRole('button', { name: 'Unread' }).click()
  await expect(page.getByText('Nothing matches this filter.')).toBeVisible()
})

test('compare puts two theses side by side', async ({ page }) => {
  await page.goto('/models/compare')
  const boxes = page.getByRole('checkbox')
  await boxes.nth(0).check()
  await boxes.nth(1).check()
  await page.getByRole('button', { name: 'Compare' }).click()
  await expect(page.getByRole('heading', { name: 'Checks' })).toBeVisible()
})

test('admin tools are closed to customers, and admins share and select candidates', async ({ page }) => {
  await page.goto('/models/admin')
  await expect(page.getByText('Not available on your account')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  await page.goto('/models')
  await page.locator('a[href^="/models/theses/"]').first().click()
  await expect(page.getByRole('link', { name: 'Edit thesis' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share with admins' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Select as candidate' })).toHaveCount(0)

  await preview(page, 'role=admin', 'lab')
  await page.reload()
  // The fixture world is shared by the whole run, so a retry may find it shared already.
  const share = page.getByRole('button', { name: 'Share with admins' })
  await expect(share.or(page.getByText('Shared with admins'))).toBeVisible()
  if (await share.isVisible()) {
    await share.click()
    await page.getByRole('button', { name: 'Share', exact: true }).click()
  }
  await expect(page.getByText('Shared with admins')).toBeVisible()

  await page.getByRole('link', { name: 'Admin' }).click()
  await expect(page.getByRole('heading', { name: 'Admin', level: 1 })).toBeVisible()
  await expect(page.getByText(/Shared by You/)).toBeVisible()
  await expect(page.getByText(/Shared by Model review/)).toBeVisible()
  await page.getByRole('link', { name: 'Candidates' }).click()
  await expect(page.getByText(/Approval, deployment and switching a model on or off happen in the backoffice/)).toBeVisible()
  await expect(page.getByText('Waiting for approval').first()).toBeVisible()
  for (const gone of ['Queue', 'Trends', 'Pipeline', 'Access requests', 'Data health'])
    await expect(page.getByRole('link', { name: gone, exact: true })).toHaveCount(0)
})

test('a free account sees the upgrade path, not an empty promise', async ({ page }) => {
  await preview(page, 'plan=free')
  await page.goto('/models')
  await expect(page.getByRole('link', { name: 'Upgrade' })).toBeVisible()
})

for (const width of [320, 390, 768, 1280]) {
  test(`pages do not overflow sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/models', '/models/new', '/models/panels', '/models/alerts', '/models/compare']) {
      await page.goto(path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })
}
