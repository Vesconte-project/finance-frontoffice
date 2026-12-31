import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'
import { hydrated } from './fixtures/hydrated'

/*
 * The signal-test page variant (kind K1, F4.1b) on the synthetic fixture: a staircase per
 * horizon, rank IC by horizon and by stock, top minus bottom and step order, and the layers
 * the run did not exercise as one plain line each. No route serves a signal test yet, so the
 * fixture run is reached by its id. PLAYWRIGHT_CAPTURE=1 also writes the captures to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SIGNAL = `/lab/runs/${fixtureId('test:signal-1')}`
const STRATEGY = `/lab/runs/${fixtureId('test:one-2')}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
// Placeholder Clerk keys for a session without Development keys (see e2e/model-lab-run-blocks.spec.ts). Inert in CI.
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const HIDE_FIXED = 'body > * .fixed:not([data-run-block] *) { opacity: 0 !important; }'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-f41-signal'
const BASIS = '· close adjusted for splits and dividends, as of Jul 6, 2021'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

/** Block 7 on a signal test: the three facts, served values, and none of the strategy's parts. */
async function expectDataFacts(page: Page) {
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-signal-data-fact="lag"] dd')).toContainText('1 trading day before')
  await expect(data.locator('[data-signal-data-fact="percentile"] dd')).toContainText('From past values only')
  await expect(data.locator('[data-signal-data-fact="windows"] dd')).toContainText('5 days 66 · 20 days 15 · 60 days 4')
  await expect(data.locator('[data-signal-data-facts] [data-missing-value]')).toHaveCount(0)
  // No strategy timing track and no "absent" rows-dropped part: neither applies to a signal test.
  await expect(data.locator('[data-part="When each input was known"], [data-part="Rows dropped before scoring"], [data-timing-lines], [data-timing-summary]')).toHaveCount(0)
  await expect(data).not.toContainText('The engine did not export this')
}

/** Opens a run; `ready` is what the page draws once it is in: the signal view's Why block, or the run report. */
async function open(page: Page, path = SIGNAL, state = 'role=investor', ready = '[data-run-block="why"]') {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
  await expect(page.locator(ready)).toBeVisible()
}

/** Elements painted in the gain or loss colour: none in a signal test. */
const painted = (root: Locator) =>
  root.evaluate((el) => {
    const colour = (name: string) => {
      const probe = document.createElement('i')
      probe.style.color = `var(${name})`
      el.appendChild(probe)
      const value = getComputedStyle(probe).color
      probe.remove()
      return value
    }
    const inks = [colour('--up'), colour('--down')]
    return [...el.querySelectorAll('*')].filter((node) => { const s = getComputedStyle(node); return inks.includes(s.backgroundColor) || inks.includes(s.color) }).length
  })

test('one reading: a staircase per horizon, rank IC by horizon, and the layers it did not exercise in plain words', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() !== 'error' || (placeholder && m.location().url.startsWith('https://placeholder.clerk.accounts.dev/'))) return
    errors.push(`${m.text()} ${m.location().url}`)
  })
  await open(page)
  await expect(page.locator('[data-run-kind]')).toContainText('Signal test · no model, no positions')
  // Still eight blocks, in their places.
  await expect(page.locator('[data-run-block]')).toHaveCount(8)
  const claim = page.locator('[data-run-block="claim"]')
  await expect(claim.locator('[data-does-not-apply]')).toHaveText('No model was trained, no positions were simulated.')
  await expect(claim.locator('[data-signal-horizons]')).toHaveText('5 days · 20 days · 60 days')
  // The price basis beside "Return measured", from the served method facts (decision 7).
  await expect(claim.locator('dd', { has: page.locator('[data-price-basis]') })).toHaveText(`Total return ${BASIS}`)
  await expect(claim.getByText('Costs + slippage')).toHaveCount(0)
  for (const block of ['outcome', 'trade']) {
    await expect(page.locator(`[data-run-block="${block}"] [data-does-not-apply="portfolio"]`)).toHaveText('No positions were simulated.')
    await expect(page.locator(`[data-run-block="${block}"] [data-part]`)).toHaveCount(0)
  }
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-does-not-apply="prediction"]')).toHaveText('No model was trained.')
  await expect(why.locator('[data-part="Inputs the model leaned on"], [data-part="Tests that tried to break it"], [data-not-built]')).toHaveCount(0)
  await expect(why.locator('[data-staircase]')).toHaveCount(3)
  await expect(why.locator('[data-staircase="5"] [data-bar]')).toHaveCount(10)
  await expect(why.locator('[data-staircase="5"] [data-bar][data-served]')).toHaveCount(10)
  // The empty top step at 60 days is off the scale: no bar, its mark and reason under it.
  await expect(why.locator('[data-staircase="60"] [data-bar][data-served]')).toHaveCount(9)
  await expect(why.locator('[data-staircase="60"] [data-bar-values] [data-missing-value]')).toHaveAttribute('data-reason', 'Not calculated')
  await expect(why.locator('[data-staircase="5"] [data-top-minus-bottom]')).toContainText('+1.34 pts')
  await expect(why.locator('[data-staircase="5"] [data-step-order]')).toContainText('+0.96')
  await expect(why.locator('[data-staircase="60"] [data-top-minus-bottom] [data-missing-value]')).toHaveAttribute('data-reason', 'Not calculated')
  await expect(why.locator('[data-staircase="60"] [data-step-order] [data-missing-value]')).toHaveAttribute('data-reason', 'Not calculated')
  await expect(why.locator('[data-ic-horizon]')).toHaveCount(3)
  await expect(why.locator('[data-ic-horizon="5"]')).toContainText('+0.174')
  await expect(why.locator('[data-ic-horizon="5"] [data-ic-sample]')).toHaveText('996 rows · 66 separate windows · Mar 30, 2020 – Jul 6, 2021')
  // Each stock's rings and its table are drawn for every reader (FV-38: no depth modes).
  await expect(why.locator('[data-ic-stocks]')).toHaveCount(1)
  // No range is drawn from nothing: one mark names the ranges not built.
  await expect(why.locator('[data-bar-range], [data-ic-range]')).toHaveCount(0)
  await expect(why.locator('[data-signal-ranges] [data-missing-value]')).toHaveAttribute('data-reason', 'Not built yet')
  await expect(why.locator('[data-signal-ranges]')).toContainText('Ranges around the steps, the rank IC and top − bottom')
  // Values, not checks: no state mark, and nothing painted in the gain or loss colour.
  await expect(why.locator('[data-check-mark], [data-check-row], [data-not-judged]')).toHaveCount(0)
  expect(await painted(why)).toBe(0)
  // Period used: the range, then the day count's mark and its reason (FV-19), never a blank.
  const period = claim.locator('[data-period-used]')
  await expect(period.locator('[data-period-days-missing] [data-missing-value]')).toHaveAttribute('data-reason', 'Not recorded')
  await expect(period).toContainText('Only separate windows were counted, not days.')
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-data-facts]')).toHaveCount(0)
  // Block 7 shows the lag, the past-only percentile and the separate windows (decision 6), with their notes and samples.
  await expectDataFacts(page)
  await expect(data.locator('[data-signal-data-note]')).toHaveCount(2)
  await expect(data.locator('[data-signal-data-rows]')).toHaveCount(1)
  await expect(data.locator('[data-named-limit="survivorship"]')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('every reader: each stock as a ring on the rank IC track, and a table where every null keeps its reason', async ({ page }) => {
  await open(page)
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-ic-horizon="5"] [data-ticker-ic]')).toHaveCount(3)
  await expect(why.locator('[data-ic-horizon="60"] [data-ticker-ic]')).toHaveCount(2)
  const table = why.locator('[data-ic-stocks]')
  await expect(table.locator('[data-ticker]')).toHaveCount(4)
  await expect(table.locator('[data-ticker="INTC"]')).toContainText('+0.181')
  await expect(table.locator('[data-ticker="INTC"]')).toContainText('−0.066')
  // A stock with no rows, and one with too few, each say so in words.
  await expect(table.locator('[data-ticker="T"] [data-missing-value]')).toHaveCount(3)
  const thin = table.locator('[data-ticker="PFE"] [data-missing-value]')
  await expect(thin).toHaveAttribute('data-reason', 'Not calculated')
  await expect(table.locator('[data-ticker="PFE"] [data-missing-detail]')).toHaveText('Too few rows or separate windows.')
  await expect(table.locator('[data-ticker="T"] [data-missing-detail]').first()).toHaveText('No rows fell here.')
  // The step tables and how it was measured, which only Full showed, are on the page for an investor too (FV-38).
  await expect(why.locator('[data-step-tables] table')).toHaveCount(3)
  await expect(why.locator('[data-signal-method]')).toContainText('Each stock’s own past values up to that day')
  await expect(page.locator('[data-run-block="claim"] [data-price-basis]')).toHaveText(BASIS)
  await expectDataFacts(page)
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-signal-data-fact="percentile"] [data-signal-data-note]')).toHaveText('each stock’s own, up to that day, in 10 steps')
  await expect(data.locator('[data-signal-data-fact="windows"] [data-signal-data-note]')).toHaveText('Distinct days ÷ horizon')
  await expect(data.locator('[data-signal-data-rows] > span')).toHaveText(['5 days: 66 windows from 996 rows', '20 days: 15 windows from 951 rows', '60 days: 4 windows from 308 rows'])
})

test('an admin reads the same: every step with its rows, how it was measured, and no engine that did not run', async ({ page }) => {
  await open(page, SIGNAL, 'role=admin')
  const why = page.locator('[data-run-block="why"]')
  await expect(why.locator('[data-step-tables] table')).toHaveCount(3)
  await expect(why.locator('[data-step-tables] [data-step="10"]').last()).toContainText('Not calculated')
  await expect(why.locator('[data-signal-method]')).toContainText('Each stock’s own past values up to that day')
  await expect(why.locator('[data-signal-method]')).toContainText('Close to close')
  // The three facts the route adds, in words: never a raw key.
  const method = why.locator('[data-signal-method]')
  await expect(method).toContainText('PricesClose adjusted for splits and dividends (total return)')
  await expect(method).toContainText('Adjusted as ofJul 6, 2021')
  await expect(method).toContainText('Input known1 trading day before')
  await expect(method).not.toContainText(/priceBasis|priceAdjustedAsOf|lagDays|price basis|lag days/i)
  await expect(page.locator('[data-run-block="claim"] [data-price-basis]')).toHaveText(BASIS)
  await expect(why.locator('[data-ic-horizon="5"] [data-ic-sample]')).toContainText('Mar 30, 2020')
  const data = page.locator('[data-run-block="data"]')
  await expect(data.locator('[data-part="Signals by rule"], [data-part="Rows at each step"]')).toHaveCount(0)
  await expectDataFacts(page)
  await expect(data.locator('[data-signal-data-note]')).toHaveCount(2)
  await expect(data.locator('[data-signal-data-rows] > span')).toHaveText(['5 days: 66 windows from 996 rows', '20 days: 15 windows from 951 rows', '60 days: 4 windows from 308 rows'])
  const receipt = page.locator('[data-run-block="receipt"]')
  await expect(receipt.getByText('Model engine')).toHaveCount(1)
  await expect(receipt.getByText('Run engine')).toHaveCount(1)
  await expect(receipt.getByText('Rules engine')).toHaveCount(0)
  await expect(receipt.getByText('Backtest engine')).toHaveCount(0)
})

test('a strategy run opens the run report: no signal parts and no "does not apply" line', async ({ page }) => {
  const report = async (query: string) => {
    await page.goto(`${STRATEGY}${query}`)
    await streamed(page)
    await expect(page.locator('[data-run-report]')).toBeVisible()
    await expect(page.locator('[data-does-not-apply], [data-staircases], [data-ic-horizons], [data-signal-data-facts]')).toHaveCount(0)
  }
  await open(page, SIGNAL, 'role=investor;detail=audit')
  await report('')
  await expect(page.locator('[data-run-block]')).toHaveCount(0)
  await expect(page.locator('[data-result-block="outcome.headline"] [data-job-measure]')).toHaveCount(1)
  // Every tab of the report reads the strategy run, with no signal part on any of them.
  for (const query of ['?tab=falls', '?tab=costs', '?tab=checks']) await report(query)
})

test('at 390 and 320 px the signal blocks stay inside the page, and a step’s mark opens its reason by keyboard', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, SIGNAL, 'role=admin')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    for (const block of ['claim', 'why', 'data']) {
      const box = (await page.locator(`[data-run-block="${block}"]`).boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }
    // The values under the bars never run together: no two on one line touch.
    const touching = await page.locator('[data-bar-values]').evaluateAll((rows) =>
      rows.flatMap((row) => {
        const boxes = [...row.children].map((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return range.getBoundingClientRect()
        })
        return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => Math.abs(a.top - b.top) < 1 && a.right + 2 > b.left && b.right + 2 > a.left).map(() => i))
      }).length,
    )
    expect(touching, `${width} px`).toBe(0)
  }
  const mark = page.locator('[data-staircase="60"] [data-bar-values] [data-missing-value] button')
  await expect(mark).toHaveAttribute('aria-label', 'Step 10, 60 days: Not calculated. No rows fell here.')
  await mark.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(mark).toBeFocused()
  await expect(page.locator('[data-staircase="60"] [data-missing-tip]')).toContainText('No rows fell here.')
})

test('at 320, 360 and 390 px every rank IC row and the axis share one plot width, for every role', async ({ page }) => {
  test.setTimeout(180_000)
  for (const role of ['investor', 'admin'] as const) {
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await open(page, SIGNAL, `role=${role}`)
      const figure = page.locator('[data-run-block="why"] [data-ic-horizons]')
      const tracks = await figure.locator('[data-ic-horizon] > [role="img"], [data-ic-axis]').evaluateAll((els) =>
        els.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right] }),
      )
      expect(tracks.length, `${role} ${width} px`).toBe(4)
      for (const [left, right] of tracks) {
        expect(Math.abs(left - tracks[0][0]), `${role} ${width} px: left edge`).toBeLessThan(0.5)
        expect(Math.abs(right - tracks[0][1]), `${role} ${width} px: right edge`).toBeLessThan(0.5)
      }
      // The zero of the axis sits under every row's dashed zero line.
      const zeros = await figure.evaluate((el) => {
        const axis = el.querySelector('[data-ic-axis] > span:nth-child(2)')!.getBoundingClientRect()
        const plot = el.querySelector('[data-ic-horizon] > [role="img"]')!.getBoundingClientRect()
        return [axis.left + axis.width / 2, plot.left + plot.width / 2]
      })
      expect(Math.abs(zeros[0] - zeros[1]), `${role} ${width} px: zero`).toBeLessThan(1)
      const box = (await figure.boundingBox())!
      expect(box.x + box.width, `${role} ${width} px`).toBeLessThanOrEqual(width)
    }
  }
})

test('captures for the contact sheet (PLAYWRIGHT_CAPTURE=1)', async ({ browser }) => {
  test.skip(!capture, 'captures are opt-in')
  test.setTimeout(300_000)
  mkdirSync(out, { recursive: true })
  const words: Record<string, number> = {}
  // One reading for every reader (FV-38): the shots differ by role, scheme and width only.
  const shots: readonly (readonly ['investor' | 'admin', 'light' | 'dark', number])[] = [
    ['investor', 'dark', 390],
    ['investor', 'light', 320],
    ['investor', 'dark', 320],
    ['investor', 'light', 360],
    ['admin', 'light', 390],
    ['investor', 'light', 1440],
    ['admin', 'light', 1440],
  ]
  for (const [role, scheme, width] of shots) {
    const context = await browser.newContext({ viewport: { width, height: width > 800 ? 900 : 844 }, deviceScaleFactor: 2, colorScheme: scheme, reducedMotion: 'reduce' })
    const p = await context.newPage()
    await p.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
    await open(p, SIGNAL, `role=${role}`)
    await hydrated(p)
    await p.addStyleTag({ content: HIDE_FIXED })
    const label = role
    for (const block of ['claim', 'outcome', 'why', 'trade', 'data']) {
      const name = `signal-${block}-${label}-${scheme}-${width}`
      await p.locator(`[data-run-block="${block}"]`).screenshot({ path: join(out, `${name}.png`), animations: 'disabled' })
      words[name] = await p.locator(`[data-run-block="${block}"]`).evaluate((el) => (el as HTMLElement).innerText.split(/\s+/).filter(Boolean).length)
    }
    // The rank IC rows and their axis on their own: the plot column lines up at 320–390 px.
    await p.locator('[data-run-block="why"] [data-ic-horizons]').screenshot({ path: join(out, `signal-ic-${label}-${scheme}-${width}.png`), animations: 'disabled' })
    await p.screenshot({ path: join(out, `signal-page-${label}-${scheme}-${width}.png`), fullPage: true, animations: 'disabled' })
    await context.close()
  }
  // The #178 follow-ups on a strategy run, which opens the run report (FO-4): on its evidence pages
  // under Checks (FV-40), the audit axis ends and the timing track, with a missing moment beside it
  // (FV-38: what the platform serves stays on the report); on Checks, "Could it be luck?" with its
  // Placebo row and the guard list.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' })
  const p = await context.newPage()
  await open(p, `${STRATEGY}?tab=checks&evidence=leak`, 'role=investor;plan=internal;detail=audit', '[data-evidence-page="leak"]')
  await p.addStyleTag({ content: HIDE_FIXED })
  await p.locator('[data-leakage-audit]').screenshot({ path: join(out, 'nits-audit-axis-light-1440.png'), animations: 'disabled' })
  await open(p, `${STRATEGY}?tab=checks&evidence=timing`, 'role=investor;plan=internal;detail=audit', '[data-evidence-page="timing"]')
  await p.addStyleTag({ content: HIDE_FIXED })
  await p.locator('[data-timing-lines]').screenshot({ path: join(out, 'nits-timing-track-light-1440.png'), animations: 'disabled' })
  await open(p, `${STRATEGY}?tab=checks`, 'role=investor;plan=internal;detail=audit', '[data-run-report="checks"]')
  await p.addStyleTag({ content: HIDE_FIXED })
  const luck = p.locator('[data-board-element="checks.luck"]')
  await expect(luck.locator('[data-check-line]', { hasText: 'Placebo' })).toHaveCount(1)
  await luck.screenshot({ path: join(out, 'nits-luck-placebo-light-1440.png'), animations: 'disabled' })
  const guards = p.locator('#guards')
  await expect(guards.locator('[data-check-row="traded_after_signal"]')).toHaveCount(1)
  await guards.screenshot({ path: join(out, 'nits-guards-audit-light-1440.png'), animations: 'disabled' })
  // A bundle with no recorded lag: used and traded stay off the axis, each with its mark and reason,
  // and each guard row still says its state in words.
  await open(p, `${STRATEGY}?tab=checks&evidence=timing`, 'role=investor;plan=internal;detail=no-lag', '[data-evidence-page="timing"]')
  await p.addStyleTag({ content: HIDE_FIXED })
  const track = p.locator('[data-timing-lines]')
  await expect(track.locator('[data-missing-stop="used"] [data-missing-value]').first()).toBeVisible()
  await expect(track.locator('[data-stop="used"], [data-stop="traded"]')).toHaveCount(0)
  await track.screenshot({ path: join(out, 'nits-timing-no-lag-light-1440.png'), animations: 'disabled' })
  await open(p, `${STRATEGY}?tab=checks`, 'role=investor;plan=internal;detail=no-lag', '[data-run-report="checks"]')
  await p.addStyleTag({ content: HIDE_FIXED })
  await expect(guards.locator('[data-check-row]')).toHaveCount(6)
  for (const row of await guards.locator('[data-check-row]').all()) {
    await expect(row).toHaveAttribute('data-check-state', /^(holds|does_not_hold|not_evaluated|not_applicable)$/)
    await expect(row.locator('[data-guard-state-word]')).toHaveText(/^(Holds|Does not hold|Not run|Does not apply)$/)
  }
  await guards.screenshot({ path: join(out, 'nits-guards-no-lag-light-1440.png'), animations: 'disabled' })
  await context.close()
  writeFileSync(join(out, 'words.json'), JSON.stringify(words, null, 2))
})
