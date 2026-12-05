import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * Run page polish (README free unit 7): equity on a log axis with the benchmark's
 * fall as an outline, contributions in ink, a failed guard as one inline PromptPanel
 * warning on the Checks tab, and the receipt's quote lines by their stable key (FO-4: the
 * run report's tabs and opened blocks).
 * PLAYWRIGHT_CAPTURE=1 also writes whole-page captures (Guided and Full, light and
 * dark, 1440 px) to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SINGLE = `/lab/runs/${fixtureId('test:one-2')}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-run-polish'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, state: string, depth: string, query = '') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(`${SINGLE}${query}`)
  await streamed(page)
  await expect(page.locator('[data-run-report]')).toBeVisible()
}

test('equity on a log axis, the benchmark fall as an outline, and no red in contributions', async ({ page }) => {
  await open(page, 'role=investor;detail=audit', 'guided', '?tab=details')
  const timeline = page.locator('[data-run-timeline] svg[data-axis="log"]')
  await expect(timeline).toBeVisible()
  await expect(timeline.locator('[data-underwater] [data-benchmark-underwater]')).toHaveCount(1)
  await expect(page.locator('[data-run-timeline]').locator('..').getByText(/below its high$/)).toBeVisible()
  await open(page, 'role=investor;detail=audit', 'guided', '?tab=details&block=why.importance')
  // Ink on both sides of the centre line: the side and the sign carry the direction.
  const bars = page.locator('[data-contributions] [data-share] i')
  // The check below must run on real bars.
  await expect(bars.first()).toBeVisible()
  expect(await bars.count()).toBeGreaterThan(0)
  for (const background of await bars.evaluateAll((els) => els.map((el) => (el as HTMLElement).style.background))) expect(background).toBe('var(--text)')
})

test('a failed guard is one inline warning beside the guards, and only there', async ({ page }) => {
  let failedSomewhere = 0
  for (const state of ['role=investor;detail=audit', 'role=investor;detail=v1']) {
    await open(page, state, 'guided', '?tab=details')
    const section = page.locator('[data-result-block="honesty.checks"]')
    const failing = await section.locator('[data-check-row][data-check-state="does_not_hold"]').count()
    const warning = section.locator('[data-prompt-panel][data-status="warning"][data-surface="inline"]')
    await expect(warning, state).toHaveCount(failing ? 1 : 0)
    await expect(page.locator('[data-report-details] [data-prompt-panel][data-status="warning"]')).toHaveCount(failing ? 1 : 0)
    failedSomewhere += failing
    if (failing) {
      await expect(warning.locator('[data-prompt-status]')).toHaveText('Warning')
      await expect(warning.getByRole('link', { name: /^See the guards?$/ })).toHaveAttribute('href', /\?tab=details(&[^#]*)?#check-/)
    }
  }
  // At least one state had a failing guard, so the warning and its link were really checked.
  expect(failedSomewhere).toBeGreaterThan(0)
})

test('the receipt shows one cost and its lines by key, never a total with nothing reused', async ({ page }) => {
  await open(page, 'role=investor;detail=audit', 'guided', '?tab=details')
  const receipt = page.locator('[data-result-block="honesty.envelope"]')
  await expect(receipt.locator('[data-cost]')).toBeVisible()
  await expect(receipt.getByText('With nothing reused')).toHaveCount(0)
  await expect(receipt.locator('[data-cost-lines] [data-quote-line]')).toHaveCount(5)
  expect(await receipt.locator('[data-cost-lines] [data-quote-line]').evaluateAll((els) => els.map((el) => el.getAttribute('data-quote-line')))).toEqual(['data', 'training', 'rules', 'simulations', 'checks'])
})

test('whole-page captures for the contact sheet (PLAYWRIGHT_CAPTURE=1)', async ({ browser }) => {
  test.skip(!capture, 'captures are opt-in')
  test.setTimeout(240_000)
  mkdirSync(out, { recursive: true })
  for (const [depth, role, label] of [['guided', 'investor', 'guided'], ['lab', 'admin', 'full']] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'reduce' })
      const p = await context.newPage()
      await p.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
      await open(p, `role=${role};detail=audit`, depth)
      await p.waitForLoadState('networkidle').catch(() => undefined)
      await p.screenshot({ path: join(out, `run-${label}-${scheme}-1440.png`), fullPage: true, animations: 'disabled' })
      await context.close()
    }
  }
})
