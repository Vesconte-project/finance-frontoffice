import { expect, test, type Page } from '@playwright/test'
import { BOARD_VIEWPORTS, auditBoardElements, requiredAt, type BoardPage, type BoardViewport, type FoundElement } from '../lib/model-lab/board-elements'

/*
 * The board-element guard (FV-36) on the Models unit's pages: Models, PanelBuild, PanelToday and
 * RatingsVsModels. Every registered element is drawn at its board size, as content or as
 * "Being built", at 1440, 820 and 390 px, with who can join served (fixtures) and off
 * (production today). Same audit as e2e/model-lab-board-elements.spec.ts; these pages have no
 * per-row elements.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function foundElements(page: Page): Promise<FoundElement[]> {
  return page.locator('[data-board-element]').evaluateAll((nodes) =>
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

async function expectBoard(page: Page, board: BoardPage, viewport: BoardViewport) {
  const audit = auditBoardElements(board, await foundElements(page), {}, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

const PAGES: readonly (readonly [BoardPage, string, string])[] = [
  ['models', '/lab/models', 'Models'],
  ['panel-build', '/lab/models/panel', 'New panel'],
  ['panel-today', '/lab/models/panel?view=today', 'New panel'],
  ['ratings', '/lab/models/ratings', 'Ratings vs models'],
]

for (const join of ['on', 'off'] as const) {
  for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
    for (const [board, url, title] of PAGES) {
      test(`${board} at ${BOARD_VIEWPORTS[viewport]} px, who can join ${join}, draws its board's elements at their sizes`, async ({ page }) => {
        await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`join=${join}`), url: BASE }])
        await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
        await page.goto(url)
        await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
        const audit = await expectBoard(page, board, viewport)
        if (board === 'models') {
          expect(audit.states['models.live-slots']).toBe('being-built')
          expect(audit.states['models.today']).toBe('being-built')
          expect(audit.states['models.result']).toBe('mixed')
        }
        if (board === 'panel-build') expect(audit.states['panel-build.who-can-join']).toBe(join === 'on' ? 'content' : 'being-built')
        if (board === 'panel-today') {
          expect(audit.states['panel-today.today-preview']).toBe(join === 'on' ? 'content' : 'being-built')
          expect(audit.states['panel-today.past-days']).toBe('being-built')
        }
        // One screen plus at most one fold (FV-35).
        const height = await page.evaluate(() => document.querySelector('[data-page-frame]')?.getBoundingClientRect().bottom ?? 0)
        if (viewport === 'desktop') expect(height).toBeLessThanOrEqual(1800)
      })
    }
  }
}
