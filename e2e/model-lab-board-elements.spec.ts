import { expect, test, type Page } from './fixtures/test'
import { BOARD_VIEWPORTS, auditBoardElements, requiredAt, type BoardPage, type BoardViewport, type FoundElement } from '../lib/model-lab/board-elements'
import { streamed } from './fixtures/streaming'
import { inOwnWorld } from './fixtures/own-world'

/*
 * The board-element guard on the production build (FV-36): every element of a page's round-3
 * board is drawn, as its content or as "Being built" at its final size, never dropped. The
 * registry (with each element's board size at 1440, 820 and 390 px) and the audit are lib/model-lab/board-elements.ts (unit-tested in
 * tests/model-lab-board-elements.test.ts). An area unit that rebuilds a page adds its
 * elements there and a case here.
 */

/** With prepared tests open, Review holds its costs, and its price with the report, behind a line each. */
const REVIEW_LINES = { closed: [], open: [/^Costs/, /^Price and report/] } as const

const ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin

/** The fixture state cookie, in this test's own fixture world: what another test writes never changes its counts. */
async function preview(page: Page, state = '') {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(state)), url: ORIGIN }])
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
        row: n.closest('[data-thesis-row]')?.getAttribute('data-thesis-row') ?? n.closest('[data-feature-row]')?.getAttribute('data-feature-row') ?? null,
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
    // The capabilities serve the research data's last day: the stamp reads it (Being built without it, below).
    expect(audit.states['home.price-stamp']).toBe('content')
    await expect(page.locator('[data-board-element="home.price-stamp"]:visible')).toHaveText(/^Prices to\s*[A-Z][a-z]{2} \d{1,2}, \d{4}$/, { useInnerText: true })
    // No key to the marks (FV, 2026-12-08). The default account's beat thesis ends on a set, so no
    // strip draws a range and there is no "Chance range" key either.
    await expect(page.locator('[data-range-key]')).toHaveCount(0)
    await expect(page.getByText('Earlier', { exact: true })).toHaveCount(0)
    if (viewport !== 'phone') {
      expect(audit.states['home.start-by-job']).toBe('content')
    }
  })

  test(`Lab home at ${BOARD_VIEWPORTS[viewport]} px keeps the price stamp in place as Being built when no research data is served`, async ({ page }) => {
    await preview(page, 'universes=pre-dataset')
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    await page.goto('/lab')
    await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
    const audit = await expectBoard(page, 'home', viewport)
    expect(audit.states['home.price-stamp']).toBe('being-built')
  })

  test(`Lab home at ${BOARD_VIEWPORTS[viewport]} px draws the price stamp with its reason when the research data is not published`, async ({ page }) => {
    await preview(page, 'universes=dataset-not-published')
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    await page.goto('/lab')
    await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
    const audit = await expectBoard(page, 'home', viewport)
    expect(audit.states['home.price-stamp']).toBe('content')
  })

  test(`Runs at ${BOARD_VIEWPORTS[viewport]} px draws its board's elements, each at its board size`, async ({ page }) => {
    await preview(page, 'scale=heavy')
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    await page.goto('/lab/runs?kind=money')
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
    expect(audit.states['runs.price-stamp']).toBe('content')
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

/* ---------- the composer (round-3 boards Composer1..7), one page per step ---------- */

const COMPOSER_STEPS = ['job', 'stocks', 'target', 'features', 'model', 'rules', 'review'] as const

async function expectComposerBoard(page: Page, step: (typeof COMPOSER_STEPS)[number], viewport: BoardViewport) {
  const board = `composer-${step}` as BoardPage
  const audit = auditBoardElements(board, await foundElements(page), {}, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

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

for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) for (const qa of ['closed', 'open'] as const) {
  test(`New thesis at ${BOARD_VIEWPORTS[viewport]} px draws ${qa === 'closed' ? "each step's" : 'the Review of open prepared tests with its'} board elements, each at its board size`, async ({ page }) => {
    await preview(page, `qa=${qa}`)
    await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
    for (const step of qa === 'closed' ? COMPOSER_STEPS : ['review'] as const) {
      await page.goto(`/lab/new/money?step=${step}`)
      await streamed(page)
      await expect(page.locator(`[data-composer-step="${step}"]`)).toBeVisible()
      // A phone folds a step's board blocks behind "Show N more" (FV-35 length): open them, then every element must be there.
      const more = page.locator('[data-board-more][aria-expanded="false"]')
      if (viewport === 'phone') while (await more.count()) await more.first().click()
      else expect(await more.evaluateAll((nodes) => nodes.filter((n) => (n as HTMLElement).checkVisibility()).length)).toBe(0)
      // Only these blocks may be a press away, each behind a line in view that names it: opened, every element must be there at its board size.
      const lines = page.locator('[data-review-fold]')
      await expect(lines).toHaveText(step === 'review' ? [...REVIEW_LINES[qa]] : [])
      for (const line of await lines.all()) await line.click()
      // ENG-365: the Rules chart reads the reader's last run when the step opens; audit it once drawn.
      if (step === 'rules') await expect(page.locator('[data-rules-chart="series"]')).toBeVisible()
      const audit = await expectComposerBoard(page, step, viewport)
      // The capabilities serve the research data's last day: the stamp draws it on every step (ENG-827).
      expect(audit.states[`composer-${step}.prices-to`]).toBe('content')
      if (step === 'job') expect(audit.states['composer-job.job-decides']).toBe('content')
      if (step === 'target') expect(audit.states['composer-target.past-hit-rate']).toBe('being-built')
      // The default draft's job serves its classes (finance-backend #277): the row is content at its board size.
      if (step === 'target') expect(audit.states['composer-target.classes']).toBe('content')
      // v1 serves no catalogue: the bars stand in place as Being built.
      if (step === 'features') expect(audit.states['composer-features.catalogue']).toBe('being-built')
      if (step === 'model') expect(audit.states['composer-model.how-tested']).toBe('content')
      // Served names and tags; what each model does, its flexibility and its price are Being built in each card.
      if (step === 'model') expect(audit.states['composer-model.model-cards']).toBe('content')
      if (step === 'rules') expect(audit.states['composer-rules.positions']).toBe('content')
      if (step === 'review') expect(audit.states['composer-review.run-context']).toBe('content')
      // Fixtures serve a made-up last run (FV-37); production draws the reader's own (ENG-365).
      if (step === 'rules') expect(audit.states['composer-rules.rules-chart']).toBe('content')
    }
  })
}

test('New thesis Features at 1440 px draws the full catalogue when it is served (BE-40)', async ({ page }) => {
  const origin = new URL(test.info().project.use.baseURL ?? 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('catalogue=on'), url: origin }])
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/lab/new/money?step=features')
  await streamed(page)
  await expect(page.locator('[data-composer-step="features"]')).toBeVisible()
  const audit = await expectComposerBoard(page, 'features', 'desktop')
  expect(audit.states['composer-features.catalogue']).toBe('content')
  const catalogue = page.locator('[data-board-element="composer-features.catalogue"]')
  await expect(catalogue).toHaveAttribute('data-catalogue', 'served')
  for (const source of ['technical', 'macro', 'cross_sectional']) await expect(catalogue.locator(`[data-catalogue-source="${source}"]`)).toBeVisible()
  await expect(catalogue.locator('[data-catalogue-source="technical"]')).toContainText('Technical')
})

async function featurePreview(page: Page, state: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url }])
}

// Production today: the evidence route is closed, so neither the map nor the evidence is served. Stage A: the
// label-free map alone. The full design: the internal plan with the catalogue, the map and the raw-return evidence.
const FEATURE_STATES = { production: 'plan=internal;featureStats=none', map: 'plan=internal;catalogue=on;featureStats=map', served: 'plan=internal;catalogue=on' } as const

for (const [name, state] of Object.entries(FEATURE_STATES)) {
  for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
    test(`Feature Lab (${name}) at ${BOARD_VIEWPORTS[viewport]} px draws each board's elements at their board size`, async ({ page }) => {
      await featurePreview(page, state)
      await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })

      await page.goto(name === 'served' ? '/lab/features?basis=total' : '/lab/features')
      await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
      const catalogue = await expectFeatureBoard(page, 'catalogue', viewport)
      expect(catalogue.states['catalogue.trust']).toBe(name === 'production' ? 'being-built' : 'content')
      expect(catalogue.states['catalogue.groups']).toBe(name === 'production' ? 'being-built' : 'served-as-parts')
      if (viewport !== 'phone' && name === 'served') await expect(page.getByRole('columnheader', { name: 'Corrected' })).toBeVisible()
      if (viewport !== 'phone' && name === 'map') await expect(page.locator('[data-catalogue-table] [data-being-built][data-size="block"]')).toBeVisible()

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
