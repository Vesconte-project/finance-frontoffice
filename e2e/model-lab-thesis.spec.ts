import { expect, test, type Page } from '@playwright/test'

/*
 * The thesis, results and run screens of the Model Lab on their synthetic fixtures:
 * the visuals that answer each question, the states, and the contract rules they
 * keep (no benchmark named that the evidence does not carry, no colour for
 * magnitude, no backend text for a failure).
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [{ symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', hasSignals: true }, { symbol: 'MSFT', name: 'Microsoft Corp.', exchange: 'NASDAQ', hasSignals: true }] }),
    })
  )
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function preview(page: Page, state: string, depth = 'advanced') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: state, url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
  ])
}

async function openThesis(page: Page, name: RegExp, tab?: string) {
  await page.goto('/models')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name }).first().click()
  await expect(page.getByRole('navigation', { name: 'Thesis sections' })).toBeVisible()
  if (tab) await page.getByRole('navigation', { name: 'Thesis sections' }).getByRole('link', { name: tab, exact: true }).click()
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

test('evidence: the checks, the change and the chart answer first, with no benchmark the contract does not name', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Recent strong performers/)
  const checks = page.getByRole('region', { name: 'Checks' })
  await expect(checks.getByRole('listitem')).toHaveCount(5)
  await expect(checks.getByRole('img', { name: /of 5 checks hold/ })).toBeVisible()
  const chart = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Against the benchmark, after costs' }) })
  await expect(chart.getByRole('img', { name: /Growth of the thesis/ })).toBeVisible()
  await expect(chart).not.toContainText('SPY')
  await expect(chart.getByRole('list', { name: 'Lines' })).toContainText('Benchmark')
  // The chart reads by keyboard: focus shows the last day, arrows move it.
  await chart.getByRole('group', { name: /Arrow keys read each day/ }).focus()
  await expect(chart.getByText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/).first()).toBeVisible()
})

test('evidence: stale and partial data are ink facts, not red notes', async ({ page }) => {
  await preview(page, 'data=stale')
  await openThesis(page, /Quiet, low-volatility/)
  await expect(page.getByText(/Prices \d+ days? old/)).toBeVisible()
  await preview(page, 'data=partial')
  await page.reload()
  await expect(page.getByText(/\d+ of \d+ stocks used/)).toBeVisible()
  await expect(page.getByText('Left out:', { exact: false })).toBeVisible()
  expect(await page.locator('[class*="border-l-[var(--down)]"]').count()).toBe(0)
})

test('evidence that fails keeps the header and tabs and shows an inline state', async ({ page }) => {
  await preview(page, 'thesis=failing')
  await openThesis(page, /Recent strong performers/)
  const prompt = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
  await expect(prompt.getByRole('heading', { level: 3 })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Recent strong performers')
  await page.getByRole('navigation', { name: 'Thesis sections' }).getByRole('link', { name: 'Watching', exact: true }).click()
  await expect(page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')).toBeVisible()
})

test('tests: every status as a mark, a cost that is not recorded as the dashed mark', async ({ page }) => {
  await preview(page, 'thesis=busy')
  await openThesis(page, /Recent strong performers/, 'Tests')
  const list = page.getByRole('region', { name: 'Tests on this thesis' })
  await expect(list.getByRole('listitem')).toHaveCount(12)
  for (const word of ['Completed', 'Running', 'Failed', 'Cancelled', 'Expired']) await expect(list.getByRole('img', { name: word }).first()).toBeAttached()
  await expect(list.locator('[data-missing-value][data-reason="Not recorded"]')).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('rising free cash flow')
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a new thesis: no tests and no notes are inline states, one re-test draws one column', async ({ page }) => {
  await preview(page, 'thesis=new')
  await openThesis(page, /Recent strong performers/, 'Tests')
  await expect(page.locator('[data-prompt-panel][data-surface="inline"]').getByRole('heading', { name: 'No tests on this thesis' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Test thesis' })).toHaveAttribute('href', /\/models\/new\?thesis=/)

  await page.getByRole('navigation', { name: 'Thesis sections' }).getByRole('link', { name: 'Watching', exact: true }).click()
  await expect(page.getByRole('img', { name: /Checks that held at each re-test/ })).toBeVisible()
  await expect(page.locator('[data-retest]')).toHaveCount(1)
  await expect(page.getByText('1 re-test', { exact: true })).toBeVisible()
  expect(await page.content()).not.toContain('NaN')

  await page.getByRole('navigation', { name: 'Thesis sections' }).getByRole('link', { name: 'Notes and versions', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No notes yet' })).toBeVisible()
  await page.getByRole('button', { name: 'Write a note' }).click()
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeFocused()
})

test('watching saves in place, and a note lands at the top of the list with focus on it', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Cheap, profitable/, 'Watching')
  await page.getByRole('radio', { name: 'Weekly' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Thesis sections' }).getByRole('link', { name: 'Notes and versions', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your note' }).fill('Waiting for one more re-test before changing anything.')
  await page.getByRole('button', { name: 'Save note' }).click()
  await expect(page.getByRole('heading', { name: /Your notes/ })).toBeFocused()
  await expect(page.getByRole('region', { name: /Your notes/ }).getByRole('listitem').first()).toContainText('Waiting for one more re-test')
})

test('results: no colour for magnitude, the best against its neighbours, numbered lines', async ({ page }) => {
  await preview(page, 'role=investor')
  await openThesis(page, /Recent strong performers/, 'Tests')
  await page.getByRole('link', { name: 'Open set of 27 variants' }).click()
  await expect(page.getByRole('heading', { name: 'Set of variants', level: 1 })).toBeVisible()
  const cells = page.getByRole('table').getByRole('button')
  await expect(cells).toHaveCount(9)
  // The cells carry their value in text and a bar from zero; none is shaded by its size.
  const shaded = await cells.evaluateAll((els) => els.filter((el) => (el as HTMLElement).style.background !== '').length)
  expect(shaded).toBe(0)
  await expect(page.locator('[data-variant-strip] [role="img"]')).toHaveAttribute('aria-label', /median .* best /)
  await cells.nth(0).click()
  await cells.nth(4).click()
  await expect(cells.nth(0)).toHaveAttribute('aria-pressed', 'true')
  const lines = page.getByRole('list', { name: 'Lines' })
  await expect(lines.getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('heading', { name: 'Cost' })).toBeVisible()
  expect(await page.content()).not.toMatch(/#b45309|#0f766e/i)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

async function startRun(page: Page) {
  test.setTimeout(120_000)
  await page.goto('/models/new')
  await page.getByRole('button', { name: 'my stocks', exact: true }).click()
  await page.getByRole('button', { name: /US stocks/ }).click()
  const run = page.getByRole('button', { name: /^Run test/ })
  await expect(run).toBeEnabled({ timeout: 45_000 })
  await run.click()
  await expect(page).toHaveURL(/\/models\/runs\//)
}

test('a failed run without a refund says so inline and never shows the backend message', async ({ page }) => {
  await preview(page, 'run=fail-kept')
  await startRun(page)
  await expect(page.getByRole('heading', { name: 'Test stopped', exact: true })).toBeVisible({ timeout: 60_000 })
  const prompt = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
  await expect(prompt).toContainText('No refund was made for this run.')
  await expect(page.locator('[data-stage-state="failed"]')).toContainText('Stopped here')
  await expect(page.getByText('no signals were produced', { exact: false })).toHaveCount(0)
  await expect(prompt.getByRole('link', { name: 'Change test' })).toBeVisible()
  // No refund: the way on is support, not the thesis.
  await expect(prompt.getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', /^mailto:/)
})

test('a queued run waits, and cancelling it moves focus to the outcome', async ({ page }) => {
  await preview(page, 'run=queued')
  await startRun(page)
  await expect(page.getByRole('heading', { name: 'Waiting to start' })).toBeVisible()
  await expect(page.locator('[data-stage-state="waiting"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Cancel test' }).click()
  await expect(page.getByRole('heading', { name: 'Test cancelled', level: 1 })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Cancelled before any results' })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a run that stops answering keeps its last progress and says when it was read', async ({ page }) => {
  await preview(page, 'run=stalls')
  await startRun(page)
  await expect(page.getByRole('status').filter({ hasText: /Progress as of \d{2}:\d{2} UTC · reading again/ })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('progressbar', { name: 'Test progress' })).toBeVisible()
  // A cancel that fails says so right after the press, and focus returns to the control.
  const cancel = page.getByRole('button', { name: 'Cancel test' })
  await cancel.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Test wasn’t cancelled' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Try again' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(cancel).toBeFocused()
})
