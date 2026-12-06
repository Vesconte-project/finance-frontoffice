import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks) on the
 * synthetic fixtures (round 3). The tabs follow ResultBlocks (FV-36): the Overview holds the
 * job's first two blocks, every other block a board draws is its own tab, then Checks; a set's
 * variants are their own page (`?tab=variants`). No Details tab and no `?block=` address: the
 * blocks no board draws are not on the page. Every block is in one of its states (ok, locked by
 * plan with no upgrade button; not evaluated is drawn on its rows); the set is led by its kept
 * variant, never the best; each page keeps the FV-35 height on Free, Pro and internal.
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

async function open(page: Page, path: string, state = 'role=investor') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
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
  // Beat a benchmark, as ResultBlocks draws it: the first two blocks, then one tab per block, then Checks.
  await expect(tabs(page)).toHaveText(['Overview', 'Worst fall', 'Trades and costs', 'Checks', 'Leakage and timing'])
  // A single run has no variants page link.
  await expect(page.locator('[data-variants-link]')).toHaveCount(0)
  await expect(page.locator('[data-job-measure]')).toHaveText(/^[+−]\d+\.\d%$/)
  // The headline, the return over time, then the board's three cards.
  expect(await page.locator('[data-run-report] [data-result-block]').evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('data-result-block')))).toEqual(['outcome.headline', 'outcome.equity'])
  await expect(page.locator('[data-report-cards] [data-result-block]').first()).toBeVisible()

  await tabs(page).filter({ hasText: 'Worst fall' }).click()
  await expect(page).toHaveURL(/\?tab=falls$/)
  await expect(page.locator('[data-report-block-tab]')).toBeVisible()
  await expect(block(page, 'outcome.drawdowns')).toBeVisible()
  await tabs(page).filter({ hasText: 'Trades and costs' }).click()
  await expect(page).toHaveURL(/\?tab=costs$/)
  await expect(block(page, 'tradability.costs')).toBeVisible()

  await tabs(page).filter({ hasText: 'Checks' }).click()
  await expect(page).toHaveURL(/\?tab=checks$/)
  await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'checks')
  await expect(page.locator('[data-keep-rule]')).toBeVisible()
  for (const id of ['honesty.check_families', 'honesty.chance_line', 'honesty.hold_out', 'honesty.checks']) await expect(block(page, id)).toBeVisible()
  await expect(page.locator('[data-stress-view]')).toBeVisible()
  // The guards stand on Checks, each row an anchor.
  await expect(block(page, 'honesty.checks').locator('[data-check-row]')).toHaveCount(6)
  // The first rebuild's Details tab and `?block=` addresses are gone: they read the Overview.
  for (const query of ['?tab=details', '?tab=details&block=outcome.named_episodes', '?tab=variants']) {
    await page.goto(`${QUIET}${query}`)
    await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'overview')
  }
  await expect(block(page, 'outcome.named_episodes')).toHaveCount(0)
})

test('each job leads with its own measure', async ({ page }) => {
  await open(page, BEAT, 'role=investor;detail=v2')
  await expect(page.locator('[data-job-measure="excessPoints"]')).toHaveText(/ pts$/)
  await open(page, RISE, 'role=investor;detail=v2')
  await expect(page.locator('[data-job-measure="hitRate"]')).toHaveText(/^\d+%$/)
})

test('a block is ok, a check not evaluated with its reason, or locked by plan with no upgrade button', async ({ page }) => {
  await open(page, `${QUIET}?tab=falls`, 'role=investor;detail=v1')
  await expect(state(page, 'outcome.drawdowns')).toHaveAttribute('data-block-state', 'ok')
  // An older bundle exports no stress checks: each row keeps its place, not evaluated, never a pass.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;detail=v1')
  const stress = block(page, 'honesty.check_families').locator('[data-check-family="stress"][data-family-check]')
  expect(await stress.count()).toBeGreaterThan(0)
  for (const row of await stress.all()) await expect(row).toHaveAttribute('data-check-state', 'not_evaluated')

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
  for (const [id, tab] of [['honesty.check_families', 'checks'], ['honesty.checks', 'checks']]) {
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

test('Leakage and timing (FV-38): the audit and the timing track, each with what it shows and every served value, the same for every plan', async ({ page }) => {
  for (const plan of ['free', 'internal'] as const) {
    await open(page, `${QUIET}?tab=checks`, `role=investor;plan=${plan};detail=audit`)
    // Not on Checks: Checks keeps its board.
    await expect(page.locator('[data-report-checks] [data-leakage-audit], [data-report-checks] [data-timing-lines]')).toHaveCount(0)
    await tabs(page).filter({ hasText: 'Leakage and timing' }).click()
    await expect(page).toHaveURL(/\?tab=data$/)
    await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'data')
    const audit = block(page, 'honesty.leakage_audit')
    const timing = block(page, 'data.timing')
    await expect(state(page, 'honesty.leakage_audit')).toHaveAttribute('data-block-state', 'ok')
    await expect(state(page, 'data.timing')).toHaveAttribute('data-block-state', 'ok')
    // One line for a beginner on what each shows, then the served values for an expert.
    await expect(audit.locator('[data-block-lede]')).toHaveText(/^Each test breaks the data on purpose/)
    await expect(timing.locator('[data-block-lede]')).toHaveText(/^When each input was measured/)
    await expect(audit.locator('[data-leakage-audit]')).toContainText(/p 0\.\d{3}/)
    await expect(timing.locator('[data-timing-lines]')).toBeVisible()
    await expect(timing).toContainText('Bars read')
    await expect(timing).toContainText('Daily bars · regular session · official close')
    await expect(page.locator('[data-report-data] [data-being-built]')).toHaveCount(0)
  }
  // A run that did not ask for the audit: the audit says why at its size; the timing is still drawn.
  await open(page, `${QUIET}?tab=data`, 'role=investor;plan=pro;detail=v2')
  await expect(state(page, 'honesty.leakage_audit')).toHaveAttribute('data-block-state', 'not_evaluated')
  await expect(block(page, 'honesty.leakage_audit')).toContainText('Asked for on thorough runs only.')
  await expect(state(page, 'data.timing')).toHaveAttribute('data-block-state', 'ok')
})

test('a set: led by its kept variant, its variants on their own page, no compare-all', async ({ page }) => {
  await open(page, SET, 'role=investor;set=kept')
  await expect(tabs(page)).toHaveText(['Overview', 'Worst fall', 'Trades and costs', 'Checks', 'Leakage and timing'])
  await expect(page.locator('[data-variant-chosen="kept"]')).toBeVisible()
  await page.locator('[data-variants-link]').click()
  await expect(page).toHaveURL(/\?tab=variants$/)
  await expect(page.getByRole('heading', { level: 1, name: /^\d+ variants$/ })).toBeVisible()
  await expect(page.locator('[data-setting-grid] [data-grid-cell]').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /compare all/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /compare all/i })).toHaveCount(0)
  // With nothing kept, the base variant leads, never the best.
  await open(page, SET, 'role=investor')
  await expect(page.locator('[data-variant-chosen="base"]')).toBeVisible()
})

test('at 390 px every tab stays inside the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const query of ['', '?tab=falls', '?tab=costs', '?tab=checks', '?tab=variants']) {
    await open(page, `${SET}${query}`, 'role=investor;set=kept;detail=audit')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  }
})

// FV-35: one fold of length per page, on every plan, at the board's two widths, in the plain
// state and in the served states that lengthen Checks (a seen hold-out; a set picked after results).
// `asked checks` is one variant picked from the grid: its header names the variant's settings and Back to set.
const PAGES = { overview: SET, checks: `${SET}?tab=checks`, 'leakage and timing': `${SET}?tab=data`, 'asked checks': `${SET}?tab=checks&variant=v014`, falls: `${SET}?tab=falls`, costs: `${SET}?tab=costs`, variants: `${SET}?tab=variants` } as const
// `holdout=kept` is sealed, or opened once the hold-out spec has opened it on this server.
const STATES = ['set=kept', 'set=kept;holdout=kept', 'set=kept;holdout=seen', 'set=honest', 'set=honest;holdout=kept', 'set=honest;holdout=seen'] as const
for (const plan of ['free', 'pro', 'internal'] as const) {
  for (const [width, max] of [[1440, 1800], [390, 1700]] as const) {
    test(`${plan} at ${width} px: every report page stays within ${max} px`, async ({ page }) => {
      test.setTimeout(240_000)
      await page.setViewportSize({ width, height: 900 })
      for (const extra of STATES) {
        for (const [name, path] of Object.entries(PAGES)) {
          await open(page, path, `role=investor;plan=${plan};detail=v2;${extra}`)
          const height = await page.evaluate(() => document.documentElement.scrollHeight)
          expect(height, `${name} on ${plan} at ${width} with ${extra}`).toBeLessThanOrEqual(max)
        }
      }
    })
  }
}

for (const width of [1440, 390]) {
  test(`a guard mark on the thesis page lands on its row in Checks, in view, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 800 ? 900 : 844 })
    await open(page, QUIET, 'role=investor;plan=pro;detail=v2')
    await page.goto(`/lab/theses/${fixtureId('thesis:quiet')}`)
    const mark = page.getByRole('region', { name: 'Latest run' }).getByRole('link', { name: /^Snapshot identified by content hash: / })
    await expect(mark).toHaveAttribute('href', /\?tab=checks#check-snapshot_by_content_hash$/)
    await mark.click()
    await expect(page).toHaveURL(/\?tab=checks#check-snapshot_by_content_hash$/)
    await streamed(page)
    const row = page.locator('#check-snapshot_by_content_hash')
    await expect(row).toBeVisible()
    await expect(row).toBeInViewport()
  })
}
