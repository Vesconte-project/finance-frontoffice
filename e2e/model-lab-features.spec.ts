import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/*
 * The Feature Lab (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets) on the fixture
 * server, over BE-40: the capabilities catalogue (`features.catalogue`, off in production) and
 * "Used by" (`/features/used-by`, 403 below the internal plan, `not_yet` with its flag off).
 * Statistics have no platform route: with `featureStats=none` (production) they are "Being
 * built" in place; the fixture's made-up statistics only draw the full design.
 */

async function preview(page: Page, state: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url }])
}

const PRODUCTION = 'featureStats=none'
const SERVED = 'plan=internal;catalogue=on'
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
// The page's length as the other Lab specs measure it (FV-35, model-lab-composer and -thesis specs): the bottom of the page frame's content, without the site footer.
const pageHeight = (page: Page) => page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('production: the served columns, 14 features, and every statistic Being built in place', async ({ page }) => {
  await preview(page, PRODUCTION)
  await page.goto('/lab/features')
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
  const path = page.getByRole('navigation', { name: 'Path' })
  await expect(path.getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  await expect(page.locator('[data-board-element="catalogue.count"]')).toHaveText('14 features · 14 in runs today')
  await expect(page.locator('[data-board-element="catalogue.lens"]')).toHaveAttribute('data-being-built', 'catalogue.lens')
  await expect(page.locator('[data-board-element="catalogue.sources"]')).toHaveAttribute('data-being-built', 'catalogue.sources')
  await expect(page.locator('[data-feature-row]')).toHaveCount(12)
  await expect(page.locator('[data-catalogue-range]')).toHaveText('1–12 of 14')
  const table = page.locator('[data-catalogue-table]')
  await expect(table.locator('[data-being-built]').first()).toBeVisible()
  // No number from the board: the served count only.
  await expect(page.locator('main')).not.toContainText('140 features')
  // Unserved filters stay visible and say why they are off.
  await expect(page.getByRole('combobox', { name: 'Verdict' })).toBeDisabled()
})

test('served: the 151 features of the catalogue, its sources, the lens and made-up statistics; the pager walks them', async ({ page }) => {
  await preview(page, SERVED)
  await page.goto('/lab/features')
  await expect(page.locator('[data-board-element="catalogue.count"]')).toContainText('151 features')
  await expect(page.locator('[data-board-element="catalogue.lens"]')).not.toHaveAttribute('data-being-built', /.*/)
  await expect(page.locator('[data-source-tile]').first()).toBeVisible()
  await expect(page.locator('[data-catalogue-range]')).toHaveText('1–12 of 151')
  await page.getByRole('link', { name: 'Next page' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.locator('[data-catalogue-range]')).toHaveText('13–24 of 151')
})

test('at 1440 the filter row is one line, as on the board, in both states', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const state of [PRODUCTION, SERVED]) {
    await preview(page, state)
    await page.goto('/lab/features')
    await streamed(page)
    const filters = page.locator('[data-board-element="catalogue.filters"]')
    await expect(filters).toBeVisible()
    const row = await filters.boundingBox()
    expect(row!.height, state).toBeLessThanOrEqual(44)
    // Every control stays: search, scope, four selects (each named with its value), and the board's three sorts.
    await expect(page.getByRole('searchbox', { name: 'Search features' })).toBeVisible()
    for (const name of ['Source', 'Family', 'Timing', 'Verdict']) await expect(page.getByRole('combobox', { name: `${name}: All` })).toBeVisible()
    const sort = page.getByRole('radiogroup', { name: 'Sort by' })
    await expect(sort, state).toBeVisible()
    for (const name of ['Link', 'Name', 'Used by']) await expect(sort.getByRole('radio', { name })).toBeVisible()
    // A value is never cut short while the row has room: each select's text fits its box.
    for (const name of ['Source', 'Family', 'Timing', 'Verdict']) {
      const fits = await page.getByRole('combobox', { name }).evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      expect(fits, `${state}: ${name}`).toBe(true)
    }
  }
  // Production sorts by name only: Link and Used by stay in place, disabled, each saying why.
  await preview(page, PRODUCTION)
  await page.goto('/lab/features')
  await streamed(page)
  const sort = page.getByRole('radiogroup', { name: 'Sort by' })
  await expect(sort.getByRole('radio', { name: 'Name' })).toHaveAttribute('aria-checked', 'true')
  await expect(sort.getByRole('radio', { name: 'Link' })).toHaveAttribute('aria-disabled', 'true')
  await expect(sort.getByRole('radio', { name: 'Link' })).toHaveAttribute('title', 'Link to target is being built.')
  await expect(sort.getByRole('radio', { name: 'Used by' })).toHaveAttribute('aria-disabled', 'true')
  await expect(sort.getByRole('radio', { name: 'Used by' })).toHaveAttribute('title', /.+/)
  // Pressed anyway (Playwright waits for an enabled control, so force it): the address does not move.
  await sort.getByRole('radio', { name: 'Link' }).click({ force: true })
  await sort.getByRole('radio', { name: 'Link' }).press('ArrowLeft')
  await expect(page).not.toHaveURL(/sort=/)
  // A disabled filter's reason is its description, not only a tip.
  await expect(page.getByRole('combobox', { name: 'Verdict' })).toHaveAccessibleDescription('Verdicts are being built.')
})

test('at 1440 the filter row shows every chosen value in full and fits its frame, the longest values included', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await preview(page, SERVED)
  // The longest word of each select; and the reviewer's set (Ranks for the source).
  const sets = [
    { source: 'return_metric', family: 'Outside the families', timing: 'macro_asof_t', verdict: 'not_admissible' },
    { source: 'cross_sectional', family: 'Outside the families', timing: 'macro_asof_t', verdict: 'not_admissible' },
  ]
  const words = { source: { return_metric: 'Return measures', cross_sectional: 'Ranks' }, timing: { macro_asof_t: 'Market close' }, verdict: { not_admissible: 'Not admissible' } } as const
  for (const chosen of sets) {
    await page.goto(`/lab/features?${new URLSearchParams(chosen)}`)
    await streamed(page)
    const frame = page.locator('[data-board-element="catalogue.filters"]')
    const row = frame.getByRole('search', { name: 'Filter features' })
    await expect(row).toBeVisible()
    const expected = { Source: words.source[chosen.source as keyof typeof words.source], Family: chosen.family, Timing: words.timing.macro_asof_t, Verdict: words.verdict.not_admissible }
    for (const [label, value] of Object.entries(expected)) {
      const select = page.getByRole('combobox', { name: `${label}: ${value}` })
      await expect(select).toBeVisible()
      // The visible text is the whole value: the box that sizes it is not cut short, and the select spans it.
      const seen = await select.evaluate((el) => {
        const copy = el.parentElement!.querySelector('[data-filter-value]') as HTMLElement
        const option = (el as HTMLSelectElement).selectedOptions[0]?.textContent ?? ''
        return { text: copy.textContent, option, cut: copy.scrollWidth > copy.clientWidth + 0.5 }
      })
      expect(seen, `${label}`).toEqual({ text: value, option: value, cut: false })
    }
    // No overflow: the row fits its frame (it may wrap, Sort to a second line), Sort ends inside it.
    expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    const right = (await frame.boundingBox())!
    const sort = (await page.getByRole('radiogroup', { name: 'Sort by' }).boundingBox())!
    expect(sort.x + sort.width).toBeLessThanOrEqual(right.x + right.width + 0.5)
    for (const box of await row.locator(':scope > *').evaluateAll((all) => all.map((n) => n.getBoundingClientRect().right))) expect(box).toBeLessThanOrEqual(right.x + right.width + 0.5)
  }
})

test('at 820 the table scrolls sideways in a named region the keyboard reaches and scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 900 })
  await preview(page, PRODUCTION)
  await page.goto('/lab/features')
  await streamed(page)
  const region = page.getByRole('region', { name: 'Catalogue table' })
  await expect(region).toHaveAttribute('tabindex', '0')
  const wide = await region.evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(wide).toBeGreaterThan(0)
  // Reached by Tab from the last control before it (the sort), then scrolled to its end with the arrow keys.
  await page.getByRole('radiogroup', { name: 'Sort by' }).getByRole('radio', { name: 'Name' }).focus()
  for (let i = 0; i < 4 && !(await region.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab')
  await expect(region).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  for (let i = 0; i < 30; i += 1) await page.keyboard.press('ArrowRight')
  await expect.poll(() => region.evaluate((el) => Math.ceil(el.scrollLeft + el.clientWidth) >= el.scrollWidth)).toBe(true)
  // Scrolled to its end, Status is in view.
  const status = (await page.getByRole('columnheader', { name: 'Status' }).boundingBox())!
  expect(status.x + status.width).toBeLessThanOrEqual(820)
})

for (const width of [1440, 820]) {
  test(`production at ${width}: the table's header cells do not overlap (the locked Models tag sits above the table)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await preview(page, PRODUCTION)
    await page.goto('/lab/features')
    await streamed(page)
    const heads = page.locator('[data-catalogue-table] thead th')
    await expect(heads.first()).toBeVisible()
    const boxes = (await heads.evaluateAll((all) => all.map((th) => {
      const r = th.getBoundingClientRect()
      // The cell's content, not only its box: a tag wider than its column spills past the cell.
      const inner = [...th.querySelectorAll('*')].map((n) => n.getBoundingClientRect()).filter((b) => b.width > 0)
      const right = Math.max(r.right, ...inner.map((b) => b.right))
      return { text: (th.textContent ?? '').trim(), left: r.left, right, width: r.width, shown: r.width > 0 && r.height > 0 }
    }))).filter((b) => b.shown)
    expect(boxes.length).toBeGreaterThan(2)
    for (let i = 1; i < boxes.length; i += 1) expect(boxes[i].left, `${boxes[i - 1].text} runs into ${boxes[i].text}`).toBeGreaterThanOrEqual(boxes[i - 1].right - 0.5)
    // At the board's width the table fits its frame: nothing scrolls sideways or is cut at the edge.
    if (width === 1440) expect(await page.locator('[data-catalogue-table]').evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(0)
    // Locked below the internal plan: said once, above the table, with its reason.
    await expect(page.locator('[data-catalogue-table] caption')).toContainText('Locked · plan')
    // The unserved statistics fill the rows they stand beside, as on the board.
    const block = await page.locator('[data-board-element="catalogue.statistics"]').boundingBox()
    const rows = await page.locator('[data-feature-row]').evaluateAll((all) => all.reduce((h, r) => h + r.getBoundingClientRect().height, 0))
    expect(block!.height).toBeGreaterThan(rows - 20)
  })
}

test('the filters narrow the table and keep the address; nothing matching shows the way back', async ({ page }) => {
  await preview(page, SERVED)
  await page.goto('/lab/features')
  await page.getByRole('searchbox', { name: 'Search features' }).fill('ret_20d')
  await expect(page).toHaveURL(/q=ret_20d/)
  await expect(page.locator('[data-feature-row="ret_20d"]')).toBeVisible()
  await page.goto('/lab/features?q=no_such_feature')
  await expect(page.getByText('No features match')).toBeVisible()
  await page.getByRole('link', { name: 'Clear filters' }).click()
  await expect(page.locator('[data-catalogue-range]')).toHaveText('1–12 of 151')
})

test('a row opens the dossier; Used by lists the kept models with their share', async ({ page }) => {
  await preview(page, SERVED)
  await page.goto('/lab/features?q=ret_20d')
  await page.locator('[data-feature-row="ret_20d"] a').first().click()
  await expect(page).toHaveURL(/\/lab\/features\/ret_20d/)
  await expect(page.getByRole('heading', { name: 'ret_20d', level: 1 })).toBeVisible()
  await streamed(page)
  const used = page.getByRole('region', { name: 'Used by' })
  await expect(used.locator('[data-used-by]').first()).toBeVisible()
  await expect(used).toContainText('%')
  await expect(page.getByRole('region', { name: 'Signal' }).locator('svg').first()).toBeVisible()
})

test('Used by: locked below the internal plan, Being built when off, a lower bound when a model was not read', async ({ page }) => {
  await preview(page, PRODUCTION)
  await page.goto('/lab/features/ret_20d')
  await expect(page.locator('[data-board-element="dossier.used-by"]')).toContainText('Shown on the internal research plan only.')
  await preview(page, 'plan=internal;featureUse=off;featureStats=none')
  await page.goto('/lab/features/ret_20d')
  await expect(page.locator('[data-board-element="dossier.used-by"]')).toHaveAttribute('data-being-built', 'dossier.used-by')
  await expect(page.locator('[data-board-element="dossier.signal"] [data-being-built]').first()).toBeVisible()
  await preview(page, 'plan=internal;featureUse=partial')
  await page.goto('/lab/features/ret_20d')
  await expect(page.locator('[data-board-element="dossier.facts"]')).toContainText('≥')
  await expect(page.locator('[data-unread-reasons]')).toBeVisible()
  // No kept model read uses it, and one was not read: "≥0", never a plain "0" (review B3).
  await preview(page, 'plan=internal;featureUse=partial;catalogue=on')
  await page.goto('/lab/features/atr_14')
  await expect(page.locator('[data-board-element="dossier.facts"]')).toContainText('≥0')
  await page.goto('/lab/features?q=atr_14')
  await expect(page.locator('[data-feature-row="atr_14"] [data-models-count]')).toHaveText('≥0')
  for (const cell of await page.locator('[data-models-count]').all()) await expect(cell).toHaveText(/^≥\d+$/)
})

test('an unknown feature is not found', async ({ page }) => {
  await page.goto('/lab/features/not_a_feature')
  await expect(page.getByText('Not in your Model Lab')).toBeVisible()
})

test('sets: the families a run takes today; ticking another set compares it', async ({ page }) => {
  await preview(page, PRODUCTION)
  await page.goto('/lab/features/sets')
  await expect(page.locator('[data-feature-set]')).toHaveCount(3)
  await expect(page.getByRole('region', { name: 'Compare sets' })).toContainText('Momentum')
  // Each tick is an address: the box shows ticked once the page has moved to it.
  // Whose sets and each set's version stay in place, Being built while no owner or version is served.
  await expect(page.locator('[data-board-element="featuresets.whose"]')).toHaveAttribute('data-being-built', 'featuresets.whose')
  await expect(page.locator('[data-feature-set="Momentum"] [data-being-built]').first()).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search sets' }).fill('rolling_vol')
  await expect(page).toHaveURL(/q=rolling_vol/)
  await expect(page.locator('[data-feature-set]')).toHaveCount(1)
  await page.goto('/lab/features/sets')
  await page.getByRole('checkbox', { name: 'Compare Liquidity' }).click()
  await expect(page).toHaveURL(/b=Liquidity/)
  await expect(page.getByRole('checkbox', { name: 'Compare Liquidity' })).toBeChecked()
  await expect(page.locator('[data-set-difference]')).toBeVisible()
})

test('capabilities not served: the Feature Lab says it is not open yet', async ({ page }) => {
  await preview(page, 'capabilities=absent')
  await page.goto('/lab/features')
  await expect(page.getByText('Features, their links and sets')).toBeVisible()
})

test('capabilities fail: an error with a retry, inside the frame', async ({ page }) => {
  await preview(page, 'capabilities=fail')
  await page.goto('/lab/features')
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

for (const width of [390, 320]) {
  test(`at ${width} px the Feature Lab pages do not overflow`, async ({ page }) => {
    for (const state of [PRODUCTION, SERVED]) {
      await preview(page, state)
      await page.setViewportSize({ width, height: 844 })
      for (const url of ['/lab/features', '/lab/features/ret_20d', '/lab/features/sets']) {
        await page.goto(url)
        await streamed(page)
        await expect(page.locator('main h1')).toBeVisible()
        expect(await overflow(page), `${state} ${url}`).toBeLessThanOrEqual(0)
      }
    }
  })
}

test('on a phone the lens and the last six rows open from one line each; nothing is dropped', async ({ page }) => {
  await preview(page, SERVED)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lab/features')
  await expect(page.locator('[data-board-element="catalogue.lens"]')).toBeHidden()
  await page.locator('[data-phone-line="lens"] > button').click()
  await expect(page.locator('[data-board-element="catalogue.lens"]')).toBeVisible()
  await expect(page.locator('[data-feature-row]:visible')).toHaveCount(6)
  await page.getByRole('button', { name: 'Show 6 more' }).click()
  await expect(page.locator('[data-feature-row]:visible')).toHaveCount(12)
})

test('page lengths stay within FV-35: 1800 px at 1440, 1700 px on a phone', async ({ page }) => {
  for (const [width, limit] of [[1440, 1800], [390, 1700]] as const) {
    for (const state of [PRODUCTION, SERVED]) {
      await preview(page, state)
      await page.setViewportSize({ width, height: 900 })
      for (const url of ['/lab/features', '/lab/features/ret_20d', '/lab/features/sets']) {
        await page.goto(url)
        await streamed(page)
        expect(await pageHeight(page), `${state} ${url} at ${width}`).toBeLessThanOrEqual(limit)
      }
    }
  }
})

test('with no Lab-wide row, the composer’s Features step is the way into the Feature Lab (round-3 HomeMap)', async ({ page }) => {
  await page.goto('/lab/new?step=features')
  const open = page.getByRole('link', { name: 'Open Feature Lab' })
  await expect(open).toHaveAttribute('href', '/lab/features')
  await open.click()
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
})
