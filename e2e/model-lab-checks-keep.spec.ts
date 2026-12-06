import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * F2.2 on the synthetic fixtures, in the run report (FO-4, round-3 board RunReport-Checks):
 * claim and stress rows in "Does it hold up?", the luck rows in "Could it be luck?", the stress
 * bars in "Under stress", never a total across families, the luck rows' state raised by trials,
 * and "Keep this variant" (B2.6) kept and refused. PLAYWRIGHT_CAPTURE=1 also writes the contact
 * sheet (light and dark, 1440 px) to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// A single run of its own thesis: keeping it changes no other spec's page.
const KEEP_RUN = `/lab/runs/${fixtureId('test:one-3')}`
const SINGLE = `/lab/runs/${fixtureId('test:one-2')}`
const SET = `/lab/runs/${fixtureId('results:set-1')}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-checks-keep'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function cookies(page: Page, state: string, depth: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
}

async function open(page: Page, path: string, state: string, depth = 'guided') {
  await cookies(page, state, depth)
  await page.goto(path)
  await streamed(page)
  await expect(page.locator('[data-run-report]')).toBeVisible()
}

const block = (page: Page, id: string) => page.locator(`[data-result-block="${id}"]`)

test('claim and stress rows sit in their board blocks, the stress bars beside them, never a total across families', async ({ page }) => {
  // The luck rows (Sharpe above chance, deflated Sharpe) are on the internal plan only (ENG-352).
  await open(page, `${SINGLE}?tab=checks`, 'role=investor;plan=internal;detail=v2')
  const families = block(page, 'honesty.check_families')
  for (const id of ['excess_after_costs', 'costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period']) await expect(families.locator(`[data-family-check="${id}"]`)).toBeVisible()
  const luck = block(page, 'honesty.chance_line')
  for (const id of ['sharpe_above_chance', 'deflated_sharpe']) await expect(luck.locator(`[data-family-check="${id}"]`)).toBeVisible()
  await expect(page.locator('[data-judged-on]')).toHaveText('Claims judged on the test periods; no hold-out was kept.')
  // Exit criterion 3: no figure adds families together (6 guards + 3 claims + 4 stress = 13).
  await expect(page.locator('[data-run-report]')).not.toContainText(/ of 13\b/)
  // Under stress: one signed bar per scenario, as on the board.
  const stress = page.locator('[data-stress-view]')
  await expect(stress.locator('[data-stress-bar]')).toHaveCount(6)
  await expect(stress.locator('[data-stress-scale]')).toHaveText(/^Points ahead of .+ · scale −\S+ to \+\S+$/)
})

test('an older bundle keeps every stress check not evaluated, with its reason, never a pass', async ({ page }) => {
  await open(page, `${SINGLE}?tab=checks`, 'role=investor;detail=v1')
  const rows = block(page, 'honesty.check_families').locator('[data-check-family="stress"][data-family-check]')
  await expect(rows).toHaveCount(4)
  for (const row of await rows.all()) await expect(row).toHaveAttribute('data-check-state', 'not_evaluated')
})

test('the same Sharpe does not read as holding once the trials raise the bar', async ({ page }) => {
  await open(page, `${SINGLE}?tab=checks`, 'role=investor;plan=internal;detail=v2;checks=trials')
  const row = page.locator('[data-family-check="sharpe_above_chance"]')
  await expect(row).toBeVisible()
  await expect(row).not.toHaveAttribute('data-check-state', 'holds')
})

test('keep is offered only when every guard holds; kept, it becomes the thesis standing', async ({ page }) => {
  // Keep is internal-only, as on backend main (MINIMUM_PLAN keep = internal): Pro is not offered it at all.
  await open(page, SINGLE, 'role=investor;plan=pro;detail=v2')
  await expect(page.locator('[data-keep-variant]')).toHaveCount(0)
  // Bundle v1 has no signal and trade times: a guard is not evaluated, so Keep is not offered.
  await open(page, SINGLE, 'role=investor;plan=internal;detail=v1')
  await expect(page.locator('[data-keep-variant]')).toBeDisabled()
  await expect(page.locator('[data-keep-needs]')).toHaveText('Needs every guard to hold')

  await open(page, KEEP_RUN, 'role=investor;plan=internal;detail=v2')
  // The fixture world lives as long as the server: a rerun finds the keep already standing.
  if (!(await page.locator('[data-kept-mark]').count())) {
    const keep = page.locator('[data-keep-variant]')
    await expect(keep).toBeEnabled()
    await keep.click()
  }
  await expect(page.locator('[data-kept-mark]')).toHaveText('Kept')
  await page.goto(`/lab/theses/${fixtureId('thesis:cheap')}`)
  await expect(page.locator('[data-standing-variant="v001"]')).toBeVisible()
})

test('a refused keep shows its reason and the guards that block, as a warning, not an error', async ({ page }) => {
  await open(page, SINGLE, 'role=investor;plan=internal;detail=v2;keep=refuse')
  await page.locator('[data-keep-variant]').click()
  const refused = page.locator('[data-keep-refused="guard_does_not_hold"]')
  await expect(refused).toBeVisible()
  await expect(refused.locator('[data-prompt-panel]')).toHaveAttribute('data-status', 'warning')
  await expect(refused).toContainText('A guard does not hold.')
  await expect(refused.locator('[data-keep-blocking-guard="costs_charged"]')).toContainText('Costs charged')
  await expect(page.locator('[data-kept-mark]')).toHaveCount(0)
})

test('a partial set keeps its failed variant in its cell, with its reason', async ({ page }) => {
  await cookies(page, 'role=investor;set=partial', 'guided')
  await page.goto(`${SET}?tab=variants`)
  await streamed(page)
  // On the variants page the variant that did not finish keeps its cell, with its reason.
  await expect(page.locator('[data-grid-cell="empty"] [data-missing-value]')).toHaveCount(1)
})

test('contact sheet: run page and checks, light and dark', async ({ page }) => {
  test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 writes the contact sheet')
  mkdirSync(out, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    for (const depth of ['guided', 'lab'] as const) {
      await open(page, SINGLE, 'role=admin;detail=v2', depth)
      await page.evaluate(() => document.fonts.ready)
      await page.addStyleTag({ content: 'body > * .fixed:not([data-result-block] *) { opacity: 0 !important; }' })
      await page.screenshot({ path: join(out, `run-${depth}-${scheme}.png`), fullPage: true })
      await open(page, `${SINGLE}?tab=checks`, 'role=admin;detail=v2', depth)
      await page.addStyleTag({ content: 'body > * .fixed:not([data-result-block] *) { opacity: 0 !important; }' })
      await page.screenshot({ path: join(out, `checks-${depth}-${scheme}.png`), fullPage: true })
    }
  }
})
