import { expect, test, type Page } from '@playwright/test'
import { BOARD_VIEWPORTS, auditBoardElements, requiredAt, type BoardPage, type BoardViewport, type FoundElement } from '../lib/model-lab/board-elements'

/*
 * The board-element guard on the production build (FV-36): every element of a page's round-3
 * board is drawn, as its content or as "Being built" at its final size, never dropped. The
 * registry (with each element's board size at 1440, 820 and 390 px) and the audit are lib/model-lab/board-elements.ts (unit-tested in
 * tests/model-lab-board-elements.test.ts). An area unit that rebuilds a page adds its
 * elements there and a case here.
 */

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

/** Every node the page marks as a board element, as the browser draws it, with its box and its row. */
async function foundElements(page: Page): Promise<FoundElement[]> {
  // An element inside a closed disclosure ("Show 3 more") is drawn when opened; its row is not counted either.
  // A node CSS hides at this width is not drawn here: if it was the only one, the element reads as missing.
  return page.locator('[data-board-element]').evaluateAll((nodes) =>
    nodes.filter((n) => !n.closest('details:not([open]) > :not(summary)') && n.checkVisibility()).map((n) => {
      const box = n.getBoundingClientRect()
      return {
        id: n.getAttribute('data-board-element') ?? '',
        beingBuilt: n.hasAttribute('data-being-built'),
        text: (n.textContent ?? '').trim(),
        drawing: !!n.querySelector('svg, canvas'),
        width: box.width,
        height: box.height,
        row: n.closest('[data-thesis-row]')?.getAttribute('data-thesis-row') ?? n.closest('[data-feature-row]')?.getAttribute('data-feature-row') ?? null,
      }
    }),
  )
}

/** The thesis rows drawn at this width, outside closed disclosures. */
async function thesisRows(page: Page): Promise<string[]> {
  return page.locator('[data-thesis-row]').evaluateAll((rows) =>
    rows.filter((r) => !r.closest('details:not([open]) > :not(summary)') && r.checkVisibility()).map((r) => r.getAttribute('data-thesis-row') ?? ''),
  )
}

async function expectBoard(page: Page, board: BoardPage, viewport: BoardViewport) {
  const rows = await thesisRows(page)
  expect(rows.length).toBeGreaterThan(0)
  const audit = auditBoardElements(board, await foundElements(page), { thesis: rows }, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
  test(`Lab home at ${BOARD_VIEWPORTS[viewport]} px draws its board's elements, each at its board size`, async ({ page }) => {
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    await page.goto('/lab')
    await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    const audit = await expectBoard(page, 'home', viewport)
    // What production cannot serve yet stays in place as Being built.
    expect(audit.states['home.run-strip']).toBe('being-built')
    // The key needs no data: real words and marks, as on the board.
    expect(audit.states['home.legend']).toBe('content')
    await expect(page.locator('[data-board-element="home.legend"]')).toHaveText(viewport === 'phone' ? /^Latest\s*Earlier\s*Kept$/ : /^Latest run\s*Earlier\s*Kept\s*Chance range$/, { useInnerText: true })
    if (viewport !== 'phone') {
      expect(audit.states['home.worth-comparing']).toBe('being-built')
      expect(audit.states['home.start-by-job']).toBe('content')
    }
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

/* ---------- Feature Lab unit (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets) ---------- */

/** These boards draw no per-row element: the audit takes no rows. */
/** The catalogue's feature rows drawn at this width (a phone folds some away). */
async function featureRows(page: Page): Promise<string[]> {
  return page.locator('[data-feature-row]').evaluateAll((rows) => rows.filter((r) => r.checkVisibility()).map((r) => r.getAttribute('data-feature-row') ?? ''))
}

async function expectFeatureBoard(page: Page, board: BoardPage, viewport: BoardViewport) {
  const audit = auditBoardElements(board, await foundElements(page), { feature: await featureRows(page) }, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

async function featurePreview(page: Page, state: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url }])
}

// Production today: catalogue off, "Used by" locked below the internal plan, no statistics. The full design: the internal plan with both BE-40 flags on, statistics made up (fixtures only).
// And the state right after the catalogue flag flips: Timing served, statistics not (the block spans four columns).
const FEATURE_STATES = { production: 'featureStats=none', served: 'plan=internal;catalogue=on', flipped: 'catalogue=on;featureStats=none' } as const

for (const [name, state] of Object.entries(FEATURE_STATES)) {
  for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
    test(`Feature Lab (${name}) at ${BOARD_VIEWPORTS[viewport]} px draws each board's elements at their board size`, async ({ page }) => {
      await featurePreview(page, state)
      await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })

      await page.goto('/lab/features')
      await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
      const catalogue = await expectFeatureBoard(page, 'catalogue', viewport)
      if (viewport !== 'phone') expect(catalogue.states['catalogue.lens']).toBe(name === 'served' ? 'content' : 'being-built')
      expect(catalogue.states['catalogue.sources']).toBe(name === 'production' ? 'being-built' : 'content')
      // Unserved, the statistics are one block at the board's size; served, they are the five columns.
      if (viewport !== 'phone') {
        expect(catalogue.states['catalogue.statistics']).toBe(name === 'served' ? 'served-as-parts' : 'being-built')
        if (name === 'flipped') await expect(page.locator('[data-catalogue-table] [data-board-element="catalogue.stat-cell"]').first()).toBeVisible()
        if (name === 'served') await expect(page.getByRole('columnheader', { name: 'Link to target (IC)' })).toBeVisible()
      }

      await page.goto('/lab/features/ret_20d')
      await expect(page.getByRole('heading', { name: 'ret_20d', level: 1 })).toBeVisible()
      const dossier = await expectFeatureBoard(page, 'dossier', viewport)
      expect(dossier.states['dossier.used-by']).toBe('content')

      await page.goto('/lab/features/sets')
      await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
      await expectFeatureBoard(page, 'featuresets', viewport)
    })
  }
}
