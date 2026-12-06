import { expect, test, type Page } from '@playwright/test'
import { BOARD_VIEWPORTS, auditBoardElements, requiredAt, type BoardPage, type FoundElement } from '../lib/model-lab/board-elements'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * The board-element guard (FV-36) on the round-3 result pages: RunReport, RunReport-Checks,
 * RunSet and Compare, on the production build. Every registered element is drawn, as content
 * or as "Being built" at its board size, never dropped. No phone board exists for these pages,
 * so they are audited at 1440 and 820 px; at 390 px nothing may overflow the page.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const SET_ID = fixtureId('results:set-1')
const SET = `/lab/runs/${SET_ID}`

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, path: string, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
}

async function foundElements(page: Page): Promise<FoundElement[]> {
  return page.locator('[data-board-element]').evaluateAll((nodes) =>
    // A fold stands open by CSS from its width up (Fold): what it hides is content-visibility hidden, which checkVisibility reads.
    nodes.filter((n) => n.checkVisibility()).map((n) => {
      const box = n.getBoundingClientRect()
      return {
        id: n.getAttribute('data-board-element') ?? '',
        beingBuilt: n.hasAttribute('data-being-built'),
        text: (n.textContent ?? '').trim(),
        drawing: !!n.querySelector('svg, canvas'),
        width: box.width,
        height: box.height,
        row: null,
      }
    }),
  )
}

const CASES: readonly Readonly<{ board: BoardPage; label?: string; path: string; state: string; ready: (page: Page) => Promise<void> }>[] = [
  { board: 'run', path: SET, state: 'role=investor;plan=pro;detail=v2;set=kept', ready: (page) => expect(page.locator('[data-run-report="overview"]')).toBeVisible() },
  { board: 'checks', path: `${SET}?tab=checks`, state: 'role=investor;plan=pro;detail=v2;set=kept', ready: (page) => expect(page.locator('[data-report-checks]')).toBeVisible() },
  // FV-38, FV-40: the leakage audit on its evidence page under Checks: asked for and drawn (audit),
  // and locked on Free (the audit is Pro's, null with the plan reason), at its size either way.
  { board: 'data', label: 'leakage audit, audited', path: `${SET}?tab=checks&evidence=leak`, state: 'role=investor;plan=pro;detail=audit;set=kept', ready: (page) => expect(page.locator('[data-evidence-page="leak"] [data-leakage-audit]')).toBeVisible() },
  { board: 'data', label: 'leakage audit, locked on Free', path: `${SET}?tab=checks&evidence=leak`, state: 'role=investor;plan=free;detail=v2;set=kept', ready: (page) => expect(page.locator('[data-evidence-page="leak"] [data-block-state="locked"]')).toBeVisible() },
  { board: 'variants', path: `${SET}?tab=variants`, state: 'role=investor;plan=internal;detail=v2;set=kept', ready: (page) => expect(page.locator('[data-report-variants]')).toBeVisible() },
  // The variants board on the plans that see the luck block locked (FV-35 round 2).
  { board: 'variants', label: 'variants on Pro', path: `${SET}?tab=variants`, state: 'role=investor;plan=pro;detail=v2;set=kept', ready: (page) => expect(page.locator('[data-report-variants]')).toBeVisible() },
  { board: 'variants', label: 'variants on Free', path: `${SET}?tab=variants`, state: 'role=investor;plan=free;detail=v2;set=kept', ready: (page) => expect(page.locator('[data-report-variants]')).toBeVisible() },
  { board: 'compare', path: `/lab/compare?runs=${SET_ID}:v001,${SET_ID}:v002`, state: 'role=investor;plan=pro;detail=v2', ready: (page) => expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible() },
]

for (const c of CASES) {
  for (const viewport of ['desktop', 'tablet'] as const) {
    test(`${c.label ?? c.board} at ${BOARD_VIEWPORTS[viewport]} px draws its board's elements at their board size`, async ({ page }) => {
      await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
      await open(page, c.path, c.state)
      await c.ready(page)
      const audit = auditBoardElements(c.board, await foundElements(page), {}, viewport)
      expect(audit.checked).toBe(requiredAt(c.board, viewport).length)
      expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
    })
  }

  test(`${c.label ?? c.board} at 390 px stays inside the page`, async ({ page }) => {
    await page.setViewportSize({ width: BOARD_VIEWPORTS.phone, height: 900 })
    await open(page, c.path, c.state)
    await c.ready(page)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('Every variant places each served worst fall against its points; a variant without one is listed, not placed', async ({ page }) => {
  await open(page, `${SET}?tab=variants`, 'role=investor;plan=internal;detail=v2;set=kept')
  await expect(page.locator('[data-report-variants]')).toBeVisible()
  // ENG-374: each variant's worst fall is served, so the scatter is drawn from it, never derived.
  await page.setViewportSize({ width: BOARD_VIEWPORTS.desktop, height: 900 })
  const audit = auditBoardElements('variants', await foundElements(page), {}, 'desktop')
  expect(audit.states['variants.scatter']).toBe('content')
  expect(audit.states['variants.by-setting']).toBe('content')
  const scatter = page.locator('[data-every-variant]')
  expect(await scatter.locator('[data-scatter-dot]').count()).toBeGreaterThan(1)
  // The kept variant's card reads its own served figure.
  await expect(page.locator('[data-kept-card] [data-kept-fall]')).toHaveText(/^−\d+\.\d%$/)
})

// R2-B1: at the board's widths no block hangs on a disclosure: none sits in a <details>, and every
// fold's content is plain, visible content (no ::details-content rule is needed to show it).
for (const c of CASES) {
  test(`${c.label ?? c.board} at 1440 px draws every block as plain content, never inside a fold`, async ({ page }) => {
    await page.setViewportSize({ width: BOARD_VIEWPORTS.desktop, height: 900 })
    await open(page, c.path, c.state)
    await c.ready(page)
    expect(await page.locator('main details [data-board-element], main details [data-result-block]').count()).toBe(0)
    // A layout fold (md / xl) is plain content here; a record fold ("never", the hold-out's openings) is a line by design.
    for (const content of await page.locator('[data-fold="md"] > [data-fold-content], [data-fold="xl"] > [data-fold-content]').all()) {
      expect(await content.evaluate((el) => getComputedStyle(el).display)).not.toBe('none')
    }
    for (const summary of await page.locator('[data-fold="md"] > [data-fold-summary], [data-fold="xl"] > [data-fold-summary]').all()) await expect(summary).toBeHidden()
  })
}
