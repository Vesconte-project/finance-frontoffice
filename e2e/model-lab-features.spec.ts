import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/*
 * The Feature Lab (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets) on the fixture
 * server, over BE-40: the capabilities catalogue (`features.catalogue`) and "Used by"
 * (`/features/used-by`, 403 below the internal plan, `not_yet` from an older backend).
 * The evidence route is closed in production: with `featureStats=none` the statistics are
 * "Being built" in place; the fixture's made-up statistics only draw the full design.
 */

async function preview(page: Page, state: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url }])
}

/** Today: the evidence route is not built (404), so neither the map nor the evidence is served. */
const PRODUCTION = 'plan=internal;featureStats=none'
/** Stage A: the label-free map alone. */
const MAP = 'plan=internal;catalogue=on;featureStats=map'
/** The full design on fixtures: the map and the raw-return evidence (`?basis=total`). */
const SERVED = 'plan=internal;catalogue=on'
/** Below the internal plan the route answers 403. */
const LOCKED = 'featureStats=made-up'
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
// The page's length as the other Lab specs measure it (FV-35, model-lab-composer and -thesis specs): the bottom of the page frame's content, without the site footer.
const pageHeight = (page: Page) => page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('production today: nothing served, so the trust line and the groups are Being built in place', async ({ page }) => {
  await preview(page, PRODUCTION)
  await page.goto('/lab/features')
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
  const path = page.getByRole('navigation', { name: 'Path' })
  await expect(path.getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  await expect(page.locator('[data-board-element="catalogue.count"]')).toHaveText('14 inputs')
  await expect(page.locator('[data-board-element="catalogue.trust"]')).toHaveAttribute('data-being-built', 'catalogue.trust')
  await expect(page.locator('[data-board-element="catalogue.groups"]')).toHaveAttribute('data-being-built', 'catalogue.groups')
  await expect(page.locator('[data-feature-row]')).toHaveCount(0)
  // What is left out is the served families that are not there yet, each with its own tag.
  await expect(page.locator('[data-left-out]')).toHaveText(/^Left out\s*Quality\s*Not yet.*Value\s*Needs data.*Growth\s*Needs data/)
  // Nothing invented reaches the page: no source tiles, no verdicts, no regime tag.
  for (const word of ['Regime judging', 'Needs a decision', 'Verdict', 'Price extras', 'Fundamentals']) await expect(page.locator('main')).not.toContainText(word)
})

test('stage A, the map alone: groups in family order, trust line, health and checks; links Being built', async ({ page }) => {
  await preview(page, MAP)
  await page.goto('/lab/features')
  await expect(page.locator('[data-board-element="catalogue.count"]')).toHaveText('6 groups · 6 inputs')
  const trust = page.locator('[data-board-element="catalogue.trust"]')
  await expect(trust).toContainText('Stocks per date')
  await expect(trust).toContainText('25 months')
  await expect(trust).toContainText('Adjusted close · Rank by money traded · Share volume')
  await expect(page.locator('[data-family-row]')).toHaveText([/Momentum/, /Volatility/, /Liquidity/])
  await expect(page.locator('[data-feature-row]').first()).toHaveAttribute('data-feature-row', 'group:ret_10d')
  await expect(page.locator('[data-catalogue-table]')).toHaveAttribute('data-links', 'built')
  await expect(page.locator('[data-catalogue-table] [data-being-built][data-size="block"]')).toContainText('Link to returns')
  await expect(page.locator('[data-market-series]')).toContainText('vix')
  await expect(page.getByText('Thin sample')).toBeVisible()
  // The footer has the same names, each with the engine's caveat, which opens under its column.
  await expect(page.locator('[aria-label="Prices read"] > li')).toContainText(['Adjusted close read for', 'Rank by money traded read for', 'Share volume read for'])
  await page.locator('[aria-label="Prices read"] summary').first().click()
  await expect(page.locator('[data-price-caveat="close"]')).toBeVisible()
})

test('evidence served: measured beside corrected, a range per row, blind below and the key; Risk not served stays Being built', async ({ page }) => {
  await preview(page, SERVED)
  await page.goto('/lab/features?basis=total')
  await expect(page.locator('[data-catalogue-table]')).toHaveAttribute('data-links', 'served')
  for (const name of ['Measured', 'Corrected', 'Blind below']) await expect(page.getByRole('columnheader', { name })).toBeVisible()
  await expect(page.locator('[data-feature-row] [data-link-chart]:visible')).toHaveCount(6)
  await expect(page.locator('[data-feature-row="group:ret_10d"]')).toContainText('−0.033')
  await expect(page.locator('[data-feature-row="group:ret_10d"]')).toContainText('−0.009')
  await expect(page.locator('[data-link-key]')).toContainText('Noise around zero')
  // The default basis (market removed) and Risk are not served by the fixture: Being built.
  await page.getByRole('radiogroup', { name: 'Target' }).getByRole('radio', { name: 'Risk' }).click()
  await expect(page).toHaveURL(/target=risk/)
  await expect(page.locator('[data-catalogue-table]')).toHaveAttribute('data-links', 'built')
  await expect(page.locator('[data-catalogue-table] [data-being-built][data-size="block"]')).toContainText('Link to risk')
})

test('locked below the internal plan: one locked panel in the block, no groups', async ({ page }) => {
  await preview(page, LOCKED)
  await page.goto('/lab/features')
  await expect(page.getByText('Feature groups stay internal')).toBeVisible()
  await expect(page.locator('[data-feature-row]')).toHaveCount(0)
})

test('the filters narrow the table and keep the address; nothing matching shows the way back', async ({ page }) => {
  await preview(page, MAP)
  await page.goto('/lab/features')
  await page.getByRole('searchbox', { name: 'Find an input' }).fill('rsi')
  await expect(page).toHaveURL(/q=rsi/)
  await expect(page.locator('[data-feature-row]')).toHaveCount(1)
  await page.goto('/lab/features?q=no_such_feature')
  await expect(page.getByText('No groups match')).toBeVisible()
  await page.getByRole('link', { name: 'Clear filters' }).click()
  await expect(page.locator('[data-feature-row]')).toHaveCount(6)
})

test('the search keeps focus and what is typed while the address follows; Clear filters empties it', async ({ page }) => {
  await preview(page, MAP)
  await page.goto('/lab/features')
  const box = page.getByRole('searchbox', { name: 'Find an input' })
  await box.pressSequentially('RS')
  await expect(page).toHaveURL(/q=RS/)
  await box.pressSequentially('I ')
  await expect(page).toHaveURL(/q=RSI/)
  await expect(box).toBeFocused()
  await expect(box).toHaveValue('RSI ')
  await box.pressSequentially('zzz')
  await expect(page.getByText('No groups match')).toBeVisible()
  await page.getByRole('link', { name: 'Clear filters' }).click()
  await expect(page.locator('[data-feature-row]')).toHaveCount(6)
  await expect(box).toHaveValue('')
})

for (const width of [1440, 820]) {
  test(`at ${width} the table's header cells do not overlap, and at 1440 it fits its frame`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const [state, url] of [[MAP, '/lab/features'], [SERVED, '/lab/features?basis=total']] as const) {
      await preview(page, state)
      await page.goto(url)
      await streamed(page)
      const boxes = (await page.locator('[data-catalogue-table] thead th').evaluateAll((all) => all.map((th) => {
        const r = th.getBoundingClientRect()
        return { text: (th.textContent ?? '').trim(), left: r.left, right: r.right, shown: r.width > 0 && r.height > 0 }
      }))).filter((b) => b.shown)
      expect(boxes.length).toBeGreaterThan(2)
      for (let i = 1; i < boxes.length; i += 1) expect(boxes[i].left, `${boxes[i - 1].text} runs into ${boxes[i].text}`).toBeGreaterThanOrEqual(boxes[i - 1].right - 0.5)
      if (width === 1440) expect(await page.locator('[data-catalogue-table]').evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(0)
    }
  })
}

test('a row opens the dossier; Used by lists the kept models with their share', async ({ page }) => {
  await preview(page, SERVED)
  await page.goto('/lab/features?q=ret_20d')
  await page.locator('[data-feature-row="group:ret_20d"] a').first().click()
  await expect(page).toHaveURL(/\/lab\/features\/ret_20d/)
  await expect(page.getByRole('heading', { name: 'ret_20d', level: 1 })).toBeVisible()
  await streamed(page)
  const used = page.getByRole('region', { name: 'Used by' })
  await expect(used.locator('[data-used-by]').first()).toBeVisible()
  await expect(used).toContainText('%')
  await expect(page.getByRole('region', { name: 'Signal' }).locator('svg').first()).toBeVisible()
})

test('a dossier opens with what the input measures in plain words; its definition stays, folded on a phone', async ({ page }) => {
  await preview(page, SERVED)
  await page.goto('/lab/features/cs_rank_traded_value_20')
  await expect(page.locator('[data-input-words]')).toHaveText('Rank against other stocks by average money traded over 20 days')
  await expect(page.getByText(/^Percentile rank, across the research population/)).toBeVisible()
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    // The longest column name goes to a second line, in the title and in its tile, and is never cut.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}px`).toBeLessThanOrEqual(0)
    const title = page.getByRole('heading', { level: 1 })
    expect(await title.evaluate((h) => { const r = document.createRange(); r.selectNodeContents(h); return r.getBoundingClientRect().right <= window.innerWidth }), `${width}px`).toBe(true)
    await expect(page.getByText(/^Percentile rank, across the research population/)).toBeHidden()
  }
  await page.getByRole('button', { name: /^Definition/ }).click()
  await expect(page.getByText(/^Percentile rank, across the research population/)).toBeVisible()
  // Its own table, which is not the one of the other input of its family.
  await page.goto('/lab/features/cs_rank_traded_value_20?tab=admissibility')
  await expect(page.getByText('feature_store.cross_sectional_features_daily')).toBeVisible()
  await page.goto('/lab/features/relative_volume_20?tab=admissibility')
  await expect(page.getByText('feature_store.technical_features_daily')).toBeVisible()
  // An input with no plain words here: the served definition, as before.
  await page.goto('/lab/features/vix')
  await expect(page.locator('[data-dossier-facts]')).toBeVisible()
  await expect(page.locator('[data-input-words]')).toHaveCount(0)
})

test('Used by: locked below the internal plan, Being built when off, a lower bound when a model was not read', async ({ page }) => {
  await preview(page, LOCKED)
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
  await page.goto('/lab/features')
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
    for (const state of [PRODUCTION, MAP, SERVED]) {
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

test('on a phone the first three groups open, the rest from one line; each row keeps its numbers', async ({ page }) => {
  await preview(page, SERVED)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lab/features?basis=total')
  await expect(page.locator('[data-feature-row]:visible')).toHaveCount(3)
  await expect(page.locator('[data-feature-row]:visible [data-phone-facts]').first()).toContainText('→')
  await page.getByRole('button', { name: 'Show 3 more' }).click()
  await expect(page.locator('[data-feature-row]:visible')).toHaveCount(6)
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
  await page.goto('/lab/new/money?step=features')
  const open = page.getByRole('link', { name: 'Open Feature Lab' })
  await expect(open).toHaveAttribute('href', '/lab/features')
  await open.click()
  await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
})
