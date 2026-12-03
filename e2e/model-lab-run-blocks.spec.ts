import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'

/*
 * Run page blocks 5 (Why) and 7 (Data) on the synthetic fixtures (F4.1a): the tests that
 * tried to break it (data, "Not judged yet") beside the prediction parts, rows dropped
 * by each filter, when each input was known, and the named limit for delisted stocks.
 * `detail=audit` is a thorough run's bundle with the leakage audit; `v1` an older bundle.
 * PLAYWRIGHT_CAPTURE=1 also writes the contact-sheet captures to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SINGLE = `/lab/runs/${fixtureId('test:one-2')}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
// A session without Clerk Development keys (a cloud agent) runs this spec with placeholder keys,
// `--no-deps` and E2E_CLERK_PLACEHOLDER=1: the cookies below stop Clerk's development handshake,
// and the placeholder host's own failures are the only console errors set aside. Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
// Close-ups of one block: the fixed site header and the fixture preview control would sit over it.
const HIDE_FIXED = 'body > * .fixed:not([data-run-block] *) { opacity: 0 !important; }'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-f41-blocks'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, state: string, depth: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    { name: 'model_lab_depth', value: depth, url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(SINGLE)
  await expect(page.locator('[data-run-block="why"]')).toBeVisible()
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test('guided: one input chart, the audit as counts not judged, rows by filter and the named limit', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() !== 'error' || (placeholder && m.location().url.startsWith('https://placeholder.clerk.accounts.dev/'))) return
    errors.push(`${m.text()} ${m.location().url}`)
  })
  await open(page, 'role=investor;detail=audit', 'guided')
  const why = page.locator('[data-run-block="why"]')
  // The inputs are drawn once, by the served prediction block (B2.7), with its direction part.
  await expect(why.locator('[data-drivers]')).toHaveCount(1)
  await expect(why.locator('[data-part="Inputs the model leaned on"]')).toHaveCount(1)
  await expect(why.locator('[data-part="Direction of each input"]')).toHaveCount(1)
  await expect(why.locator('[data-calibration]')).toHaveCount(1)
  // Not built names what is not built, never the calibration chart drawn above it.
  await expect(why.locator('[data-not-built]')).toHaveCount(1)
  await expect(why.locator('[data-not-built]')).toContainText('score by horizon · share of the best days')
  await expect(why.locator('[data-not-built]')).not.toContainText('predicted against what happened')
  await expect(why.locator('[data-audit-counts]')).toContainText('6 tests · 5 ran · 1 did not run')
  await expect(why.locator('[data-not-judged]')).toContainText(/^Not judged yet/)
  // Data, not checks: no state mark and no rows at Guided.
  await expect(why.locator('[data-check-mark], [data-check-row]')).toHaveCount(0)
  await expect(why.locator('[data-audit-test]')).toHaveCount(0)
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-row-filter]')).toHaveCount(3)
  await expect(data.locator('[data-row-filter="incomplete_rows"]')).toContainText('dropped')
  await expect(data.locator('[data-row-filter="feature_selection"]')).toContainText('None dropped')
  await expect(data.locator('[data-timing-summary]')).toContainText('7 inputs · used 1 session after measured')
  await expect(data.locator('[data-timing-lines]')).toHaveCount(0)
  const limit = data.locator('[data-named-limit="survivorship"]')
  await expect(limit.getByRole('heading', { name: 'Stocks from today’s list' })).toBeVisible()
  await expect(limit.getByRole('link', { name: 'See stocks used' })).toHaveAttribute('href', '#claim')
  expect(errors).toEqual([])
})

test('advanced: each audit test on its score scale, and each input group on one session axis', async ({ page }) => {
  await open(page, 'role=investor;detail=audit', 'advanced')
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-audit-test]')).toHaveCount(6)
  await expect(why.locator('[data-audit-strip]')).toHaveCount(5)
  await expect(why.locator('[data-audit-group]')).toHaveCount(2)
  // One term per reason (FV-19): "Not tested", with the engine's reason in words beside it.
  await expect(why.locator('[data-audit-test="shuffled_labels"] [data-missing-value]')).toHaveAttribute('data-reason', 'Not tested')
  await expect(why.locator('[data-audit-test="shuffled_labels"] [data-audit-missing]')).toContainText('Too costly to run')
  // The planted input is scored by rank correlation: its own axis, never the AUC one.
  await expect(why.locator('[data-audit-group="inputs"] [data-audit-axis]')).toHaveCount(2)
  await expect(why.locator('[data-audit-group="inputs"] [data-audit-scale="spearman"] [data-audit-test="planted_future_input"]')).toHaveCount(1)
  await expect(why.locator('[data-audit-scale="spearman"] [data-audit-metric]')).toHaveText('Rank correlation')
  // The planted input's row serves no chance: its axis prints its ends only, and the legend names served chance only.
  await expect(why.locator('[data-audit-scale="spearman"] [data-audit-tick]')).toHaveCount(2)
  await expect(why.locator('[data-leakage-audit]')).toContainText('Chance, AUC 0.50')
  await expect(why.locator('[data-leakage-audit]')).not.toContainText('0 is chance')
  await expect(why.locator('[data-audit-test="permutation"] [data-null-band]')).toHaveCount(1)
  await expect(why.locator('[data-skill-kept]').first()).toHaveText('keeps 83%')
  await expect(why.locator('[data-audit-facts]')).toHaveCount(0)
  // Ink only: nothing in block 5 is painted in the gain colour.
  const painted = await why.evaluate((root) => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--up)'
    root.appendChild(probe)
    const up = getComputedStyle(probe).color
    probe.remove()
    return [...root.querySelectorAll('*')].filter((el) => { const s = getComputedStyle(el); return s.backgroundColor === up || s.color === up }).length
  })
  expect(painted).toBe(0)
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-timing-group]')).toHaveCount(2)
  await expect(data.locator('[data-timing-group="context"]')).toContainText('market context')
  // Published is never placed on the axis: its dashed mark and reason sit beside it.
  await expect(data.locator('[data-timing-group] [data-stop="published"]')).toHaveCount(0)
  await expect(data.locator('[data-timing-group="feature"] [data-missing-value]')).toHaveAttribute('data-reason', 'Not recorded')
  await expect(data.locator('[data-timing-group="feature"] [data-stop]')).toHaveCount(3)
  // Marks keep the served order on the axis: measured, then used, then traded.
  const places = await data.locator('[data-timing-group="feature"] [data-stop]').evaluateAll((els) => els.map((el) => [el.getAttribute('data-stop'), (el as HTMLElement).getBoundingClientRect().x] as const))
  expect([...places].sort((a, b) => a[1] - b[1]).map(([s]) => s)).toEqual(['measured', 'used', 'traded'])
  await expect(data.locator('[data-timing-contract]')).toHaveCount(0)
})

test('full (admin): every input, the audit seeds and draws, the timing contract and the rows at each step', async ({ page }) => {
  await open(page, 'role=admin;detail=audit', 'lab')
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-audit-facts]').first()).toContainText('seed 1701')
  // Each fact stays on one line, and a separator stays with the fact before it: no line starts with "·".
  const wrapped = await why.locator('[data-audit-fact]').evaluateAll((els) => els.filter((el) => { const s = getComputedStyle(el); return s.whiteSpace !== 'nowrap' || el.getBoundingClientRect().height > 1.5 * parseFloat(s.lineHeight) }).length)
  expect(wrapped).toBe(0)
  const leading = await why.locator('[data-audit-fact]').evaluateAll((els) => els.filter((el) => (el.textContent ?? '').trim().startsWith('·')).length)
  expect(leading).toBe(0)
  // Full lists every input once, in the served prediction block's chart and table.
  await expect(why.locator('[data-drivers] [data-driver]')).toHaveCount(6)
  await expect(why.locator('[data-drivers]')).toHaveCount(1)
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-timing-contract] dt')).toHaveCount(8)
  await expect(data.locator('[data-timing-contract]')).toContainText('America/New_York')
  await expect(data.locator('[data-row-steps]')).toHaveCount(1)
})

test('an older bundle keeps every part in place with its reason', async ({ page }) => {
  await open(page, 'role=investor;detail=v1', 'advanced')
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-part="Tests that tried to break it"]')).toHaveAttribute('data-absent', 'Not tested')
  await expect(why.locator('[data-part="Inputs the model leaned on"]')).toHaveAttribute('data-absent', 'Not recorded')
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-part="Rows dropped before scoring"]')).toHaveAttribute('data-absent', 'Not recorded')
  await expect(data.locator('[data-timing-lines]')).toHaveCount(1)
  await expect(data.locator('[data-named-limit]')).toHaveCount(1)
})

test('a moment with no session stays off the axis: used not recorded is its mark and reason, never a placed stop', async ({ page }) => {
  await open(page, 'role=investor;detail=no-lag', 'advanced')
  const data = page.locator('[data-run-block="data"]')
  const group = data.locator('[data-timing-group="feature"]')
  await expect(group.locator('[data-missing-stop="used"]')).toBeVisible()
  await expect(group.locator('[data-missing-stop="used"] [data-missing-value]')).toHaveAttribute('data-reason', 'Not recorded')
  await expect(data.locator('[data-stop="used"]')).toHaveCount(0)
  await expect(group.locator('[data-stop]')).toHaveCount(1)
  await expect(data.locator('[data-timing-summary]')).toContainText('used after measured')
})

test('at 390 and 320 px blocks 5 and 7 stay inside the page, and their marks take focus where they explain', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, 'role=admin;detail=audit', 'lab')
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    for (const block of ['why', 'data']) {
      const box = (await page.locator(`[data-run-block="${block}"]`).boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }
  }
  // The "Not judged yet" term opens its meaning by keyboard.
  const term = page.locator('[data-not-judged] [tabindex="0"]')
  await term.focus()
  await expect(term).toBeFocused()
  await expect(term).toHaveAttribute('aria-label', /Values only/)
})

test('captures for the contact sheet (PLAYWRIGHT_CAPTURE=1)', async ({ page, browser }) => {
  test.skip(!capture, 'captures are opt-in')
  test.setTimeout(300_000)
  mkdirSync(out, { recursive: true })
  const words: Record<string, number> = {}
  for (const [depth, role, label] of [['guided', 'investor', 'guided'], ['lab', 'admin', 'full']] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: width > 800 ? 900 : 844 }, deviceScaleFactor: 2, colorScheme: scheme, reducedMotion: 'reduce' })
        const p = await context.newPage()
        await p.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
        await open(p, `role=${role};detail=audit`, depth)
        await p.waitForLoadState('networkidle').catch(() => undefined)
        await p.addStyleTag({ content: HIDE_FIXED })
        for (const block of ['why', 'data']) {
          const name = `block-${block === 'why' ? 5 : 7}-${block}-${label}-${scheme}-${width}`
          await p.locator(`[data-run-block="${block}"]`).screenshot({ path: join(out, `${name}.png`), animations: 'disabled' })
          words[name] = await p.locator(`[data-run-block="${block}"]`).evaluate((el) => (el as HTMLElement).innerText.split(/\s+/).filter(Boolean).length)
        }
        await context.close()
      }
    }
  }
  // The older bundle at Advanced, for the "absent with its reason" state.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' })
  const p = await context.newPage()
  await open(p, 'role=investor;detail=v1', 'advanced')
  await p.addStyleTag({ content: HIDE_FIXED })
  for (const block of ['why', 'data']) await p.locator(`[data-run-block="${block}"]`).screenshot({ path: join(out, `block-${block === 'why' ? 5 : 7}-${block}-older-bundle-light-1440.png`), animations: 'disabled' })
  await open(p, 'role=investor;detail=audit', 'advanced')
  await p.addStyleTag({ content: HIDE_FIXED })
  for (const block of ['why', 'data']) await p.locator(`[data-run-block="${block}"]`).screenshot({ path: join(out, `block-${block === 'why' ? 5 : 7}-${block}-advanced-light-1440.png`), animations: 'disabled' })
  await context.close()
  writeFileSync(join(out, 'words.json'), JSON.stringify(words, null, 2))
  expect(page).toBeTruthy()
})
