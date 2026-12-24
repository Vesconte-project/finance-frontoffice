import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { openByAddress, RUN_ADDRESS, THESIS_ADDRESS } from './fixtures/open-by-address'
import { streamed } from './fixtures/streaming'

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
          { id: 'AAPL', kind: 'company', name: 'Apple Inc.', exchange: 'NASDAQ', hasSignals: true },
          { id: 'MSFT', kind: 'company', name: 'Microsoft Corp.', exchange: 'NASDAQ', hasSignals: true },
        ],
      }),
    })
  )
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function preview(page: Page, state: string) {
  const url = 'http://localhost:3100'
  await page.context().addCookies([{ name: 'model_lab_preview', value: state, url }])
}

test('the home lists theses and opens one; its latest run shows every served figure with no detail switch (FV-38)', async ({ page }) => {
  await page.goto('/lab')
  await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
  // A thesis from the list, not an alert that links to one; by name, since the list is grouped by job.
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Quiet, low-volatility/ }).first().click()
  const latest = page.getByRole('region', { name: 'Latest run' })
  await expect(latest).toBeVisible()
  await expect(page.getByText('Not a forecast', { exact: false }).first()).toBeVisible()
  // No detail switch (FV-38): the figures Advanced used to add are on the page for every reader,
  // and a depth cookie left by an older visit changes nothing.
  await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
  await expect(latest.getByLabel(/^Sharpe: /)).toBeVisible()
  await page.context().addCookies([{ name: 'model_lab_depth', value: 'guided', url: 'http://localhost:3100' }])
  await page.reload()
  await expect(page.getByRole('region', { name: 'Latest run' }).getByLabel(/^Sharpe: /)).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
})

test('a first test goes from the composer to the run and on to its results and its thesis', async ({ page }) => {
  // The composer is a stepper (FO-3): the stocks are chosen on their own step.
  await page.goto('/lab/new?step=stocks')

  const run = page.getByRole('button', { name: 'Run test', exact: true })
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
  const run = page.getByRole('button', { name: 'Run test', exact: true })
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
  await page.getByRole('button', { name: '10 trading days' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: '5 trading days', exact: true }).click()
  await page.getByRole('button', { name: '20 trading days', exact: true }).click()
  await expect(page.getByRole('complementary', { name: 'This run' })).toContainText('3 variants')
})

// The served reasons, as the set view said them: cash has no points ahead; unconfirmed benchmark days are not known.
const GAP_REASON_6 = 'Not calculated'
const GAP_REASON_4 = 'Not known'

async function openQuietTests(page: Page) {
  await preview(page, 'role=investor')
  await page.goto('/lab')
  await openByAddress(page, page.getByRole('link', { name: /Quiet, low-volatility stocks/ }).first(), THESIS_ADDRESS)
  // The runs are a block of the thesis page, not a tab.
  await expect(page.getByRole('heading', { name: 'Runs', level: 2 })).toBeVisible()
}

/**
 * A set opens on its Overview, led by one variant (FO-4); its variants page is the round-3
 * RunSet board: "By setting", one cell per variant. The first rebuild's set view (strip, pinned
 * charts, measure switch) stood on the Details tab, which no board draws (FV-36).
 */
async function openSetVariants(page: Page, link: string) {
  await openByAddress(page, page.getByRole('link', { name: link }), RUN_ADDRESS)
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await page.locator('[data-variants-link]').click()
  await expect(page).toHaveURL(/\?tab=variants$/)
  await expect(page.locator('[data-setting-grid]')).toBeVisible()
}

/** The grid cells whose points are not served: each keeps its place with the served reason. */
const gaps = (page: Page) => page.locator('[data-setting-grid] [data-grid-cell]:not([data-grid-cell="empty"]) [data-grid-points] [data-missing-value]')

test('results with gaps say what is not available and never draw what is missing', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await openQuietTests(page)
  await openSetVariants(page, 'Open set of 6 variants')
  await expect(page.locator('[data-setting-grid] [data-grid-cell]')).toHaveCount(6)
  // A cell without points keeps its place with the reason the run serves, never a 0 or a bar.
  expect(await gaps(page).count()).toBeGreaterThan(0)
  for (const gap of await gaps(page).all()) await expect(gap).toHaveAttribute('data-reason', GAP_REASON_6)
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})

test('a result without any benchmark series still draws every variant in its cell', async ({ page }) => {
  await openQuietTests(page)
  await openSetVariants(page, 'Open set of 2 variants')
  await expect(page.locator('[data-setting-grid] [data-grid-cell]')).toHaveCount(2)
  await expect(page.locator('[data-kept-card] [data-kept-points]')).toBeVisible()
})

test('a result without proof of every benchmark day says so in each cell it cannot fill', async ({ page }) => {
  await openQuietTests(page)
  await openSetVariants(page, 'Open set of 4 variants')
  await expect(page.locator('[data-setting-grid] [data-grid-cell]')).toHaveCount(4)
  expect(await gaps(page).count()).toBeGreaterThan(0)
  for (const gap of await gaps(page).all()) await expect(gap).toHaveAttribute('data-reason', GAP_REASON_4)
})

test('results that failed verification say so and offer no retry', async ({ page }) => {
  await openQuietTests(page)
  await openByAddress(page, page.getByRole('link', { name: 'Open set of 5 variants' }), RUN_ADDRESS)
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
  await openByAddress(page, row.getByRole('link', { name: 'Open set of 3 variants' }), RUN_ADDRESS)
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
  // No depth modes anywhere (FV-38), so there is no switch here.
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

  await preview(page, 'role=admin')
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

// ENG-825: a 1920 × 1200 laptop at 150% Windows scaling gives about 1265–1280 CSS px; it gets the
// desktop layout (rail beside the theses). A landscape tablet (1180 px) keeps the stacked one.
for (const [width, beside] of [[1200, true], [1265, true], [1180, false]] as const) {
  test(`home rail ${beside ? 'sits beside' : 'stacks under'} the theses at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/lab')
    await streamed(page)
    await expect(page.locator('[data-home-theses]')).toBeVisible()
    const theses = await page.locator('[data-home-theses]').boundingBox()
    const kept = await page.locator('[data-rail-part="kept"]').boundingBox()
    expect(theses && kept).toBeTruthy()
    if (beside) {
      expect(kept!.x).toBeGreaterThanOrEqual(theses!.x + theses!.width)
      expect(Math.abs(kept!.y - theses!.y)).toBeLessThan(8)
    } else {
      expect(kept!.y).toBeGreaterThanOrEqual(theses!.y + theses!.height)
    }
  })
}

for (const width of [320, 390, 768, 1200, 1265, 1280]) {
  test(`pages do not overflow sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    // The run report and compare hold the densest xl: grids, narrowest between 1200 and 1279 px.
    const run = `/lab/runs/${fixtureId('test:one-2')}`
    const compare = `/lab/compare?runs=${fixtureId('test:one-1')},${fixtureId('test:one-4')}`
    for (const path of ['/lab', '/lab/new', '/lab/panels', '/alerts', '/lab/review', '/lab/models', run, compare]) {
      await page.goto(path)
      await streamed(page)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })
}
