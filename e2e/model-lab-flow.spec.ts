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

test('the home lists theses and opens one; the detail switch on its latest run adds figures', async ({ page }) => {
  await page.goto('/lab')
  await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
  // A thesis from the list, not an alert that links to one; by name, since the list is grouped by job.
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Quiet, low-volatility/ }).first().click()
  const latest = page.getByRole('region', { name: 'Latest run' })
  await expect(latest).toBeVisible()
  await expect(page.getByText('Not a forecast', { exact: false }).first()).toBeVisible()
  // The switch sits in the header of the block it changes (FV-29), and is remembered.
  const detail = latest.getByRole('radiogroup', { name: 'Detail' })
  await expect(detail.locator('[data-segmented-drop]')).toBeVisible()
  await expect(detail.getByRole('radio')).toHaveText(['Guided', 'Advanced'])
  await expect(latest.getByLabel(/^Sharpe: /)).toHaveCount(0)
  await detail.getByRole('radio', { name: 'Guided' }).press('ArrowRight')
  await expect(detail.getByRole('radio', { name: 'Advanced' })).toBeChecked()
  await expect(latest.getByLabel(/^Sharpe: /)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Latest run' }).getByRole('radio', { name: 'Advanced' })).toBeChecked()
})

test('a first test goes from the composer to the run and on to its results and its thesis', async ({ page }) => {
  // The composer is a stepper (FO-3): the stocks are chosen on their own step.
  await page.goto('/lab/new?step=stocks')

  const run = page.getByRole('button', { name: /^Start run/ })
  await expect(run).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'No stocks chosen yet' })).toBeVisible()

  const search = page.getByLabel('Add a stock')
  for (const symbol of ['AAPL', 'MSFT']) {
    await search.fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
  await expect(page.getByRole('list', { name: 'Chosen stocks' }).getByRole('listitem')).toHaveCount(2)
  await expect(run).toBeEnabled({ timeout: 10_000 })
  await run.click()

  await expect(page).toHaveURL(/\/lab\/runs\//)
  await expect(page.getByRole('progressbar', { name: 'Run progress' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Run finished' })).toBeVisible({ timeout: 60_000 })
  // A single run opens its results too, under the same kind of address. (The fixture
  // world of the BFF route that ran it is not the page's, so the link is checked, not followed.)
  await expect(page.getByRole('link', { name: 'Open results' })).toHaveAttribute('href', /^\/lab\/runs\/[0-9a-f-]{36}$/)
  await page.getByRole('link', { name: 'Open thesis' }).click()
  await expect(page.getByRole('heading', { name: 'Runs', level: 2 })).toBeVisible()
})

test('a failed run says what happened and that the cost came back', async ({ page }) => {
  await preview(page, 'run=fail')
  await page.goto('/lab/new?step=stocks')
  const search = page.getByLabel('Add a stock')
  for (const symbol of ['AAPL', 'MSFT']) {
    await search.fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
  const run = page.getByRole('button', { name: /^Start run/ })
  await expect(run).toBeEnabled({ timeout: 10_000 })
  await run.click()
  await expect(page.getByRole('heading', { name: 'Run stopped', exact: true })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('went back to your allowance', { exact: false })).toBeVisible()
})

test('a set of variants shows a grid and draws pinned cells', async ({ page }) => {
  await page.goto('/lab')
  // By name: the list's order follows how long ago each thesis was run, which moves with the clock.
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Recent strong performers among my quality stocks/ }).first().click()
  await page.getByRole('link', { name: 'Test again' }).first().click()
  await page.getByRole('button', { name: 'two weeks' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: 'a week', exact: true }).click()
  await page.getByRole('button', { name: 'a month', exact: true }).click()
  await expect(page.getByRole('complementary', { name: 'Your run' })).toContainText('3 variants')
})

async function openQuietTests(page: Page) {
  await preview(page, 'role=investor', 'advanced')
  await page.goto('/lab')
  await page.getByRole('link', { name: /Quiet, low-volatility stocks/ }).first().click()
  // The runs are a block of the thesis page, not a tab.
  await expect(page.getByRole('heading', { name: 'Runs', level: 2 })).toBeVisible()
}

/**
 * A set opens on its Overview, led by one variant (FO-4). The round-3 Variants page is the
 * setting grid; the full set view and its results stand on the Details tab.
 */
async function openSetVariants(page: Page, link: string) {
  await page.getByRole('link', { name: link }).click()
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name: 'Details' }).click()
  await expect(page.locator('[data-report-details] [data-set-strip]')).toBeVisible()
}

test('results with gaps say what is not available and never draw what is missing', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await openQuietTests(page)
  await openSetVariants(page, 'Open set of 6 variants')
  await expect(page.getByRole('heading', { name: /^([A-Z][a-z]{2} \d{1,2} run|Run)$/, level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Cash: Not calculated\. Compared with cash/ }).first()).toBeVisible()
  await expect(page.getByText('Shared benchmark line', { exact: false })).toBeVisible()
  await expect(page.getByText('No period held back')).toBeVisible()
  await expect(page.getByText('Other settings need a new run')).toBeVisible()

  // A cell without a number can still be selected; a variant without a series says so.
  await page.getByRole('button', { name: /1 year.*Cash: Not calculated/ }).click()
  await expect(page.getByText('The daily series was not kept for this run.')).toBeVisible()
  await page.getByRole('button', { name: /1 year.*The market:/ }).click()
  await page.getByRole('button', { name: /3 years.*The market:/ }).click()
  await expect(page.getByText('2 periods, one chart each')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Pinned variants against the benchmark' })).toHaveCount(2)

  for (const measure of ['Return', 'Sharpe', 'Gaining days']) {
    await page.getByRole('radiogroup', { name: 'Measure', exact: true }).getByRole('radio', { name: measure, exact: true }).click()
  }
  await expect(page.getByLabel(/^Gaining days: .*does not measure model accuracy/).first()).toBeAttached()
  await expect(page.getByRole('button', { name: /per-stock summary cannot be read/ }).first()).toBeVisible()
  await page.getByRole('radiogroup', { name: 'Measure', exact: true }).getByRole('radio', { name: 'Points ahead', exact: true }).click()
  await expect(page.getByRole('button', { name: /no price on 3 of \d+ days/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /never held a position/ }).first()).toBeVisible()
  await page.getByRole('radiogroup', { name: 'Measure', exact: true }).getByRole('radio', { name: 'Sharpe', exact: true }).click()
  await expect(page.getByRole('button', { name: /Daily returns never moved/ }).first()).toBeVisible()
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})

test('a result without any benchmark series draws the variants alone and says why', async ({ page }) => {
  await openQuietTests(page)
  await openSetVariants(page, 'Open set of 2 variants')
  await expect(page.getByRole('heading', { name: 'Drawn over time' })).toBeVisible()
  // Details shows the set view beside the full return, so the same reason stands in more than one block.
  await expect(page.locator('[data-report-details]').getByText('The benchmark line does not match its total.').first()).toBeVisible()
  await expect(page.getByRole('img', { name: /Pinned variants/ })).toHaveCount(0)
  await page.getByRole('table').getByRole('button').first().click()
  await expect(page.getByRole('img', { name: 'Pinned variants', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Lines' }).getByText('Benchmark', { exact: false })).toHaveCount(0)
})

test('a result without proof of every benchmark day opens on returns and says why', async ({ page }) => {
  await openQuietTests(page)
  await openSetVariants(page, 'Open set of 4 variants')
  await expect(page.getByRole('radiogroup', { name: 'Measure', exact: true }).getByRole('radio', { name: 'Return', exact: true })).toBeChecked()
  // Details shows the set view beside the full return, so the same reason stands in more than one block.
  await expect(page.locator('[data-report-details]').getByText('Benchmark prices are not confirmed for every day.').first()).toBeVisible()
  await page.getByRole('radiogroup', { name: 'Measure', exact: true }).getByRole('radio', { name: 'Points ahead', exact: true }).click()
  await expect(page.locator('[data-set-strip] [data-dot-cell="netReturn"]')).toHaveCount(4)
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

test('an expired run has its own state and shows no numbers', async ({ page }) => {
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

test('panels list, build and open as one page with its blocks in order', async ({ page }) => {
  await page.goto('/lab/panels')
  await expect(page.getByRole('heading', { name: 'Panels', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'New panel' }).click()
  await expect(page).toHaveURL(/\/lab\/panels\/new/, { timeout: 30_000 })
  const create = page.getByRole('button', { name: 'Create panel' })
  await expect(create).toBeDisabled()
  await page.getByLabel('Panel name').fill('E2E panel')
  const models = page.getByRole('button', { pressed: false }).filter({ hasText: 'Logistic regression' })
  await models.nth(0).click()
  await models.nth(0).click()
  await expect(page.getByText('What these models cover')).toBeVisible()
  await create.click()
  await expect(page).toHaveURL(/\/lab\/panels\/[0-9a-f-]{36}/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'E2E panel', level: 1 })).toBeVisible()
  // Depth changes nothing a customer sees on a panel, so there is no switch here.
  await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
  // No tab row: the former tabs are blocks, and "Alerts" is not one of them.
  await expect(page.locator('[href*="?tab="]')).toHaveCount(0)
  const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
  const order = ['Flags today', 'Members and rule', 'Replay', 'Schedule and triggers'].map((h) => headings.indexOf(h))
  expect(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1]))).toBe(true)
})

test('admin tools are closed to customers; admins review read-only, with no way to put a model forward', async ({ page }) => {
  await page.goto('/lab/review')
  await expect(page.getByRole('heading', { name: 'Not open to your account' })).toBeVisible()
  await page.goto('/lab')
  // No way in for a customer: the home's Review link is an admin's only.
  await expect(page.locator('[data-review-link]')).toHaveCount(0)
  await page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/lab/theses/"]').first().click()
  await expect(page.getByRole('link', { name: 'Edit thesis' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share with admins' })).toHaveCount(0)

  await preview(page, 'role=admin', 'lab')
  await page.reload()
  // ADMIN_REVIEW_SERVED since F5.1: Share shows; Select as candidate is gone (410 owner_must_propose).
  await expect(page.getByRole('button', { name: 'Share with admins' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Select as candidate' })).toHaveCount(0)
  // Review is reached from the Lab home (no row of places, FV-32).
  await page.goto('/lab')
  await expect(page.locator('[data-review-link]')).toHaveAttribute('href', '/lab/review')

  await page.goto('/lab/review')
  await expect(page.getByRole('heading', { name: 'Review', level: 1 })).toBeVisible()
  await expect(page.getByText(/Shared by another admin/).first()).toBeVisible()
  await expect(page.getByText(/Approval happens in the backoffice\./)).toBeVisible()
  await expect(page.getByText('Waiting for review').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /candidate|put forward|approve/i })).toHaveCount(0)
  for (const gone of ['Queue', 'Trends', 'Pipeline', 'Access requests', 'Data health'])
    await expect(page.getByRole('link', { name: gone, exact: true })).toHaveCount(0)

  // One candidate: required checks, ledger, hold-out access, lifecycle; no approve button.
  await page.locator('[data-candidate-link]').first().click()
  await expect(page.getByRole('heading', { name: 'Claims on the hold-out' })).toBeVisible()
  await expect(page.locator('[data-candidate-claims] [data-claim]')).toHaveCount(3)
  await expect(page.getByRole('heading', { name: 'Trial ledger' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Hold-out access' })).toBeVisible()
  await expect(page.locator('[data-lifecycle] li')).toHaveCount(4)
  await expect(page.locator('[data-missing-value][data-reason="No active model"]')).toHaveCount(1)
  await expect(page.locator('[data-model-card]')).toBeVisible()
  await expect(page.getByRole('button', { name: /approve|propose|withdraw/i })).toHaveCount(0)
})

test('models: the owner reads a card, proposes with the consent text shown, then withdraws for good', async ({ page }) => {
  await page.goto('/lab/models')
  await expect(page.getByRole('heading', { name: 'Models', level: 1 })).toBeVisible()
  await expect(page.locator('[data-model-row]')).toHaveCount(3)
  // The model kept on the set (v002) has its hold-out opened and a judged claim.
  await page.locator('[data-model-row]').filter({ hasText: 'v002' }).getByRole('link').click()
  await expect(page.locator('[data-model-card]')).toBeVisible()
  // No score; every null line is a dashed mark with its reason.
  await expect(page.getByText(/score/i)).toHaveCount(0)
  await expect(page.locator('[data-model-card] [data-missing-value][data-reason="On the run page"]')).toHaveCount(3)
  await expect(page.locator('[data-card-claims] [data-claim]')).toHaveCount(3)

  await page.locator('[data-propose]').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('[data-consent-text="propose-v1"]')).toContainText('I ask Vesconte to review this model for production.')
  const send = dialog.locator('[data-consent-propose]')
  await expect(send).toBeDisabled()
  await dialog.getByRole('checkbox', { name: 'I agree to this text' }).check()
  await send.click()
  await expect(page.locator('[data-proposal="proposed"]')).toContainText('Review waiting')

  await page.locator('[data-withdraw]').click()
  // The propose dialog stays in the DOM (inert) while it closes: name the one that just opened.
  await expect(page.getByRole('dialog', { name: /^Withdraw/ })).toContainText('can’t be proposed again')
  await page.locator('[data-withdraw-confirm]').click()
  await expect(page.locator('[data-proposal="withdrawn"]')).toContainText('Withdrawn')
  await expect(page.locator('[data-propose]')).toHaveCount(0)
})

test('models: a model with a sealed hold-out says how to get there instead of offering Propose', async ({ page }) => {
  await page.goto('/lab/models')
  await page.locator('[data-model-row]').filter({ hasText: 'Earlier keep' }).getByRole('link').click()
  await expect(page.locator('[data-proposal="not-ready"]')).toBeVisible()
  await expect(page.locator('[data-propose]')).toHaveCount(0)
})

test('a free account sees the upgrade path, not an empty promise', async ({ page }) => {
  await preview(page, 'plan=free')
  await page.goto('/lab')
  await expect(page.locator('[data-allowance="free"]').getByRole('link', { name: 'See plans' })).toBeVisible()
})

for (const width of [320, 390, 768, 1280]) {
  test(`pages do not overflow sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/lab', '/lab/new', '/lab/panels', '/alerts', '/lab/review', '/lab/models']) {
      await page.goto(path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })
}
