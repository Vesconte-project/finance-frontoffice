import { expect, test, type Page } from './fixtures/test'
import { hydrated } from './fixtures/hydrated'
import { inOwnWorld } from './fixtures/own-world'
import { streamed } from './fixtures/streaming'

/*
 * FO-5: the Runs index on its synthetic fixtures (MODEL_LAB_FIXTURES=true). One job at a
 * time, grouped by thesis, searched, filtered and paged 25 at a time; the heavy account
 * (486 runs) checks the scale. Nothing lists every run; two runs of one job compare.
 */

/** The fixture state cookie, in this test's own fixture world: what another test writes never changes its counts. */
async function preview(page: Page, state: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(state)), url }])
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await preview(page, '')
})

test('opens on the job with the most runs; the switcher lists the jobs that have runs, with their counts', async ({ page }) => {
  await page.goto('/lab/runs?kind=money')
  await expect(page.getByRole('heading', { name: 'Runs', level: 1 })).toBeVisible()
  await expect(page.locator('[data-runs-job]')).toHaveAttribute('data-runs-job', 'beat')
  await expect(page.getByRole('heading', { name: 'Beat a benchmark', level: 2 })).toBeVisible()
  const jobs = page.getByRole('radiogroup', { name: 'Job' })
  await expect(jobs.getByRole('radio')).toHaveText([/^Beat a benchmark · \d+$/, /^Go up · \d+$/])
  await jobs.getByRole('radio', { name: /^Go up/ }).click()
  await expect(page).toHaveURL(/\/lab\/runs\?kind=money&job=rise$/)
  await expect(page.getByRole('heading', { name: 'Go up', level: 2 })).toBeVisible()
  // No "all jobs" view and no list of every run.
  await expect(page.getByText(/All jobs|All runs/)).toHaveCount(0)
})

test('the heavy account: 25 rows a page grouped by thesis, Next and Previous by address', async ({ page }) => {
  await preview(page, 'scale=heavy')
  await page.goto('/lab/runs?kind=money')
  await expect(page.locator('[data-runs-total]')).toHaveText(/^212 runs( · \d+ (thesis|theses))?( · \d+ kept)?$/)
  await expect(page.locator('[data-run-row]')).toHaveCount(25)
  // Round-3 Runs: each row its model, horizon, place on the job's axis and its number in the job's measure.
  await expect(page.locator('thead')).toContainText('Points ahead of')
  const first = page.locator('[data-run-row]').first()
  await expect(first.locator('[data-board-element="runs.model"]')).toHaveText(/^(Logistic|Ridge|Neighbours|SVM|Forest|Boosting)$/)
  await expect(first.locator('[data-board-element="runs.horizon"]')).toHaveText(/^\d+ trading days?$/)
  await expect(page.locator('[data-page-of]')).toHaveText('Page 1 of 9')
  expect(await page.locator('[data-thesis-group]').count()).toBeGreaterThan(1)
  await expect(page.getByText(/^Rows 1–25 of 212/)).toBeVisible()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page).toHaveURL(/cursor=/)
  await expect(page.getByText(/^Rows 26–50 of 212/)).toBeVisible()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page).toHaveURL(/trail=/)
  await expect(page.getByText(/^Rows 51–75 of 212/)).toBeVisible()
  await page.getByRole('link', { name: 'Previous' }).click()
  await expect(page.getByText(/^Rows 26–50 of 212/)).toBeVisible()
  // A null number is the dashed mark with its served reason, never a zero.
  await expect(page.locator('[data-run-row] [data-missing-value]').first()).toBeAttached()
  // At 1440 the page is one screen plus a fold.
  const note = await page.locator('[data-past-data-note]').boundingBox()
  expect(note!.y).toBeLessThanOrEqual(1800)
})

test('search, kept and stocks are in the address; other stock rules are tagged, not offered', async ({ page }) => {
  await preview(page, 'scale=heavy')
  await page.goto('/lab/runs?job=beat')
  await page.getByRole('radiogroup', { name: 'Kept' }).getByRole('radio', { name: 'Kept', exact: true }).click()
  await expect(page).toHaveURL(/kept=true/)
  await expect(page.locator('[data-run-row]').first()).toBeVisible()
  // Round-3 Runs: Stocks is a menu ("Stocks Any ⌄") of links.
  const stocks = page.locator('[data-stocks-menu]')
  await stocks.locator('summary').click()
  await expect(stocks.getByRole('link', { name: 'One stock' })).toHaveAttribute('href', /universe_kind=one/)
  await expect(stocks.locator('[data-universe-other]').first()).toContainText('Not yet')
  await expect(stocks.getByRole('link', { name: /Watchlist|Sector|Country/ })).toHaveCount(0)
  // Enter searches: the board draws no Search button (one stays for assistive technology).
  await expect(page.getByRole('button', { name: 'Search' })).toBeAttached()
  await page.getByLabel('Search runs').fill('Apple')
  await page.getByLabel('Search runs').press('Enter')
  await expect(page).toHaveURL(/q=Apple/)
  await expect(page).toHaveURL(/kept=true/)
  await page.getByLabel('Search runs').fill('nothing like this')
  await page.getByLabel('Search runs').press('Enter')
  const empty = page.locator('[data-prompt-panel][data-status="empty"]')
  await expect(empty.getByRole('heading', { name: 'No runs match' })).toBeVisible()
  await empty.getByRole('link', { name: 'Clear filters' }).click()
  await expect(page).toHaveURL(/\/lab\/runs\?job=beat$/)
})

for (const index of ['served', 'slow'] as const) test(`a choice made while another is on its way is added to it, and Back goes through both, the list ${index}`, async ({ page }) => {
  await preview(page, `runIndex=${index}`)
  const choice = (group: string, name: string | RegExp) => page.getByRole('radiogroup', { name: group }).getByRole('radio', typeof name === 'string' ? { name, exact: true } : { name })
  await page.goto('/lab/runs?kind=money')
  await hydrated(page)
  let send = () => {}
  const held = new Promise<void>((resolve) => { send = resolve }), rise = (address: string) => new URL(address).searchParams.get('job') === 'rise'
  await page.route((url) => rise(url.href), async (route) => { await held; await route.continue().catch(() => undefined) })
  const asked = page.waitForRequest((request) => rise(request.url()))
  await choice('Job', /^Go up/).click()
  await asked
  await choice('Kept', 'Kept').click()
  await choice('Group by', 'None').click()
  for (const [group, name] of [['Job', /^Go up/], ['Kept', 'Kept'], ['Group by', 'None']] as const) await expect(choice(group, name), 'shown as chosen').toBeChecked()
  send()
  await expect(page).toHaveURL(/\/lab\/runs\?kind=money&job=rise&kept=true&group=none$/, { timeout: 15_000 })
  await expect(page.locator('[data-runs-job]')).toHaveAttribute('data-runs-job', 'rise')
  await expect(choice('Kept', 'Kept')).toBeChecked()
  await page.goBack()
  await expect(page).toHaveURL(/\/lab\/runs\?kind=money&job=rise$/)
  await expect(choice('Kept', 'All')).toBeChecked()
  await page.goBack()
  await expect(page).toHaveURL(/\/lab\/runs\?kind=money$/)
  await expect(page.locator('[data-runs-job]')).toHaveAttribute('data-runs-job', 'beat')
})

test('two runs of the one job compare; a third cannot be picked', async ({ page }) => {
  await preview(page, 'scale=heavy')
  await page.goto('/lab/runs?kind=money')
  const boxes = page.locator('[data-run-row]').getByRole('checkbox')
  await boxes.nth(0).check()
  await expect(page.locator('[data-compare-tray]')).toContainText('Pick one more')
  await boxes.nth(1).check()
  await expect(page.locator('[data-compare-link]')).toHaveAttribute('href', /^\/lab\/compare\?runs=[^&]+%2C[^&]+$/)
  await expect(boxes.nth(2)).toBeDisabled()
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.locator('[data-compare-tray]')).toHaveCount(0)
})

test('a group opens its thesis and its own runs; Group by None lists the runs in one table', async ({ page }) => {
  await page.goto('/lab/runs?kind=money')
  const group = page.locator('[data-thesis-group]').first()
  const all = group.locator('[data-show-all]')
  await expect(all).toHaveAttribute('href', /\/lab\/runs\?job=beat&thesis=[0-9a-f-]{36}$/)
  await all.click()
  await expect(page.getByRole('link', { name: /^This thesis: / })).toBeVisible()
  await page.goto('/lab/runs?kind=money')
  await page.getByRole('radiogroup', { name: 'Group by' }).getByRole('radio', { name: 'None' }).click()
  await expect(page).toHaveURL(/group=none/)
  await expect(page.locator('[data-thesis-group]')).toHaveCount(1)
  await expect(page.locator('[data-thesis-group]')).toHaveAttribute('data-thesis-group', 'all')
})

test('states: not installed, failed, timed out, signed out, no runs at all', async ({ page }) => {
  await preview(page, 'runIndex=absent')
  await page.goto('/lab/runs?kind=money')
  await expect(page.getByRole('heading', { name: 'Runs list isn’t open' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open Lab home' })).toHaveAttribute('href', '/lab')
  for (const state of ['runIndex=fail', 'runIndex=timeout']) {
    await preview(page, state)
    await page.reload()
    await expect(page.locator('[data-prompt-panel][data-status="error"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  }
  await preview(page, 'runIndex=unauthorized')
  await page.reload()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await preview(page, 'runIndex=served;account=empty')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'No runs yet' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'New thesis' }).last()).toHaveAttribute('href', '/lab/new/money')
})

test('at 390 and 320 px nothing scrolls sideways and nothing logs an error', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await preview(page, 'scale=heavy')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/lab/runs?kind=money')
    await expect(page.locator('[data-run-row]').first()).toBeVisible()
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    // At 390 every phone column, Open included, is on the screen without scrolling the table.
    if (width === 390) {
      const edge = await page.locator('[data-run-row]').first().evaluate((row) => row.closest('table')!.parentElement!.getBoundingClientRect().right)
      const ends = await page.locator('[data-run-row] a, [data-show-all]').evaluateAll((links) => links.filter((link) => link.checkVisibility()).map((link) => link.getBoundingClientRect().right))
      expect(ends.length).toBeGreaterThan(3)
      expect(Math.max(...ends)).toBeLessThanOrEqual(edge)
    }
  }
  expect(errors).toEqual([])
})

test('the heavy page fits one screen plus one fold on a phone (FV-35)', async ({ page }) => {
  await preview(page, 'scale=heavy')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lab/runs?kind=money')
  await expect(page.locator('[data-run-row]').first()).toBeVisible()
  // The page's own content, from the top of the document to the end of the frame (the footer aside).
  const bottom = await page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))
  expect(bottom).toBeLessThan(1700)
})

// ENG-369: one box reads a ticker, an ISO day or range, or words, by what is typed.
test('the search box reads a ticker, a range of days, or words; a date that is not a day is never sent', async ({ page }) => {
  await preview(page, 'scale=heavy')
  await page.goto('/lab/runs?job=beat')
  const box = page.getByLabel('Search runs')
  await expect(box).toHaveAttribute('placeholder', 'Search theses, tickers or dates')
  await box.fill('AAPL')
  await box.press('Enter')
  // The form opens a page of its own, which comes whole before it is read.
  await expect(page).toHaveURL(/q=AAPL/)
  await streamed(page)
  await expect(page.locator('form[data-run-search]')).toHaveAttribute('data-run-search', 'ticker')
  await expect(page.getByRole('link', { name: 'Ticker AAPL' })).toBeVisible()
  await expect(page.locator('[data-run-row]').first()).toBeVisible()
  // Only the thesis that holds AAPL alone: no other single-stock thesis is listed.
  await expect(page.locator('main')).toContainText('Apple alone')
  await expect(page.locator('main')).not.toContainText('Tesla alone')
  // A range of days covering every run lists runs, under the day chip.
  await page.getByLabel('Search runs').fill('2000-01-01..2099-12-31')
  await page.getByLabel('Search runs').press('Enter')
  await expect(page).toHaveURL(/q=2000/)
  await streamed(page)
  await expect(page.locator('form[data-run-search]')).toHaveAttribute('data-run-search', 'days')
  await expect(page.getByRole('link', { name: /^Made / })).toBeVisible()
  await expect(page.locator('[data-run-row]').first()).toBeVisible()
  // Not a real day: the box keeps the words and says why; the list is not narrowed and nothing errors.
  await page.getByLabel('Search runs').fill('2026-13-01')
  await page.getByLabel('Search runs').press('Enter')
  await expect(page).toHaveURL(/q=2026-13/)
  await streamed(page)
  await expect(page.getByLabel('Search runs')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('[data-run-search-problem]')).toHaveText('Not a date. Write days as 2026-11-28.')
  // The page reloaded: focus is back in the box, which names the reason as its description.
  await expect(page.getByLabel('Search runs')).toBeFocused()
  await expect(page.getByLabel('Search runs')).toHaveAccessibleDescription('Not a date. Write days as 2026-11-28.')
  await expect(page.locator('[data-run-search-problem]')).toHaveAttribute('role', 'status')
  await expect(page.locator('[data-run-row]').first()).toBeVisible()
  await expect(page.locator('[data-prompt-panel][data-status="error"]')).toHaveCount(0)
})
