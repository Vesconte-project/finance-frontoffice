import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/*
 * Compare (FO-6) on the synthetic fixtures. Two runs of ONE job: "What changed" first,
 * then the facts, then the difference and the charts. Runs of another job, or of a job
 * that is not recorded, get one honest line and the facts, and no difference and no
 * shared chart. Reached from a run and from two picked runs of a thesis, never a nav item; with
 * nothing to compare the page says how to pick two runs and lists none.
 * Fixture jobs: "Recent strong performers" is beat, "Cheap, profitable" is rise, and
 * "Quiet, low-volatility" has no recorded job.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.context().addCookies([
    { name: 'model_lab_preview', value: 'thesis=full', url: BASE },
    { name: 'model_lab_depth', value: 'advanced', url: BASE },
  ])
})

async function runOf(page: Page, thesis: RegExp) {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: thesis }).first().click()
  await page.getByRole('link', { name: /^Open single run/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: /^[A-Z][a-z]{2} \d{1,2} run$/ })).toBeVisible()
}

const WINNERS = /Recent strong performers/
const CHEAP = /Cheap, profitable/
const QUIET = /Quiet, low-volatility/

/** The compare address of the open run against another thesis's run, by its id in the picker's link. */
async function compareWith(page: Page, thesis: RegExp) {
  const run = new URL(page.url()).pathname.split('/').pop()
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: thesis }).first().click()
  await page.getByRole('link', { name: /^Open single run/ }).first().click()
  // The click navigates on the client: read the id once the address is the run's, not the thesis's.
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
  const other = new URL(page.url()).pathname.split('/').pop()
  await page.goto(`/lab/compare?runs=${run},${other}`)
  await streamed(page)
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

test('two runs of one job: What changed first, then the facts, then A − B with its 90% range and the charts', async ({ page }) => {
  await runOf(page, WINNERS)
  await page.getByRole('link', { name: 'Compare with…' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  // Only runs of this job are offered; this thesis first.
  const picker = page.locator('[data-run-picker]')
  await expect(picker.locator('h3').first()).toHaveText('This thesis')
  await picker.getByRole('link', { name: /Set of \d+ variants/ }).click()
  // A set asks for its variant.
  await expect(page.getByRole('heading', { name: 'Pick a variant for B' })).toBeVisible()
  await page.getByRole('list', { name: 'Variants' }).getByRole('link', { name: /v002/ }).click()

  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'yes')
  await expect(page.locator('[data-job-guard]')).toHaveCount(0)
  // Both sides name their job.
  await expect(page.locator('[data-compare-side="A"]')).toContainText('Job · Beat')
  await expect(page.locator('[data-compare-side="B"]')).toContainText('Job · Beat')
  // What changed comes first, then the facts, then the difference and the charts.
  const top = async (selector: string) => (await page.locator(selector).first().boundingBox())!.y
  const order = [await top('[data-what-changed]'), await top('[data-facts]'), await top('[data-difference]'), await top('[data-overlay]')]
  expect([...order].sort((x, y) => x - y)).toEqual(order)
  const facts = page.locator('[data-fact]')
  await expect(facts).toHaveCount(5)
  for (const fact of ['period', 'snapshot', 'benchmark', 'costs', 'job']) await expect(page.locator(`[data-fact="${fact}"]`)).toHaveAttribute('data-state', 'same')
  await expect(page.locator('[data-side-by-side]')).toHaveCount(0)
  const difference = page.locator('[data-difference]')
  await expect(difference.locator('[data-range-row]')).toHaveCount(2)
  await expect(difference.locator('[data-range]').first()).toBeVisible()
  await expect(page.locator('[data-difference-chart] [data-band]')).toHaveCount(1)
  await expect(page.locator('[data-paired-years] li').first()).toBeVisible()
  // Only settings that differ, both sides named.
  const rows = page.locator('[data-config-diff] tbody tr')
  expect(await rows.count()).toBeGreaterThan(0)
  // No verdict words in what the page says about the two runs (the thesis sentence is the reader's own).
  for (const block of ['[data-facts]', '[data-difference]', '[data-config-diff]']) await expect(page.locator(block)).not.toContainText(/\b(better|worse|winner|beats|significant)\b/i)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('runs of different jobs: one honest line, the facts, no difference and no shared chart', async ({ page }) => {
  await runOf(page, WINNERS)
  await compareWith(page, CHEAP)
  const guard = page.locator('[data-job-guard]')
  await expect(guard).toHaveAttribute('data-job-guard', 'differs')
  await expect(guard).toContainText('These runs do different jobs.')
  await expect(guard).toContainText('A does beat, B does rise')
  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'no')
  await expect(page.locator('[data-fact="job"]')).toHaveAttribute('data-state', 'differs')
  await expect(page.locator('[data-fact="job"]').getByRole('img', { name: 'Differs' })).toBeVisible()
  for (const absent of ['[data-difference]', '[data-no-difference]', '[data-difference-chart]', '[data-overlay]', '[data-side-by-side]', '[data-config-diff]']) await expect(page.locator(absent)).toHaveCount(0)
  // The guard leads: it sits above the facts. Both runs stay one click away, and B can be changed.
  expect(await page.locator('[data-job-guard]').boundingBox().then((b) => b!.y)).toBeLessThan((await page.locator('[data-facts]').boundingBox())!.y)
  await expect(page.locator('[data-compare-side="B"]').getByRole('link', { name: 'Change' })).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a run with no recorded job is not paired: the same line, as unknown', async ({ page }) => {
  await runOf(page, WINNERS)
  await compareWith(page, QUIET)
  await expect(page.locator('[data-job-guard]')).toHaveAttribute('data-job-guard', 'unknown')
  await expect(page.locator('[data-job-guard]')).toContainText('not recorded')
  await expect(page.locator('[data-difference], [data-overlay], [data-side-by-side]')).toHaveCount(0)
})

test('no runs, or an address that does not read: how to pick two runs, and no list of runs', async ({ page }) => {
  for (const path of ['/lab/compare', '/lab/compare?runs=not-a-run', '/lab/compare?runs=3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01,nope']) {
    await page.goto(path)
    await streamed(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Pick two runs' })).toBeVisible()
    await expect(page.locator('[data-run-picker]')).toHaveCount(0)
  }
})

test('a run with no recorded job offers nothing to pair with', async ({ page }) => {
  await runOf(page, QUIET)
  await page.getByRole('link', { name: 'Compare with…' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'No job recorded' })).toBeVisible()
  await expect(page.locator('[data-run-picker]')).toHaveCount(0)
})

test('a thesis offers Compare on two of its runs, of its one job, never all of them', async ({ page }) => {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: WINNERS }).first().click()
  // The thesis lists its runs from the run index (FO-5): one job, each run with a box to pick.
  const runs = page.locator('[data-thesis-runs="index"]')
  const boxes = runs.locator('[data-run-row]').getByRole('checkbox')
  await boxes.nth(0).check()
  await expect(runs.locator('[data-compare-tray]')).toContainText('Pick one more')
  await boxes.nth(1).check()
  await expect(runs.locator('[data-compare-tray]')).toContainText('Beat a benchmark · same job')
  await expect(page.getByRole('link', { name: /compare all/i })).toHaveCount(0)
  await runs.locator('[data-compare-link]').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  // A set asks for its variant before the two are compared.
  await expect(page.getByRole('heading', { name: 'Pick a variant for A' })).toBeVisible()
  await page.getByRole('list', { name: 'Variants' }).getByRole('link', { name: /v002/ }).click()
  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'yes')
  await expect(page.locator('[data-job-guard]')).toHaveCount(0)
})
