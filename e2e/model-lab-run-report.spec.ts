import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks) on the
 * synthetic fixtures (round 3): Overview, Worst fall, Trades and costs, Checks and Details, each
 * an address, and a set's variants as their own page (`?tab=variants`); the Overview led by the
 * job's own measure; every block in one of its states (ok, not
 * evaluated with its reason, locked by plan with no upgrade button); a block opened in full by
 * `?block=`; and the set led by its kept variant, never the best. Not applicable is covered by
 * the unit tests: no fixture job lists a block that does not apply to it.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// Without Clerk Development keys (a cloud agent), E2E_CLERK_PLACEHOLDER=1 stops Clerk's development handshake. Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const QUIET = `/lab/runs/${fixtureId('test:one-2')}`
const BEAT = `/lab/runs/${fixtureId('test:one-1')}`
const RISE = `/lab/runs/${fixtureId('test:one-3')}`
const SET = `/lab/runs/${fixtureId('results:set-1')}`

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, path: string, state = 'role=investor', depth = 'guided') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
  await expect(page.locator('[data-run-report]')).toBeVisible()
}

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Run report' }).getByRole('link')
const block = (page: Page, id: string) => page.locator(`[data-result-block="${id}"]`)
const state = (page: Page, id: string) => block(page, id).locator('[data-block-state]').first()

test('a single run: the board tabs, each an address; the Overview leads with the job measure', async ({ page }) => {
  await open(page, QUIET, 'role=investor;detail=v2')
  await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'overview')
  await expect(tabs(page)).toHaveText(['Overview', 'Worst fall', 'Trades and costs', 'Checks', 'Details'])
  // A single run has no variants page link.
  await expect(page.locator('[data-variants-link]')).toHaveCount(0)
  await expect(page.locator('[data-job-measure]')).toHaveText(/^[+−]\d+\.\d%$/)
  // The headline, the return over time, then the board's three cards.
  expect(await page.locator('[data-run-report] [data-result-block]').evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('data-result-block')))).toEqual(['outcome.headline', 'outcome.equity'])
  await expect(page.locator('[data-report-cards] [data-result-block]').first()).toBeVisible()

  await tabs(page).filter({ hasText: 'Checks' }).click()
  await expect(page).toHaveURL(/\?tab=checks$/)
  await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'checks')
  await expect(page.locator('[data-keep-rule]')).toBeVisible()
  await expect(block(page, 'honesty.check_families')).toBeVisible()
  await expect(block(page, 'honesty.chance_line')).toBeVisible()
  await expect(block(page, 'honesty.hold_out')).toBeVisible()
  await expect(page.locator('[data-stress-view]')).toBeVisible()
  // The job's other blocks, guards and audits are one tab away, never dropped.
  await tabs(page).filter({ hasText: 'Details' }).click()
  await expect(page).toHaveURL(/\?tab=details$/)
  await expect(block(page, 'honesty.checks')).toBeVisible()
  await expect(block(page, 'honesty.leakage_audit')).toBeVisible()
  await expect(block(page, 'outcome.named_episodes')).toBeVisible()
  // A single run has no Variants tab: its address reads the Overview.
  await page.goto(`${QUIET}?tab=variants`)
  await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'overview')
})

test('each job leads with its own measure', async ({ page }) => {
  await open(page, BEAT, 'role=investor;detail=v2')
  await expect(page.locator('[data-job-measure="excessPoints"]')).toHaveText(/ pts$/)
  await open(page, RISE, 'role=investor;detail=v2')
  await expect(page.locator('[data-job-measure="hitRate"]')).toHaveText(/^\d+%$/)
})

test('a block is ok, not evaluated with its reason, or locked by plan with no upgrade button', async ({ page }) => {
  await open(page, `${QUIET}?tab=details`, 'role=investor;detail=v1')
  await expect(state(page, 'outcome.named_episodes')).toHaveAttribute('data-block-state', 'ok')
  await expect(block(page, 'outcome.named_episodes')).toContainText('0 of 5')
  const regimes = block(page, 'context.regimes')
  await expect(state(page, 'context.regimes')).toHaveAttribute('data-block-state', 'not_evaluated')
  await expect(regimes.locator('[data-missing-value]')).toHaveAttribute('data-reason', 'Not evaluated')
  await expect(regimes.getByRole('link', { name: /^Open / })).toHaveCount(0)

  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=free;detail=v2')
  const families = block(page, 'honesty.check_families')
  await expect(state(page, 'honesty.check_families')).toHaveAttribute('data-block-state', 'locked')
  await expect(families).toContainText('Locked · plan')
  await expect(families.locator('[data-family-check]')).toHaveCount(0)
  await expect(families.getByRole('button')).toHaveCount(0)
  await expect(families.getByRole('link', { name: /upgrade|pro|plan/i })).toHaveCount(0)
})

test('plans as backend main serves them (ENG-352): Free sees the checks locked for Pro, Pro sees only the luck block locked', async ({ page }) => {
  const locked = (id: string) => state(page, id)
  for (const [id, tab] of [['honesty.check_families', 'checks'], ['honesty.intervals', 'details']]) {
    await open(page, `${QUIET}?tab=${tab}`, 'role=investor;plan=free;detail=v2')
    await expect(locked(id)).toHaveAttribute('data-block-state', 'locked')
    await expect(locked(id)).toHaveAttribute('data-locked-plan', 'pro')
    await expect(block(page, id)).toContainText('Shown on the Pro plan and above.')
    // One tag, as on the board; never a second plan label.
    await expect(block(page, id).getByText('Locked · plan', { exact: true })).toHaveCount(1)
    await expect(block(page, id)).not.toContainText('Internal plan')
  }
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=free;detail=v2')
  // A block whose rows follow the job keeps one plain slot at its height, never unnamed rows.
  await expect(block(page, 'honesty.check_families').locator('[data-locked-slot-block]')).toHaveCount(1)
  await expect(block(page, 'honesty.check_families').locator('[data-locked-row]')).toHaveCount(0)
  // The luck block is locked on Free too, with its five named rows and no value.
  const luck = block(page, 'honesty.chance_line')
  await expect(locked('honesty.chance_line')).toHaveAttribute('data-block-state', 'locked')
  await expect(luck.locator('[data-locked-row]')).toHaveText(['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds', 'Placebo'])
  await expect(page.locator('[data-chance-words]')).toHaveCount(0)

  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2')
  await expect(page.locator('[data-block-state="locked"]')).toHaveCount(1)
  await expect(locked('honesty.chance_line')).toHaveAttribute('data-block-state', 'locked')
  await expect(locked('honesty.chance_line')).toHaveAttribute('data-locked-plan', 'internal')
  await expect(luck.locator('[data-locked-row]')).toHaveText(['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds', 'Placebo'])
  await expect(luck.locator('[data-locked-slot]')).toHaveCount(5)
  await expect(luck).toContainText('Shown on the internal research plan only.')
  await expect(luck.getByText('Locked · plan', { exact: true })).toHaveCount(1)
  // Its values are not on the page: no digit in the locked body.
  expect(await luck.locator('[data-locked-body]').innerText()).not.toMatch(/\d/)
  await expect(locked('honesty.check_families')).toHaveAttribute('data-block-state', 'ok')
  await expect(page.locator('[data-family-check="sharpe_above_chance"]')).toHaveCount(0)

  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=internal;detail=v2')
  await expect(page.locator('[data-block-state="locked"]')).toHaveCount(0)
})

test('a block opens in full by its address and returns to the Details tab', async ({ page }) => {
  await open(page, `${QUIET}?tab=details`, 'role=investor;detail=v2')
  await block(page, 'outcome.named_episodes').getByRole('link', { name: 'Open Market episodes' }).click()
  await expect(page).toHaveURL(/\?tab=details&block=outcome\.named_episodes$/)
  const episodes = block(page, 'outcome.named_episodes').locator('[data-named-episodes]')
  await expect(episodes.locator('[data-episode]')).toHaveCount(5)
  await expect(episodes.locator('[data-coverage="covered"]')).toHaveCount(0)
  await page.locator('[data-back-to-overview]').click()
  await expect(page.locator('[data-report-cards]')).toBeVisible()

  await open(page, `${QUIET}?tab=details&block=context.benchmarks`, 'role=investor;detail=v2')
  const lines = block(page, 'context.benchmarks').locator('[data-benchmark]')
  await expect(lines.first()).toHaveText('SPY')
  await expect(lines).toHaveCount(4)
  await open(page, `${QUIET}?tab=details`, 'role=investor;detail=audit')
  await expect(block(page, 'honesty.seed_variance').locator('[data-seeds-completed]')).toHaveText('3 of 4 seeds finished')
  await expect(block(page, 'honesty.seed_variance').locator('[data-seed-status="skipped"]')).toHaveCount(1)
})

test('a set: led by its kept variant, its variants on their own page, the set view under Details, no compare-all', async ({ page }) => {
  await open(page, SET, 'role=investor;set=kept')
  await expect(tabs(page)).toHaveText(['Overview', 'Worst fall', 'Trades and costs', 'Checks', 'Details'])
  await expect(page.locator('[data-variant-chosen="kept"]')).toBeVisible()
  await page.locator('[data-variants-link]').click()
  await expect(page).toHaveURL(/\?tab=variants$/)
  await expect(page.getByRole('heading', { level: 1, name: /^\d+ variants$/ })).toBeVisible()
  await expect(page.locator('[data-setting-grid] [data-grid-cell]').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /compare all/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /compare all/i })).toHaveCount(0)
  await open(page, `${SET}?tab=details`, 'role=investor;set=kept')
  await expect(page.locator('[data-set-view]')).toBeVisible()
  await expect(page.getByRole('button', { name: /compare all/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /compare all/i })).toHaveCount(0)
  // With nothing kept, the base variant leads, never the best.
  await open(page, SET, 'role=investor')
  await expect(page.locator('[data-variant-chosen="base"]')).toBeVisible()
})

test('at 390 px every tab stays inside the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const query of ['', '?tab=falls', '?tab=costs', '?tab=checks', '?tab=details', '?tab=variants']) {
    await open(page, `${SET}${query}`, 'role=investor;set=kept;detail=audit')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  }
})
