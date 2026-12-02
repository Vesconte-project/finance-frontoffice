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
  // A thesis from the list, not an alert that links to one.
  await page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/models/theses/"]').first().click()
  await expect(page.getByRole('heading', { name: 'Each check' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Each check' })).toBeVisible()
})

test('a failed run says what happened and that the cost came back', async ({ page }) => {
  await preview(page, 'run=fail')
  await page.goto('/models/new')
  await page.getByRole('button', { name: 'my stocks', exact: true }).click()
  await page.getByRole('button', { name: /US stocks/ }).click()
  const run = page.getByRole('button', { name: /^Run test/ })
  await expect(run).toBeEnabled({ timeout: 10_000 })
  await run.click()
  await expect(page.getByRole('heading', { name: 'Test stopped', exact: true })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('went back to your allowance', { exact: false })).toBeVisible()
})

test('a set of variants shows a grid and draws pinned cells', async ({ page }) => {
  await page.goto('/models')
  await page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/models/theses/"]').first().click()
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
  await page.getByRole('link', { name: 'Open set of 6 variants' }).click()
  await expect(page.getByRole('heading', { name: 'Set of variants', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Cash: Not calculated\. Compared with cash/ }).first()).toBeVisible()
  await expect(page.getByText('Shared benchmark line', { exact: false })).toBeVisible()
  await expect(page.getByText('No period held back')).toBeVisible()
  await expect(page.getByText('Other settings need a new test')).toBeVisible()

  // A cell without a number can still be selected; a variant without a series says so.
  await page.getByRole('button', { name: /1 year.*Cash: Not calculated/ }).click()
  await expect(page.getByText('The daily series was not kept for this run.')).toBeVisible()
  await page.getByRole('button', { name: /1 year.*The market:/ }).click()
  await page.getByRole('button', { name: /3 years.*The market:/ }).click()
  await expect(page.getByText('2 periods, one chart each')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Pinned variants against the benchmark' })).toHaveCount(2)

  for (const measure of ['Return', 'Sharpe', 'Gaining days']) {
    await page.getByRole('radio', { name: measure, exact: true }).click()
  }
  await expect(page.getByLabel(/^Gaining days: .*does not measure model accuracy/).first()).toBeAttached()
  await expect(page.getByRole('button', { name: /per-stock summary cannot be read/ }).first()).toBeVisible()
  await page.getByRole('radio', { name: 'Points ahead', exact: true }).click()
  await expect(page.getByRole('button', { name: /no price on 3 of \d+ days/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /never held a position/ }).first()).toBeVisible()
  await page.getByRole('radio', { name: 'Sharpe', exact: true }).click()
  await expect(page.getByRole('button', { name: /Daily returns never moved/ }).first()).toBeVisible()
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})

test('a result without any benchmark series draws the variants alone and says why', async ({ page }) => {
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Open set of 2 variants' }).click()
  await expect(page.getByRole('heading', { name: 'Drawn over time' })).toBeVisible()
  await expect(page.getByText('The benchmark line does not match its total.')).toBeVisible()
  await expect(page.getByRole('img', { name: /Pinned variants/ })).toHaveCount(0)
  await page.getByRole('table').getByRole('button').first().click()
  await expect(page.getByRole('img', { name: 'Pinned variants', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Lines' }).getByText('Benchmark', { exact: false })).toHaveCount(0)
})

test('a result without proof of every benchmark day opens on returns and says why', async ({ page }) => {
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Open set of 4 variants' }).click()
  await expect(page.getByRole('radio', { name: 'Return', exact: true })).toBeChecked()
  await expect(page.getByText('Benchmark prices are not confirmed for every day.')).toBeVisible()
  await page.getByRole('radio', { name: 'Points ahead', exact: true }).click()
  await expect(page.getByText('0 of 4 variants on the scale')).toBeVisible()
  await expect(page.getByRole('button', { name: /Not known\. Benchmark prices are not confirmed/ }).first()).toBeVisible()
})

test('results that failed verification say so and offer no retry', async ({ page }) => {
  await openQuietTests(page)
  await page.getByRole('link', { name: 'Open set of 5 variants' }).click()
  const panel = page.locator('[data-prompt-panel][data-status="error"]')
  await expect(panel.getByRole('heading', { name: 'These results failed verification', level: 1 })).toBeVisible()
  await expect(panel).toContainText('Trying again won’t change them.')
  await expect(panel.getByRole('link', { name: 'All theses' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
})

test('an expired test has its own state and shows no numbers', async ({ page }) => {
  await openQuietTests(page)
  const row = page.getByRole('listitem').filter({ hasText: 'Set of 3 variants' })
  await expect(row).toContainText('Expired')
  await expect(row).toContainText('Not recorded')
  await row.getByRole('link', { name: 'Open set of 3 variants' }).click()
  await expect(page.getByRole('heading', { name: 'These results were removed' })).toBeVisible()
  await expect(page.getByText('Removed after its retention period.')).toBeVisible()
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
    // The panel's own tab; the Lab navigation also has an "Alerts" link once every alert is read.
    await page.getByRole('link', { name: tab, exact: true }).and(page.locator('[href*="?tab="]')).click()
    await expect(page).toHaveURL(new RegExp(`tab=${tab === 'Models and rule' ? 'models' : tab.toLowerCase()}`))
  }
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
  await expect(page.getByRole('heading', { name: 'Not open to your account' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  await page.goto('/models')
  await page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/models/theses/"]').first().click()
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
  await expect(page.getByText(/Shared by you/)).toBeVisible()
  await expect(page.getByText(/Shared by Model review/)).toBeVisible()
  await page.getByRole('link', { name: 'Candidates' }).click()
  await expect(page.getByText('Approval happens in the backoffice.')).toBeVisible()
  await expect(page.getByText('Waiting for approval').first()).toBeVisible()
  for (const gone of ['Queue', 'Trends', 'Pipeline', 'Access requests', 'Data health'])
    await expect(page.getByRole('link', { name: gone, exact: true })).toHaveCount(0)
})

test('a free account sees the upgrade path, not an empty promise', async ({ page }) => {
  await preview(page, 'plan=free')
  await page.goto('/models')
  await expect(page.locator('[data-allowance="free"]').getByRole('link', { name: 'See plans' })).toBeVisible()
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
