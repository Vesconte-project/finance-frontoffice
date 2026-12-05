import { expect, test, type Page } from '@playwright/test'
import { BOARD_VIEWPORTS, auditBoardElements, requiredAt, type BoardPage, type BoardViewport, type FoundElement } from '../lib/model-lab/board-elements'

/*
 * The board-element guard on the production build (FV-36): every element of a page's round-3
 * board is drawn, as its content or as "Being built" at its final size, never dropped. The
 * registry (with each element's board size at 1440, 820 and 390 px) and the audit are lib/model-lab/board-elements.ts (unit-tested in
 * tests/model-lab-board-elements.test.ts). An area unit that rebuilds a page adds its
 * elements there and a case here.
 */

const ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin

/** This spec's own fixture world (`world=…` in the preview cookie), so other specs' writes never change its counts. */
async function preview(page: Page, state = '') {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`${state ? `${state};` : ''}world=board-elements`), url: ORIGIN }])
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await preview(page)
})

/** Every node the page marks as a board element, as the browser draws it, with its box and its row. */
async function foundElements(page: Page): Promise<FoundElement[]> {
  // The browser decides what is drawn: a node inside a closed disclosure ("Show 3 more", a phone's
  // folded job) or one CSS hides at this width is not visible, so it is not counted; if it was the
  // only one, the element reads as missing. From 640 px the job groups show their rows even when the
  // phone fold is closed, and the browser says so.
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
        row: n.closest('[data-thesis-row]')?.getAttribute('data-thesis-row') ?? null,
        runRow: n.closest('[data-run-row]')?.getAttribute('data-run-row') ?? null,
      }
    }),
  )
}

/** The thesis rows drawn at this width, outside closed disclosures. */
async function thesisRows(page: Page): Promise<string[]> {
  return page.locator('[data-thesis-row]').evaluateAll((rows) => rows.filter((r) => r.checkVisibility()).map((r) => r.getAttribute('data-thesis-row') ?? ''))
}

/** The run rows drawn at this width. */
async function runRows(page: Page): Promise<string[]> {
  return page.locator('[data-run-row]').evaluateAll((rows) => rows.filter((r) => r.checkVisibility()).map((r) => r.getAttribute('data-run-row') ?? ''))
}

async function expectBoard(page: Page, board: BoardPage, viewport: BoardViewport) {
  const rows = board === 'home' ? { thesis: await thesisRows(page) } : { run: await runRows(page) }
  expect(Object.values(rows)[0].length).toBeGreaterThan(0)
  const audit = auditBoardElements(board, await foundElements(page), rows, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
  test(`Lab home at ${BOARD_VIEWPORTS[viewport]} px draws its board's elements, each at its board size`, async ({ page }) => {
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    await page.goto('/lab')
    await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    // The theses are drawn: never audit a page that has not settled.
    await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
    const audit = await expectBoard(page, 'home', viewport)
    // The strips draw the served points (BE-38); a thesis with no recorded job says why in its place.
    expect(audit.states['home.run-strip']).toBe('content')
    await expect(page.locator('[data-board-element="home.run-strip"][data-strip-marks]:visible').first()).toBeVisible()
    // What production cannot serve yet stays in place as Being built.
    expect(audit.states['home.price-stamp']).toBe('being-built')
    // The key needs no data: real words and marks, as on the board; the range it keys is Being built.
    expect(audit.states['home.legend']).toBe('content')
    await expect(page.locator('[data-board-element="home.legend"]')).toHaveText(viewport === 'phone' ? /^Latest\s*Earlier\s*Kept$/ : /^Latest run\s*Earlier\s*Kept\s*Chance range\s*Being built$/, { useInnerText: true })
    if (viewport !== 'phone') {
      expect(audit.states['home.worth-comparing']).toBe('content')
      expect(audit.states['home.start-by-job']).toBe('content')
    }
  })

  test(`Runs at ${BOARD_VIEWPORTS[viewport]} px draws its board's elements, each at its board size`, async ({ page }) => {
    await preview(page, 'scale=heavy')
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    await page.goto('/lab/runs')
    await expect(page.getByRole('heading', { name: 'Runs', level: 1 })).toBeVisible()
    // The h1 is drawn outside the body's Suspense boundary: wait for the rows, and for the
    // loading state to be gone, never a timer.
    await expect(page.locator('[data-run-row]').first()).toBeVisible()
    await expect(page.locator('[data-runs-loading]')).toHaveCount(0)
    // The pick tray is drawn once runs are picked, as on the board: pick two.
    const boxes = page.locator('[data-run-row]').getByRole('checkbox')
    await boxes.nth(0).check()
    await boxes.nth(1).check()
    await expect(page.locator('[data-compare-link]')).toBeVisible()
    const audit = await expectBoard(page, 'runs', viewport)
    expect(audit.states['runs.price-stamp']).toBe('being-built')
    if (viewport !== 'phone') {
      expect(audit.states['runs.strip']).toBe('content')
      expect(audit.states['runs.model']).toBe('content')
    }
    expect(audit.states['runs.group-head']).toBe('content')
    expect(audit.states['runs.pick-tray']).toBe('content')
  })
}

test('Lab home at 1440 px keeps every thesis statement whole beside its run strip', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/lab')
  const statements = page.locator('[data-thesis-statement]')
  expect(await statements.count()).toBeGreaterThan(0)
  const cut = await statements.evaluateAll((nodes) =>
    nodes.filter((n) => n.checkVisibility()).map((n) => ({ text: n.textContent ?? '', clamped: n.scrollHeight > n.clientHeight + 1, width: n.getBoundingClientRect().width })),
  )
  for (const s of cut) {
    expect(s.clamped, s.text).toBe(false)
    expect(s.width, s.text).toBeGreaterThanOrEqual(300)
  }
})
