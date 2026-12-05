import { expect, test, type Page } from '@playwright/test'

/*
 * The thesis, results and run screens of the Model Lab on their synthetic fixtures:
 * the visuals that answer each question, the states, and the contract rules they
 * keep (no benchmark named that the evidence does not carry, no colour for
 * magnitude, no backend text for a failure).
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// Without Clerk Development keys (a cloud agent), E2E_CLERK_PLACEHOLDER=1 stops Clerk's development handshake. Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'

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
    // A cookie value cannot hold ';': a state with several axes is encoded, as the States switcher writes it.
    { name: 'model_lab_preview', value: state.includes(';') ? encodeURIComponent(state) : state, url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
}

async function openThesis(page: Page, name: RegExp) {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name }).first().click()
  await expect(page.getByRole('navigation', { name: 'Path' })).toBeVisible()
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

test('a thesis is one page: no tab row, a path, one primary action, its blocks in order, and no check count anywhere', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Quiet, low-volatility/)
  // No tab row of its own and no Lab-wide row of places (FV-29, FV-32); the thesis has a path.
  await expect(page.getByRole('navigation', { name: 'Thesis sections' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
  // Test again is the one primary action; New thesis is not an action here.
  await expect(page.getByRole('link', { name: 'New thesis' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Test again' })).toBeVisible()
  // The detail switch heads the block it changes.
  await expect(page.getByRole('region', { name: 'Latest run' }).getByRole('radiogroup', { name: 'Detail' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
  const order = ['Latest run', 'Runs', 'Your notes'].map((h) => headings.findIndex((t) => t.startsWith(h)))
  expect(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1]))).toBe(true)
  // Checks are marks by family, never "0/5" or "1/5"; claim and stress are read on the run, not counted here (F2.2).
  await expect(page.locator('[data-check-strip] [data-check-family="claim"]')).toHaveCount(0)
  expect(await page.locator('main').innerText()).not.toMatch(/\d+ ?(\/|of) ?5\b|checks hold/i)
  // The schedule block stays out while the platform serves no schedule; "Watching" is gone.
  await expect(page.getByRole('heading', { name: 'Schedule and triggers' })).toHaveCount(0)
  await expect(page.getByText('Watching', { exact: true })).toHaveCount(0)
})

test('a thesis is the group page of its job: its job and mark, its runs from the run index with their numbers', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Recent strong performers/)
  await expect(page.locator('[data-thesis-job="beat"]')).toContainText('Beat a benchmark')
  const runs = page.locator('[data-thesis-runs="index"]')
  await expect(runs.getByRole('heading', { name: 'Runs', level: 2 })).toBeVisible()
  await expect(runs.locator('[data-run-row]')).toHaveCount(2)
  await expect(runs.getByRole('link', { name: /^Open set of 27 variants/ })).toHaveAttribute('href', /^\/lab\/runs\/[0-9a-f-]{36}$/)
  // A set has one result per variant: its numbers are the dashed mark with that reason.
  await expect(runs.locator('[data-missing-value][data-reason="Per variant"]').first()).toBeAttached()
  // Two runs of the one job, compared through today's compare page.
  for (const box of await runs.getByRole('checkbox').all()) await box.check()
  await expect(page.locator('[data-compare-link]')).toHaveAttribute('href', /^\/lab\/compare\?runs=[0-9a-f-]{36}%2C[0-9a-f-]{36}$/)
  // A thesis whose sentence derives no job lists its runs from the thesis, as before.
  await openThesis(page, /Quiet, low-volatility/)
  await expect(page.locator('[data-thesis-job="none"]')).toContainText('Job not recorded')
  await expect(page.locator('[data-thesis-runs="index"]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Runs', level: 2 })).toBeVisible()
})

test('latest run: a single run shows its numbers as a price return, signed contributions and a link to its run', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Quiet, low-volatility/)
  const block = page.getByRole('region', { name: 'Latest run' })
  await expect(block.locator('[data-return-basis]')).toContainText('Price return')
  await expect(block.getByRole('img', { name: /Growth of the thesis after costs/ })).toBeVisible()
  await expect(block.getByRole('list', { name: 'Lines' })).toContainText('SPY')
  const shares = await block.locator('[data-share]').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-share'))))
  expect(shares.some((x) => x < 0)).toBe(true)
  expect(Math.abs(shares.reduce((sum, x) => sum + Math.abs(x), 0) - 1)).toBeLessThan(0.01)
  await expect(block.getByText('Held days', { exact: true }).first()).toBeAttached()
  await expect(block.getByRole('link', { name: 'Open run' })).toHaveAttribute('href', /^\/lab\/runs\/[0-9a-f-]{36}$/)
  // The chart reads by keyboard: focus shows the last day, arrows move it.
  await block.getByRole('group', { name: /Arrow keys read each day/ }).focus()
  await expect(block.getByText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/).first()).toBeVisible()
})

test('latest run: a set is never reduced to one variant; it opens on its run', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Recent strong performers/)
  const block = page.getByRole('region', { name: 'Latest run' })
  await expect(block.locator('[data-evidence-set]')).toContainText('Set of 27 variants')
  await expect(block.getByRole('img', { name: /Growth of the thesis/ })).toHaveCount(0)
  // A set reads no depth, so its block has no detail switch.
  await expect(block.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
  await block.getByRole('link', { name: 'Open the set' }).click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name: /^([A-Z][a-z]{2} \d{1,2} run|Run)$/, level: 1 })).toBeVisible()
})

test('latest run: stale and partial data are ink facts, not red notes', async ({ page }) => {
  await preview(page, 'data=stale')
  await openThesis(page, /Quiet, low-volatility/)
  await expect(page.getByText(/\d+ days? old/)).toBeVisible()
  await preview(page, 'data=partial')
  await page.reload()
  await expect(page.locator('[data-evidence-facts]')).toContainText(/\d+ of \d+/)
  await expect(page.locator('[data-evidence-facts]')).toContainText('left out')
  expect(await page.locator('[class*="border-l-[var(--down)]"]').count()).toBe(0)
})

test('a latest run that fails to load keeps the header and the other blocks', async ({ page }) => {
  await preview(page, 'thesis=failing')
  await openThesis(page, /Recent strong performers/)
  const prompt = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
  await expect(prompt.getByRole('heading', { level: 3 })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Recent strong performers')
  await expect(page.getByRole('region', { name: 'Runs' })).toBeVisible()
})

test('runs: every status as a mark, a cost that is not recorded as the dashed mark', async ({ page }) => {
  await preview(page, 'thesis=busy')
  await openThesis(page, /Recent strong performers/)
  const list = page.getByRole('region', { name: 'Runs' })
  await expect(list.getByRole('listitem')).toHaveCount(12)
  for (const word of ['Completed', 'Running', 'Failed', 'Cancelled', 'Expired']) await expect(list.getByRole('img', { name: word }).first()).toBeAttached()
  await expect(list.locator('[data-missing-value][data-reason="Not recorded"]')).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('rising free cash flow')
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a new thesis: no finished run, no runs and no notes are inline states', async ({ page }) => {
  await preview(page, 'thesis=new')
  await openThesis(page, /Recent strong performers/)
  await expect(page.getByRole('heading', { name: 'No finished run yet' })).toBeVisible()
  await expect(page.locator('[data-prompt-panel][data-surface="inline"]').getByRole('heading', { name: 'No runs on this thesis' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Test thesis' }).first()).toHaveAttribute('href', /\/lab\/new\?thesis=/)
  expect(await page.content()).not.toContain('NaN')
  await expect(page.getByRole('heading', { name: 'No notes yet' })).toBeVisible()
  await page.getByRole('button', { name: 'Write a note' }).click()
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeFocused()
})

test('a note lands at the top of the list with focus on it', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Cheap, profitable/)
  await page.getByRole('textbox', { name: 'Your note' }).fill('Waiting for one more re-test before changing anything.')
  await page.getByRole('button', { name: 'Save note' }).click()
  await expect(page.getByRole('heading', { name: /Your notes/ })).toBeFocused()
  await expect(page.getByRole('region', { name: /Your notes/ }).getByRole('listitem').first()).toContainText('Waiting for one more re-test')
})

test('a set run: no colour for magnitude, the set view first, numbered lines', async ({ page }) => {
  await preview(page, 'role=investor')
  await openThesis(page, /Recent strong performers/)
  await page.getByRole('link', { name: 'Open set of 27 variants' }).click()
  await expect(page).toHaveURL(/\/lab\/runs\//)
  await expect(page.getByRole('heading', { name: /^([A-Z][a-z]{2} \d{1,2} run|Run)$/, level: 1 })).toBeVisible()
  await expect(page.locator('[data-run-kind]')).toContainText('Set of 27 variants')
  await expect(page.locator('[data-run-kind]')).toContainText('Price return')
  // The round-3 Variants page is the setting grid; the full set view stands on Details.
  await page.locator('[data-variants-link]').click()
  await expect(page.locator('[data-report-variants] [data-setting-grid]')).toBeVisible()
  await page.goto(page.url().replace(/\?tab=variants$/, '?tab=details'))
  await expect(page.locator('[data-report-details] [data-set-view]')).toBeVisible()
  // The set view reads depth (the Sharpe strip), so a set has the detail switch too.
  await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(1)
  const cells = page.getByRole('table').getByRole('button')
  await expect(cells).toHaveCount(9)
  // The cells carry their value in text and a bar from zero; none is shaded by its size.
  const shaded = await cells.evaluateAll((els) => els.filter((el) => (el as HTMLElement).style.background !== '').length)
  expect(shaded).toBe(0)
  await expect(page.locator('[data-set-strip] [data-strip-row]')).toHaveCount(27)
  await cells.nth(0).click()
  await cells.nth(4).click()
  await expect(cells.nth(0)).toHaveAttribute('aria-pressed', 'true')
  // Details also draws the full return with its own lines; the picked lines are the set view's.
  const lines = page.locator('[data-set-record]').getByRole('list', { name: 'Lines' })
  await expect(lines.getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('heading', { name: 'Cost' })).toBeVisible()
  expect(await page.content()).not.toMatch(/#b45309|#0f766e/i)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a single run opens at the same kind of address, with its path back to the thesis', async ({ page }) => {
  // The run's luck block (the chance line) is on the internal plan only (ENG-352).
  await preview(page, 'role=investor;plan=internal')
  await openThesis(page, /Quiet, low-volatility/)
  // The latest run's guards: one mark each, opening its row on the run page; claim and stress are read on the run (F2.2).
  const marks = page.getByRole('region', { name: 'Latest run' }).locator('[data-check-family="guard"] a')
  await expect(marks).toHaveCount(6)
  await expect(marks.first()).toHaveAttribute('href', /^\/lab\/runs\/[0-9a-f-]{36}\?tab=checks#check-inputs_known_before_use$/)
  await expect(page.getByRole('region', { name: 'Latest run' }).locator('[data-check-family="claim"]')).toHaveCount(0)
  await page.getByRole('region', { name: 'Latest run' }).getByRole('link', { name: 'Open run' }).click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
  await expect(page.locator('[data-run-kind]')).toContainText('Single run')
  // One variant is not a set: no set view and no Variants tab; its report opens on the Overview (FO-4).
  await expect(page.locator('[data-set-view]')).toHaveCount(0)
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Variants/ })).toHaveCount(0)
  await expect(page.locator('[data-variants-link]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /^[A-Z][a-z]{2} \d{1,2} run$/, level: 1 })).toBeVisible()
  // Details keeps the full record: the check strip, every headline figure with its range, the timeline.
  await page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name: 'Details' }).click()
  await expect(page).toHaveURL(/\?tab=details$/)
  // Claim and stress counted inside their family (B2.5); an older bundle leaves every stress check not evaluated. Placebo is not built.
  await expect(page.locator('[data-run-checks] [data-guard-count]')).toHaveText(/^\d of 6( · \d (does|do) not hold)?( · \d not evaluated)?$/)
  await expect(page.locator('[data-run-checks] [data-family-count="stress"]')).toHaveText('0 of 4 · 4 not evaluated')
  await expect(page.locator('[data-run-checks] [data-check-family="placebo"] [data-missing-value]')).toHaveAttribute('data-reason', 'Not built yet')
  // The same five headline figures as the thesis's latest run, the chart on one time axis.
  await expect(page.locator('[data-headline] dt')).toHaveCount(8)
  await expect(page.locator('[data-headline] dt').nth(3)).toContainText('Worst fall')
  // Headline figures carry their 90% range on a scale with zero, and n beside them (finance-backend #148).
  await expect(page.locator('[data-headline] [data-whisker] [data-zero]').first()).toBeAttached()
  await expect(page.locator('[data-headline] [data-whisker]').first()).toContainText(/^90% [+−]\d/)
  await expect(page.locator('[data-effective-n]').first()).toHaveText(/^n = [\d,]+ days · ~\d+ independent \d+-day windows$/)
  await expect(page.locator('[data-run-timeline] [data-underwater]')).toHaveCount(1)
  await expect(page.locator('[data-run-timeline] [data-exposure]')).toHaveCount(1)
  // Details again: six guards together, each with its state; the period asked and used; the receipt's values each copy.
  await expect(page.locator('[data-result-block="honesty.checks"] [data-check-row]')).toHaveCount(6)
  await expect(page.locator('[data-check-row="costs_charged"]')).toHaveCount(1)
  await expect(page.locator('[data-check-row="period_used_vs_asked"]')).toHaveCount(1)
  await expect(page.locator('[data-check-row="traded_after_signal"]')).toHaveAttribute('data-check-state', 'not_evaluated')
  await expect(page.locator('[data-check-row="traded_after_signal"]')).toContainText('Not evaluated')
  await expect(page.locator('[data-ledger]')).toContainText(/Trial \d+ of \d+ on this thesis/)
  await expect(page.locator('[data-period-asked]')).toBeVisible()
  const receipt = page.locator('[data-result-block="honesty.envelope"]')
  await expect(receipt.locator('[data-copy-value]')).toHaveCount(7)
  await expect(receipt.getByRole('button', { name: 'Copy seed' })).toBeVisible()
  // How sure: each range, the chance line against this variant, and the probability on its 0 to 1 scale.
  const ranges = page.locator('[data-result-block="honesty.intervals"]')
  await expect(ranges.locator('[data-range-row]')).toHaveCount(3)
  await expect(ranges.locator('[data-range-method]')).toContainText('of 512 resampled paths')
  const luck = page.locator('[data-result-block="honesty.chance_line"]')
  await expect(luck.locator('[data-chance-words]').first()).toContainText(/(best of [\d,]+ by chance|1 trial) ≈ [+−]?\d\.\d\d \(assuming independent trials\)/)
  await expect(luck.locator('[data-deflated] [role="img"]')).toHaveAttribute('aria-label', /^\d\.\d\d on a scale from 0 to 1$/)
  // The Checks tab is the round-3 summary of the same served rows: the tally, then each check with its glyph.
  await page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name: 'Checks', exact: true }).click()
  await expect(page.locator('[data-run-report="checks"]')).toBeVisible()
  await expect(page).toHaveURL(/\?tab=checks$/)
  await expect(page.locator('[data-checks-tally]')).toBeVisible()
  expect(await page.locator('[data-check-line][data-check-glyph]').count()).toBeGreaterThan(0)
  const path = page.getByRole('navigation', { name: 'Path' })
  await expect(path.getByRole('link', { name: /Quiet, low-volatility/ })).toHaveAttribute('href', /^\/lab\/theses\//)
  // The breadcrumb starts at "Model Lab" (round-3 RunReport); no Lab-wide row of places (FV-32).
  await expect(path.getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
  // Depth changes every block, so the one switch heads the page, without Full for a reader.
  const detail = page.getByRole('radiogroup', { name: 'Detail' })
  await expect(detail).toHaveCount(1)
  await expect(detail.getByRole('radio')).toHaveText(['Guided', 'Advanced'])
})

test('an admin has one detail switch on a thesis; Full opens How it was calculated, and a single run at Full', async ({ page }) => {
  await preview(page, 'role=admin', 'advanced')
  await openThesis(page, /Quiet, low-volatility/)
  // One switch per page: the latest run's. How it was calculated shows at Full only.
  await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(1)
  await expect(page.getByRole('region', { name: 'How it was calculated' })).toHaveCount(0)
  const detail = page.getByRole('region', { name: 'Latest run' }).getByRole('radiogroup', { name: 'Detail' })
  await expect(detail.getByRole('radio')).toHaveText(['Guided', 'Advanced', 'Full'])
  await detail.getByRole('radio', { name: 'Full' }).click()
  const lineage = page.getByRole('region', { name: 'How it was calculated' })
  await expect(lineage).toBeVisible()
  await expect(lineage.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
  // No row of places for an admin either (FV-32): Review is on the Lab home.
  await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
  await page.getByRole('region', { name: 'Latest run' }).getByRole('link', { name: 'Open run' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Detail' }).getByRole('radio', { name: 'Full' })).toBeChecked()
})

test('an admin at Full on a thesis with no lineage reads the missing-value mark, and the switch stays', async ({ page }) => {
  await preview(page, encodeURIComponent('role=admin;thesis=new'), 'lab')
  await openThesis(page, /Recent strong performers/)
  const lineage = page.getByRole('region', { name: 'How it was calculated' })
  await expect(lineage.locator('[data-missing-value]')).toBeVisible()
  await expect(lineage.getByRole('heading', { name: 'Provenance' })).toHaveCount(0)
  const detail = lineage.getByRole('radiogroup', { name: 'Detail' })
  await expect(detail.getByRole('radio', { name: 'Full' })).toBeChecked()
  await detail.getByRole('radio', { name: 'Advanced' }).click()
  await expect(lineage.getByText('Details show at Full.')).toBeVisible()
  await expect(lineage.locator('[data-missing-value]')).toHaveCount(0)
})

test('at 320 px an admin\'s detail switch stays inside its block', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await preview(page, 'role=admin', 'advanced')
  await openThesis(page, /Quiet, low-volatility/)
  for (const name of ['Latest run']) {
    const region = page.getByRole('region', { name })
    const group = (await region.getByRole('radiogroup', { name: 'Detail' }).boundingBox())!
    const box = (await region.boundingBox())!
    expect(group.x + group.width).toBeLessThanOrEqual(box.x + box.width)
  }
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

async function startRun(page: Page) {
  test.setTimeout(120_000)
  await page.goto('/lab/new?step=stocks')
  const search = page.getByLabel('Add a stock')
  for (const symbol of ['AAPL', 'MSFT']) {
    await search.fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
  const run = page.getByRole('button', { name: /^Start run/ })
  await expect(run).toBeEnabled({ timeout: 45_000 })
  await run.click()
  await expect(page).toHaveURL(/\/lab\/runs\//)
}

test('a failed run without a refund says so inline and never shows the backend message', async ({ page }) => {
  await preview(page, 'run=fail-kept')
  await startRun(page)
  await expect(page.getByRole('heading', { name: 'Run stopped', exact: true })).toBeVisible({ timeout: 60_000 })
  const prompt = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
  await expect(prompt).toContainText('No refund was made for this run.')
  await expect(page.locator('[data-stage-state="failed"]')).toContainText('Stopped here')
  await expect(page.getByText('no signals were produced', { exact: false })).toHaveCount(0)
  await expect(prompt.getByRole('link', { name: 'Change run' })).toBeVisible()
  // No refund: the way on is support, not the thesis.
  await expect(prompt.getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', /^mailto:/)
})

test('a queued run waits, and cancelling it moves focus to the outcome', async ({ page }) => {
  await preview(page, 'run=queued')
  await startRun(page)
  await expect(page.getByRole('heading', { name: 'Waiting to start' })).toBeVisible()
  await expect(page.locator('[data-stage-state="waiting"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Cancel run' }).click()
  await expect(page.getByRole('heading', { name: 'Run cancelled', level: 1 })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Cancelled before any results' })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a run that stops answering keeps its last progress and says when it was read', async ({ page }) => {
  await preview(page, 'run=stalls')
  await startRun(page)
  await expect(page.getByRole('status').filter({ hasText: /Progress as of \d{2}:\d{2} UTC · reading again/ })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('progressbar', { name: 'Run progress' })).toBeVisible()
  // A cancel that fails says so right after the press, and focus returns to the control.
  const cancel = page.getByRole('button', { name: 'Cancel run' })
  await cancel.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Run wasn’t cancelled' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Try again' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(cancel).toBeFocused()
})

/** The page's own content, from the top of the document to the end of the frame (the footer aside). */
const contentBottom = (page: Page) => page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))

test('a thesis fits one screen plus one fold on a phone, at both detail levels (FV-35)', async ({ page }) => {
  for (const depth of ['guided', 'advanced']) {
    await preview(page, 'thesis=full', depth)
    await page.setViewportSize({ width: 390, height: 844 })
    await openThesis(page, /Cheap, profitable/)
    await expect(page.getByRole('region', { name: 'Latest run' })).toBeVisible()
    expect(await contentBottom(page)).toBeLessThan(1700)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  }
})

test('on a phone the drivers, data and versions open from one line each; at 1440 nothing is folded', async ({ page }) => {
  await preview(page, 'thesis=full', 'guided')
  await page.setViewportSize({ width: 390, height: 844 })
  await openThesis(page, /Cheap, profitable/)
  const block = page.getByRole('region', { name: 'Latest run' })
  const stocks = block.getByRole('button', { name: /^Stocks and data/ })
  await expect(stocks).toHaveAttribute('aria-expanded', 'false')
  await expect(block.locator('[data-contributions]')).toBeHidden()
  // The checks never fold.
  await expect(block.locator('[data-check-strip]')).toBeVisible()
  await stocks.click()
  await expect(stocks).toHaveAttribute('aria-expanded', 'true')
  await expect(stocks).toBeFocused()
  await expect(block.locator('[data-contributions]')).toBeVisible()
  await expect(block.locator('[data-evidence-facts]')).toContainText('Data snapshot')
  const versions = page.getByRole('button', { name: /^Versions/ })
  await expect(versions).toContainText('current')
  await versions.click()
  await expect(page.getByRole('heading', { name: 'Versions' })).toBeVisible()
  // The note form waits behind "New note" once notes exist; opening it focuses the field.
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeHidden()
  await page.getByRole('button', { name: 'New note' }).click()
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeFocused()

  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(stocks).toBeHidden()
  await expect(page.getByRole('button', { name: /^Versions/ })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Latest run' }).locator('[data-contributions]')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeVisible()
})

test('a busy thesis on a phone opens its first runs and newest note behind "Show N more"', async ({ page }) => {
  await preview(page, 'thesis=busy')
  await page.setViewportSize({ width: 390, height: 844 })
  await openThesis(page, /Recent strong performers/)
  const list = page.getByRole('region', { name: 'Runs' })
  const more = list.getByRole('button', { name: /^Show \d+ more$/ })
  await expect(more).toHaveText('Show 10 more')
  await expect(list.locator('ol > li:visible')).toHaveCount(2)
  await more.click()
  await expect(list.locator('ol > li:visible')).toHaveCount(12)
  await expect(list.getByRole('button', { name: 'Show fewer' })).toBeFocused()
})

test('Lab text on a thesis is at least 12 px', async ({ page }) => {
  await preview(page, 'thesis=full')
  await openThesis(page, /Cheap, profitable/)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 12)
      .map((e) => e.textContent!.trim().slice(0, 30))
  )
  expect(small).toEqual([])
})
