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
        row: n.closest('[data-thesis-row]')?.getAttribute('data-thesis-row') ?? null,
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

/* ---------- the composer (round-3 boards Composer1..7), one page per step ---------- */

const COMPOSER_STEPS = ['job', 'stocks', 'target', 'features', 'model', 'rules', 'review'] as const

async function expectComposerBoard(page: Page, step: (typeof COMPOSER_STEPS)[number], viewport: BoardViewport) {
  const board = `composer-${step}` as BoardPage
  const audit = auditBoardElements(board, await foundElements(page), {}, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
  test(`New thesis at ${BOARD_VIEWPORTS[viewport]} px draws each step's board elements, each at its board size`, async ({ page }) => {
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    for (const step of COMPOSER_STEPS) {
      await page.goto(`/lab/new?step=${step}`)
      await expect(page.locator(`[data-composer-step="${step}"]`)).toBeVisible()
      // A phone folds a step's board blocks behind "Show N more" (FV-35 length): open them, then every element must be there.
      const more = page.locator('[data-board-more][aria-expanded="false"]')
      if (viewport === 'phone') while (await more.count()) await more.first().click()
      else expect(await more.evaluateAll((nodes) => nodes.filter((n) => (n as HTMLElement).checkVisibility()).length)).toBe(0)
      const audit = await expectComposerBoard(page, step, viewport)
      // No price date is served: the stamp stays in place as Being built.
      expect(audit.states[`composer-${step}.prices-to`]).toBe('being-built')
      if (step === 'job') expect(audit.states['composer-job.job-decides']).toBe('content')
      if (step === 'target') expect(audit.states['composer-target.past-hit-rate']).toBe('being-built')
      // v1 serves no catalogue: the bars stand in place as Being built.
      if (step === 'features') expect(audit.states['composer-features.catalogue']).toBe('being-built')
      if (step === 'model') expect(audit.states['composer-model.how-tested']).toBe('content')
      // Served names and tags; what each model does, its flexibility and its price are Being built in each card.
      if (step === 'model') expect(audit.states['composer-model.model-cards']).toBe('content')
      if (step === 'rules') expect(audit.states['composer-rules.positions']).toBe('content')
      if (step === 'review') expect(audit.states['composer-review.run-context']).toBe('content')
      // Fixtures draw the explainer's made-up series (FV-37); production draws Being built.
      if (step === 'rules') expect(audit.states['composer-rules.rules-chart']).toBe('content')
    }
  })
}

test('New thesis Features at 1440 px draws the full catalogue when it is served (BE-40)', async ({ page }) => {
  const origin = new URL(test.info().project.use.baseURL ?? 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('composer=catalogue'), url: origin }])
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/lab/new?step=features')
  await expect(page.locator('[data-composer-step="features"]')).toBeVisible()
  const audit = await expectComposerBoard(page, 'features', 'desktop')
  expect(audit.states['composer-features.catalogue']).toBe('content')
  const catalogue = page.locator('[data-board-element="composer-features.catalogue"]')
  await expect(catalogue).toHaveAttribute('data-catalogue', 'served')
  for (const source of ['technical', 'macro', 'cross_sectional']) await expect(catalogue.locator(`[data-catalogue-source="${source}"]`)).toBeVisible()
  await expect(catalogue.locator('[data-catalogue-source="technical"]')).toContainText('Technical')
})
