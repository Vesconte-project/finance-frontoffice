import { expect, test, type Locator, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { DEFAULT_FIXTURE_STATE, FixtureSource, worldNamed } from '../lib/model-lab/fixtures/source'
import { pageLength } from './fixtures/page-length'
import { streamed } from './fixtures/streaming'
import { hydrated } from './fixtures/hydrated'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks) on the
 * synthetic fixtures (round 3). The tabs follow ResultBlocks (FV-36): the Overview holds the
 * job's own first blocks, every other block a board draws is its own tab, then Checks; a set's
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
const BARRIER = `/lab/runs/${fixtureId('test:board-barrier-1')}`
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
  await expect(tabs(page)).toHaveText(['Overview', 'Worst fall', 'Trades and costs', 'Checks'])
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
  await expect(page.locator('[data-checks-tally]')).toBeVisible()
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
  await open(page, BARRIER, 'role=investor;detail=v2')
  await expect(page.locator('[data-job-measure="netReturn"]')).toHaveText(/^[+−]\d+\.\d%$/)
})

test('Gain before loss (ENG-1061): its headline, what came first and after how long; its return, falls and costs each a tab', async ({ page }) => {
  await open(page, BARRIER, 'role=investor;detail=v2')
  expect(await page.locator('[data-run-report] [data-result-block]').evaluateAll((els) => els.slice(0, 4).map((e) => e.getAttribute('data-result-block'))))
    .toEqual(['outcome.headline', 'outcome.wins_losses', 'outcome.time_to_outcome', 'context.comparisons'])
  await expect(tabs(page)).toHaveText(['Overview', 'Return over time', 'Worst fall', 'Trades and costs', 'Checks'])

  const wins = block(page, 'outcome.wins_losses')
  await expect(wins.locator('[data-outcome-headline]')).toHaveText(/^The gain came first \d+\.\d% of the time$/)
  await expect(wins.locator('[data-outcome]')).toHaveCount(3)
  await expect(wins).toContainText('whatever the model said')
  // The bar's parts are as long as the shares written under it.
  const parts = await wins.locator('[data-outcome-part]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
  const shares = (await wins.locator('[data-outcome] dd:first-of-type').allTextContents()).map(Number.parseFloat)
  const drawn = parts.reduce((sum, width) => sum + width, 0)
  parts.forEach((width, i) => expect(Math.abs((width / drawn) * 100 - shares[i])).toBeLessThan(1.5))

  const time = block(page, 'outcome.time_to_outcome')
  await expect(time.locator('[data-outcome-headline]')).toHaveText(/^Half of the gains came within /)
  const rows = time.getByRole('list', { name: 'Trading days until the loss or the gain came' }).getByRole('listitem')
  await expect(rows).toHaveCount(10)
  // Losses on the left, gains on the right; every size is written.
  await expect(rows.nth(2)).toHaveText(/^3Loss first \d+Gain first \d+$/)
  // The same answers in both blocks: each side's rows add up to its count, in the colour it has in the bar.
  const written = (await rows.allTextContents()).map((row) => row.match(/Loss first (\d+)Gain first (\d+)$/)!.slice(1).map(Number))
  const counted = async (key: string) => Number.parseInt(await wins.locator(`[data-outcome="${key}"] dd:last-of-type`).innerText(), 10)
  expect(written.reduce((sum, [loss]) => sum + loss, 0)).toBe(await counted('lossFirst'))
  expect(written.reduce((sum, [, gain]) => sum + gain, 0)).toBe(await counted('gainFirst'))
  const colour = (at: Locator) => at.evaluate((e) => getComputedStyle(e).backgroundColor)
  expect(await colour(time.locator('i[data-tone="left-0"]').first())).toBe(await colour(wins.locator('[data-outcome-part="lossFirst"]')))
  expect(await colour(time.locator('i[data-tone="right-0"]').first())).toBe(await colour(wins.locator('[data-outcome-part="gainFirst"]')))
  await expect(time.locator('p[data-side="centre"]')).toHaveText('Days')
  await expect(time.locator('[data-outcome-rest]')).toHaveText(new RegExp(`^Not drawn: ${await counted('neither')} times? it reached neither within 10 trading days\\.$`))
  await expect(wins.locator('[data-outcome-rule]')).toHaveText('Gains 4% before it loses 4%, within 10 trading days, at closing prices.')
  await expect(wins.locator('[data-outcome-waiting]')).toHaveText(/^\d+ more are not counted: /)

  // A run whose predictions were not kept says so in the blocks' own places.
  await open(page, BARRIER, 'role=investor;detail=v1')
  for (const id of ['outcome.wins_losses', 'outcome.time_to_outcome']) {
    await expect(state(page, id)).toHaveAttribute('data-block-state', 'not_evaluated')
    await expect(block(page, id)).toContainText('No out-of-sample predictions were kept.')
  }
  await open(page, `${BARRIER}?tab=equity`, 'role=investor;detail=v2')
  await expect(block(page, 'outcome.equity').getByRole('heading')).toHaveText(['Return over time'])
  await expect(block(page, 'outcome.equity').getByRole('region', { name: 'Return over time' })).toContainText('This run, after costs')
  for (const [tab, id] of [['falls', 'outcome.drawdowns'], ['costs', 'tradability.costs']]) {
    await open(page, `${BARRIER}?tab=${tab}`, 'role=investor;detail=v2')
    await expect(state(page, id)).toHaveAttribute('data-block-state', 'ok')
  }
})

test('a run that kept no daily series says so where its return would be drawn, never "Being built"', async ({ page }) => {
  // Its own tab for "Gain before loss", the second block of the Overview for every other job.
  for (const path of [`${BARRIER}?tab=equity`, BEAT, RISE]) {
    await open(page, path, 'role=investor;detail=no-series')
    const equity = block(page, 'outcome.equity')
    await expect(equity.getByRole('heading'), path).toHaveText(['Return over time'])
    await expect(state(page, 'outcome.equity'), path).toHaveAttribute('data-block-state', 'not_evaluated')
    await expect(equity, path).toContainText('The daily series was not kept for this run.')
    await expect(equity.locator('[data-being-built]'), path).toHaveCount(0)
  }
})

test('the two blocks of Gain before loss stand side by side on a wide screen; on a phone the second opens from one line; nothing is cut', async ({ page }) => {
  for (const [width, height, beside] of [[1440, 900, true], [820, 1180, true], [390, 844, false], [320, 700, false]] as const) {
    await page.setViewportSize({ width, height })
    await open(page, BARRIER, 'role=investor;detail=v2')
    // FV-35: one screen plus at most one fold, as every report page.
    if (width === 1440) expect(await pageLength(page, width)).toBeLessThanOrEqual(1800)
    if (width === 390) expect(await pageLength(page, width)).toBeLessThanOrEqual(1700)
    if (!beside) await page.locator('[data-first-and-when]').getByRole('button', { name: 'Time to outcome' }).click()
    const [wins, time] = await Promise.all(['outcome.wins_losses', 'outcome.time_to_outcome'].map(async (id) => (await block(page, id).boundingBox())!))
    expect(Math.abs(wins.y - time.y) < 1, `${width}`).toBe(beside)
    if (!beside) expect(time.y).toBeGreaterThan(wins.y + wins.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}`).toBeLessThanOrEqual(0)
    const cut = await page.locator('[data-first-and-when] *').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.classList.contains('sr-only')).map((e) => e.outerHTML.slice(0, 120)))
    expect(cut, `${width}`).toEqual([])
  }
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
  // C2-checks-free (FV-41) draws one "See plans" link beside the tag (in the phone line, the same link); never an upgrade button.
  await expect(families.getByRole('link', { name: /upgrade|pro|plan/i }).filter({ visible: true })).toHaveText(['See plans'])
})

test('plans as backend main serves them (ENG-352): Free sees the checks locked for Pro, Pro sees only the luck block locked', async ({ page }) => {
  const locked = (id: string) => state(page, id)
  for (const [id, tab] of [['honesty.check_families', 'checks'], ['honesty.checks', 'checks']]) {
    await open(page, `${QUIET}?tab=${tab}`, 'role=investor;plan=free;detail=v2')
    await expect(locked(id)).toHaveAttribute('data-block-state', 'locked')
    await expect(locked(id)).toHaveAttribute('data-locked-plan', 'pro')
    await expect(block(page, id)).toContainText('Shown on the Pro plan and above.')
    // One tag in view, as on the board; never a second plan label (the phone line's words are hidden here).
    await expect(block(page, id).getByText('Locked · plan', { exact: true }).filter({ visible: true })).toHaveCount(1)
    await expect(block(page, id)).not.toContainText('Internal plan')
  }
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=free;detail=v2')
  // C2-checks-free: the board's fixed rows, named, each with an empty slot and no value (FV-37).
  await expect(block(page, 'honesty.check_families').locator('[data-locked-row]')).toHaveText(['Ahead after costs', 'Calibrated', 'Costs ×2', 'One day late', 'Break-even cost', 'Each third ahead', 'Each step ahead'])
  // The luck block is locked on Free too, with its named rows, the audit among them, and no value.
  const luck = block(page, 'honesty.chance_line')
  await expect(locked('honesty.chance_line')).toHaveAttribute('data-block-state', 'locked')
  await expect(luck.locator('[data-locked-row]')).toHaveText(['Sharpe above chance', 'Deflated Sharpe', 'Beats base rate', 'Fluke chance', 'Other seeds', 'Placebo and leakage'])
  await expect(page.locator('[data-chance-words]')).toHaveCount(0)

  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2')
  await expect(page.locator('[data-block-state="locked"]')).toHaveCount(1)
  await expect(locked('honesty.chance_line')).toHaveAttribute('data-block-state', 'locked')
  await expect(locked('honesty.chance_line')).toHaveAttribute('data-locked-plan', 'internal')
  // On Pro the audit is served (the Placebo and leakage row), and only the luck rows are locked.
  await expect(luck.locator('[data-locked-row]')).toHaveText(['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds'])
  await expect(luck.locator('[data-locked-slot]')).toHaveCount(4)
  await expect(luck.locator('[data-check-line="placebo"]')).toHaveCount(1)
  await expect(luck).toContainText('Shown on the internal research plan only.')
  await expect(luck.getByText('Locked · plan', { exact: true }).filter({ visible: true })).toHaveCount(1)
  // Its values are not on the page: no digit in the locked body.
  expect(await luck.locator('[data-locked-body]').innerText()).not.toMatch(/\d/)
  await expect(locked('honesty.check_families')).toHaveAttribute('data-block-state', 'ok')
  await expect(page.locator('[data-family-check="sharpe_above_chance"]')).toHaveCount(0)

  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=internal;detail=v2')
  await expect(page.locator('[data-block-state="locked"]')).toHaveCount(0)
})

test('the audit and the timing track (FV-38, FV-40): evidence under Checks and on Worst fall, with what each shows and every served value', async ({ page }) => {
  for (const plan of ['pro', 'internal'] as const) {
    await open(page, `${QUIET}?tab=checks`, `role=investor;plan=${plan};detail=audit`)
    // Not on the check list: Checks keeps its board; the audit row opens the audit's page.
    await expect(page.locator('[data-report-checks] [data-leakage-audit], [data-report-checks] [data-timing-lines]')).toHaveCount(0)
    await page.locator('[data-result-block="honesty.checks"] [data-check-line="placebo"] a').click()
    await expect(page).toHaveURL(/\?tab=checks&evidence=leak$/)
    await expect(page.getByRole('heading', { level: 2, name: 'Placebo and leakage' })).toBeFocused()
    const audit = block(page, 'honesty.leakage_audit')
    await expect(state(page, 'honesty.leakage_audit')).toHaveAttribute('data-block-state', 'ok')
    await expect(audit.locator('[data-block-lede]')).toHaveText(/^Each test breaks the data on purpose/)
    await expect(audit.locator('[data-leakage-audit]')).toContainText(/p 0\.\d{3}/)
    // The timing track stands on Worst fall.
    await open(page, `${QUIET}?tab=falls`, `role=investor;plan=${plan};detail=audit`)
    const timing = block(page, 'data.timing')
    await expect(state(page, 'data.timing')).toHaveAttribute('data-block-state', 'ok')
    await expect(timing.locator('[data-block-lede]')).toHaveText(/^When each input was measured/)
    await expect(timing.locator('[data-timing-lines]')).toBeVisible()
    await expect(timing).toContainText('Bars read')
    await expect(timing).toContainText('Daily bars · regular session · official close')
  }
  // Free: the audit is Pro's (null with the plan reason), locked in place; the timing is still drawn.
  await open(page, `${QUIET}?tab=checks&evidence=leak`, 'role=investor;plan=free;detail=audit')
  await expect(state(page, 'honesty.leakage_audit')).toHaveAttribute('data-block-state', 'locked')
  await expect(page.locator('[data-leakage-audit]')).toHaveCount(0)
  await open(page, `${QUIET}?tab=falls`, 'role=investor;plan=free;detail=audit')
  await expect(state(page, 'data.timing')).toHaveAttribute('data-block-state', 'ok')
  // A run that did not ask for the audit: the audit says why at its size.
  await open(page, `${QUIET}?tab=checks&evidence=leak`, 'role=investor;plan=pro;detail=v2')
  await expect(state(page, 'honesty.leakage_audit')).toHaveAttribute('data-block-state', 'not_evaluated')
  await expect(block(page, 'honesty.leakage_audit')).toContainText('Asked for on thorough runs only.')
  // The retired tab address reads the Overview.
  await open(page, `${QUIET}?tab=data`, 'role=investor;plan=pro;detail=v2')
  await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'overview')
})

test('a set: led by its kept variant, its variants on their own page, no compare-all', async ({ page }) => {
  await open(page, SET, 'role=investor;set=kept')
  await expect(tabs(page)).toHaveText(['Overview', 'Worst fall', 'Trades and costs', 'Checks'])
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
  for (const query of ['', '?tab=falls', '?tab=costs', '?tab=checks', '?tab=checks&evidence=all', '?tab=checks&evidence=leak', '?tab=variants']) {
    await open(page, `${SET}${query}`, 'role=investor;set=kept;detail=audit')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  }
})

test('what drove a run: every input in plain words, whole at every width, its column name in the table of weights', async ({ page }) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, `${BEAT}?tab=checks&evidence=drivers`, 'role=investor;plan=internal;detail=v2')
    const names = page.locator('[data-driver] > span:first-child')
    await expect(page.locator('[data-driver="slope_sma_200_20_pct"] > span').first()).toHaveText('Slope of the 200-day average, as a share of its level')
    expect(await names.evaluateAll((all) => all.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent)), `${width}px`).toEqual([])
    const row = page.locator('[data-driver-table] tbody tr').filter({ hasText: 'cs_rank_traded_value_20' })
    await expect(row).toContainText('Rank against other stocks by average money traded over 20 days')
    // The words leave the first number on the screen.
    const median = await row.getByRole('cell').nth(1).boundingBox()
    expect(median!.x + median!.width, `${width}px`).toBeLessThanOrEqual(width)
  }
})

// FV-35: one fold of length per page, on every plan, at the board's two widths, in the plain
// state and in the served states that lengthen Checks (a seen hold-out; a set picked after results).
// `asked checks` is one variant picked from the grid: its header names the variant's settings and Back to set.
const PAGES = { overview: SET, checks: `${SET}?tab=checks`, 'all evidence': `${SET}?tab=checks&evidence=all`, 'asked checks': `${SET}?tab=checks&variant=v014`, falls: `${SET}?tab=falls`, costs: `${SET}?tab=costs`, variants: `${SET}?tab=variants` } as const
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
          expect(await pageLength(page, width), `${name} on ${plan} at ${width} with ${extra}`).toBeLessThanOrEqual(max)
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

for (const width of [1440, 390]) {
  test(`a reload and Back keep the reader's place on Checks, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 800 ? 500 : 844 })
    const row = page.locator('#check-snapshot_by_content_hash')
    const kept = async (top: number) => {
      await streamed(page)
      await expect(row).toBeVisible()
      await page.waitForTimeout(1500)
      expect(Math.abs(await page.evaluate(() => window.scrollY) - top)).toBeLessThanOrEqual(24)
    }
    await open(page, `${QUIET}?tab=checks#check-snapshot_by_content_hash`, 'role=investor;plan=pro;detail=v2')
    await expect(row).toBeInViewport()
    await hydrated(page)
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' }))
    await page.waitForTimeout(300)
    await expect(row).not.toBeInViewport()
    await page.reload()
    await kept(120)
    await tabs(page).filter({ hasText: 'Overview' }).evaluate((link: HTMLElement) => link.click())
    await expect(page.locator('[data-run-report]')).toHaveAttribute('data-run-report', 'overview')
    await page.waitForTimeout(500)
    await page.goBack()
    await kept(120)
  })
}

/*
 * Founder decision 2026-12-07: the luck hurdle is judged on the larger of the thesis's and the
 * same stocks and rule's trial counts. When the family sets it, the luck page marks that row
 * and draws the family's deflated probability; on a tie (the default fixture) nothing is marked.
 */
test('the luck page marks the scope that sets the bar and draws its deflated probability', async ({ page }) => {
  const world = 'run-report-hurdle'
  const luck = `${QUIET}?tab=checks&evidence=luck`
  await open(page, luck, `role=investor;plan=internal;detail=v2;world=${world}`)
  await expect(page.locator('[data-chance-line]')).toBeVisible()
  await expect(page.locator('[data-sets-bar]')).toHaveCount(0)

  await open(page, luck, `role=investor;plan=internal;detail=v2;checks=family;world=${world}`)
  const marked = page.locator('[data-sets-bar]')
  await expect(marked).toHaveCount(1)
  await expect(page.locator('[data-chance-row="Same stocks and rule"] [data-sets-bar]')).toHaveCount(1)
  // The number drawn is the family's, as the platform judged the checks on it.
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v2', checks: 'family' }, worldNamed(`${world}-expected`))
  const family = (await source.getTestResults(fixtureId('test:one-2'))).chanceLine!.family.deflatedSharpeProbability
  expect(family).not.toBeNull()
  await expect(page.locator('[data-deflated-row] [data-deflated] > span').first()).toHaveText(family!.toFixed(2))
})

test('ENG-836: a run whose thesis searched settings counts the search in its chance line', async ({ page }) => {
  const luck = `${QUIET}?tab=checks&evidence=luck`
  const world = 'run-report-search'
  await open(page, luck, `role=investor;plan=internal;detail=v2;search=on;world=${world}`)
  await expect(page.locator('[data-chance-row="On this thesis"] [data-chance-searched]')).toHaveText(/^ · [\d,]+ from the search$/)
  await expect(page.locator('[data-chance-row="Same stocks and rule"] [data-chance-searched]')).toHaveText(/^ · [\d,]+ from the search$/)
  // The searched trials are part of N: the line never counts fewer trials than the search alone.
  const words = await page.locator('[data-chance-row="On this thesis"] [data-chance-words]').textContent()
  const [, n, searched] = /best of ([\d,]+) by chance.* · ([\d,]+) from the search/.exec(words ?? '') ?? []
  expect(Number(n?.replaceAll(',', ''))).toBeGreaterThan(Number(searched?.replaceAll(',', '')))
  await open(page, luck, `role=investor;plan=internal;detail=v2;world=${world}`)
  await expect(page.locator('[data-chance-words]').first()).toBeVisible()
  await expect(page.locator('[data-chance-searched]')).toHaveCount(0)
})
