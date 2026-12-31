import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'
import { hydrated } from './fixtures/hydrated'

/*
 * Run page polish (README free unit 7) on the round-3 board RunReport-Checks: a failed guard is
 * one inline PromptPanel warning beside the guards on the Checks tab, and its link lands on the
 * guard's row there. (The log-axis timeline, the contributions and the receipt stood on the first
 * rebuild's Details tab, which no board draws: FV-36 dropped them from the run report.)
 * PLAYWRIGHT_CAPTURE=1 also writes whole-page captures (light and dark, 1440 px) to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SINGLE = `/lab/runs/${fixtureId('test:one-2')}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-run-polish'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, state: string, query = '') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(`${SINGLE}${query}`)
  await streamed(page)
  await expect(page.locator('[data-run-report]')).toBeVisible()
}

test('guards that block a keep are one inline warning above the tally, and only there (FV-41)', async ({ page }) => {
  let blockedSomewhere = 0
  for (const state of ['role=investor;detail=audit', 'role=investor;detail=v1', 'role=investor;detail=v2;guards=one-fails', 'role=investor;detail=v2;guards=sample']) {
    await open(page, state, '?tab=checks')
    const section = page.locator('[data-result-block="honesty.checks"]')
    // Every guard that does not hold or was not run blocks a keep (the served `guards_blocking`).
    const blocking = await section.locator('[data-check-row][data-check-state="does_not_hold"], [data-check-row][data-check-state="not_evaluated"]').count()
    const warning = page.locator('[data-report-checks] [data-prompt-panel][data-status="warning"][data-surface="inline"]')
    await expect(warning, state).toHaveCount(blocking ? 1 : 0)
    await expect(section.locator('[data-prompt-panel]'), state).toHaveCount(0)
    blockedSomewhere += blocking
    if (blocking) {
      await expect(warning.locator('[data-prompt-status]')).toHaveText('Warning')
      await expect(warning.locator('[data-prompt-title]')).toHaveText('A guard does not hold')
      await expect(page.locator('[data-guard-warning]')).toHaveAttribute('data-guards-blocking', String(blocking))
      await expect(warning.getByRole('link', { name: /^See the guards?$/ })).toHaveAttribute('href', /\?tab=checks(&[^#]*)?#check-/)
    }
  }
  // The picture fills the warning's height, and the words stand clear of it.
  const compact = page.locator('[data-report-checks] [data-prompt-panel][data-compact]')
  await page.setViewportSize({ width: 640, height: 844 })
  const { gap, short } = await compact.evaluate((panel) => {
    const picture = panel.firstElementChild!.getBoundingClientRect()
    return { gap: panel.lastElementChild!.getBoundingClientRect().left - picture.right, short: panel.clientHeight - picture.height }
  })
  expect(gap).toBeGreaterThanOrEqual(12)
  expect(Math.abs(short)).toBeLessThanOrEqual(1)
  // On a phone the picture goes, and the words keep their distance from the edge.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(compact.locator(':scope > :first-child')).toBeHidden()
  expect(await compact.evaluate((panel) => panel.lastElementChild!.getBoundingClientRect().left - panel.getBoundingClientRect().left - panel.clientLeft)).toBe(12)
  // At least one state had a blocking guard, so the warning and its link were really checked.
  expect(blockedSomewhere).toBeGreaterThan(0)
})

test('whole-page captures for the contact sheet (PLAYWRIGHT_CAPTURE=1)', async ({ browser }) => {
  test.skip(!capture, 'captures are opt-in')
  test.setTimeout(240_000)
  mkdirSync(out, { recursive: true })
  // One reading for every reader (FV-38): the captures differ by role only.
  for (const role of ['investor', 'admin'] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'reduce' })
      const p = await context.newPage()
      await p.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
      await open(p, `role=${role};detail=audit`)
      await hydrated(p)
      await p.screenshot({ path: join(out, `run-${role}-${scheme}-1440.png`), fullPage: true, animations: 'disabled' })
      await context.close()
    }
  }
})
