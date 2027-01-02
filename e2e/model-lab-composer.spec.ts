import { expect, test, type Page } from './fixtures/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { openReviewFolds } from './setup/review-folds'
import { inOwnWorld } from './fixtures/own-world'
import { FixtureSource, parseFixtureState } from '../lib/model-lab/fixtures/source'
import { streamed } from './fixtures/streaming'

/*
 * The thesis composer as a stepper (FO-3): the thesis sentence on top, a rail of seven
 * steps, one step body at a time addressed by `?step=`, and "Your run" beside it. Every
 * step is drawn from the served capabilities. The QA server runs the Model Lab on its
 * synthetic fixtures, so these tests need no backend.
 */

async function open(page: Page, step?: string) {
  await page.goto(step ? `/lab/new/money?step=${step}` : '/lab/new/money')
  await streamed(page)
  await expect(page.getByRole('heading', { name: 'New thesis', level: 1 })).toBeVisible()
}

function summary(page: Page) {
  return page.getByRole('complementary', { name: 'This run' })
}

/** The Checks section itself ("Check depth" and its matrix), inside the Review step. */
function checksSection(page: Page) {
  return page.locator('[data-composer-step="review"] [data-checks]')
}

function rail(page: Page) {
  return page.getByRole('navigation', { name: 'New thesis steps' })
}

function stepHeading(page: Page, name: string) {
  return page.locator('[data-composer-step]').getByRole('heading', { name, level: 2 })
}

async function addStocks(page: Page, symbols: readonly string[]) {
  const search = page.getByLabel('Add a stock')
  for (const symbol of symbols) {
    await search.fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
}

test('the steps are addressed by ?step=, and Back and reload land on the same step', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page)
  await expect(stepHeading(page, 'The job')).toBeVisible()
  await expect(page.locator('[data-composer-sentence] .sentence')).toBeVisible()
  await page.getByRole('button', { name: 'Next: Stocks' }).click()
  await expect(page).toHaveURL(/step=stocks/)
  await expect(stepHeading(page, 'Which stocks')).toBeFocused()
  await rail(page).getByRole('button', { name: /Rules/ }).click()
  await expect(page).toHaveURL(/step=rules/)
  await expect(stepHeading(page, 'Trading rules')).toBeVisible()
  await page.goBack()
  await expect(stepHeading(page, 'Which stocks')).toBeVisible()
  await page.reload()
  await expect(stepHeading(page, 'Which stocks')).toBeVisible()
  await page.getByRole('button', { name: 'Skip to review' }).click()
  await expect(stepHeading(page, 'Review and run')).toBeVisible()
  await page.getByRole('navigation', { name: 'Step' }).getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/step=rules/)
  // The old depth switch and its layers are gone from the composer.
  await expect(page.locator('[data-detail-switch]')).toHaveCount(0)
})

test('the job sets the sentence, and only available jobs can be picked', async ({ page }) => {
  await open(page)
  const jobs = page.getByRole('list', { name: 'Jobs' })
  await jobs.locator('[data-job="beat"]').click()
  await expect(jobs.locator('[data-job="beat"]')).toHaveAttribute('aria-pressed', 'true')
  // The sentence asks the board's question: "Will my stocks beat SPY over 10 trading days?"
  await expect(page.getByRole('button', { name: 'beat', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'SPY', exact: true })).toBeVisible()
  await jobs.locator('[data-job="rise"]').click()
  await expect(page.getByRole('button', { name: 'go up', exact: true })).toBeVisible()
  // A job that is not built yet is drawn with its tag and cannot be picked.
  const off = jobs.locator('button[data-job][disabled]')
  expect(await off.count()).toBeGreaterThan(0)
})

test('a verb without a comparison drops the benchmark blank', async ({ page }) => {
  await open(page)
  // A new thesis opens on the board's question, which beats a benchmark.
  await expect(page.getByRole('button', { name: 'SPY', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'beat', exact: true }).click()
  await page.getByRole('button', { name: /^go up/ }).click()
  await expect(page.getByRole('button', { name: 'SPY', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'go up', exact: true }).click()
  await page.getByRole('button', { name: /^outperform/ }).click()
  await expect(page.getByRole('button', { name: 'SPY', exact: true })).toBeVisible()
})

test('the gain and loss version turns both targets into blanks', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'beat', exact: true }).click()
  await page.getByRole('button', { name: /reach a gain before a loss/ }).click()
  // "Will my stocks gain 5% before losing 3% over …": both targets are blanks.
  await expect(page.getByRole('button', { name: '5%', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '3%', exact: true })).toBeVisible()
})

test('the universe blank in the sentence opens the Stocks step', async ({ page }) => {
  await open(page)
  await page.locator('[data-composer-sentence]').getByRole('button', { name: 'my stocks' }).click()
  await expect(page).toHaveURL(/step=stocks/)
  await addStocks(page, ['FXA1', 'FXA2'])
  await expect(page.locator('[data-composer-sentence]').getByRole('button', { name: 'FXA1, FXA2' })).toBeVisible()
  await expect(rail(page)).toContainText('2 stocks')
})

test('several values can be compared, and the number of variants follows', async ({ page }) => {
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  // The Job step draws no value line of its own, so the sliders counted are the sentence's.
  await rail(page).getByRole('button', { name: /Job/ }).click()
  await page.getByRole('button', { name: '10 trading days' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: '5 trading days', exact: true }).click()
  await page.getByRole('button', { name: '20 trading days', exact: true }).click()
  await expect(page.getByRole('slider')).toHaveCount(3)
  await expect(rail(page)).toContainText('5, 10, 20 days')
  await expect(summary(page).locator('[data-composer-variants]')).toContainText('3 variants', { timeout: 30_000 })
})

test('a point moves and is removed from the keyboard, and the last point stays', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '10 trading days' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: '20 trading days', exact: true }).click()

  const first = page.getByRole('slider', { name: /point 1 of 2/ })
  await first.focus()
  await expect(first).toHaveAttribute('aria-valuenow', '10')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('slider').first()).toHaveAttribute('aria-valuenow', '11')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(page.getByRole('slider').first()).toHaveAttribute('aria-valuenow', '1')

  await page.keyboard.press('Delete')
  await expect(page.getByRole('slider')).toHaveCount(1)
  await page.keyboard.press('Delete')
  await expect(page.getByRole('slider')).toHaveCount(1)
})

test('clicking the line places a point, and an exact value can be typed', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '10 trading days' }).click()
  await page.getByLabel('Compare several values').check()

  const line = page.getByRole('group', { name: 'Trading days ahead, value line' })
  const box = (await line.boundingBox())!
  await line.click({ position: { x: box.width * 0.85, y: 22 } })
  await expect(page.getByRole('slider')).toHaveCount(2)

  await page.getByLabel(/Exact value/).fill('45')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('slider')).toHaveCount(3)
})

test('with one value the line sets it instead of adding', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '10 trading days' }).click()
  const line = page.getByRole('group', { name: 'Trading days ahead, value line' })
  const box = (await line.boundingBox())!
  await line.click({ position: { x: box.width * 0.6, y: 22 } })
  await expect(page.getByRole('slider')).toHaveCount(1)
})

test('a served constraint shows inline beside its setting', async ({ page }) => {
  await open(page)
  await page.getByRole('list', { name: 'Jobs' }).locator('[data-job="barrier"]').click()
  await rail(page).getByRole('button', { name: /Model/ }).click()
  await page.locator('[data-param="model"] [data-option="ridge"]').click()
  await expect(page.locator('[data-inline-finding="block"]')).toContainText('Ridge predicts a return')
})

test('long steps keep the rest of their settings under Every setting', async ({ page }) => {
  await open(page, 'rules')
  const more = page.locator('[data-every-setting]')
  await expect(more).toHaveCount(1)
  await expect(more).not.toHaveAttribute('open', '')
  await more.locator('summary').click()
  await expect(more).toHaveAttribute('open', '')
})

/*
 * ENG-833 / ENG-890: the served D1 settings are real controls in their board places (U3).
 * Holding the best 5 with an expanding window reaches the quote as sent.
 */
test('the best 5 stocks on an expanding window reach the quote', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const bodies = quoteBodies(page)
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5', 'FXA6'])
  await priced(page)
  await rail(page).getByRole('button', { name: /Rules/ }).click()
  const rules = page.locator('[data-composer-step="rules"]')
  const portfolio = rules.locator('[data-position-slot="portfolio"] [data-param="portfolio"]')
  // "How many to hold" is drawn only with "The best few", in its own row once it is chosen.
  await expect(rules.locator('[data-param="topn"]')).toHaveCount(0)
  await portfolio.locator('[data-option="top_n"]').click()
  const topn = portfolio.locator('[data-option-child="top_n"] [data-param="topn"]')
  await expect(topn).toBeVisible()
  await expect(rules.locator('[data-param="topn"]')).toHaveCount(1)
  await expect(rules.locator('[data-param="topn"][data-unsendable]')).toHaveCount(0)
  await rail(page).getByRole('button', { name: /Model/ }).click()
  const model = page.locator('[data-composer-step="model"] [data-testing-fields]')
  const answered = page.waitForResponse((r) => r.url().includes('/api/model-lab/quotes') && (r.request().postData() ?? '').includes('expanding'))
  await model.locator('[data-param="window"]').getByRole('radio', { name: 'All history' }).click()
  // The BFF checks the draft and the quote prices it: no "invalid" on the way.
  expect((await answered).status()).toBe(200)
  const last = bodies[bodies.length - 1]?.values as Record<string, unknown>
  expect([last.portfolio, last.topn, last.window]).toEqual([['top_n'], [5], ['expanding']])
  await priced(page)
  // Comparing both windows reads with the served words and reaches the quote as two values.
  const window = model.locator('[data-param="window"]')
  const both = page.waitForResponse((r) => r.url().includes('/api/model-lab/quotes') && /"window":\["expanding","rolling"\]/.test(r.request().postData() ?? ''))
  await window.getByRole('button', { name: '+ Try several' }).click()
  await window.getByRole('button', { name: 'Rolling' }).click()
  expect((await both).status()).toBe(200)
  await expect(window).toContainText('All history')
})

for (const width of [320, 390, 768]) {
  test(`nothing overflows sideways at ${width}px with a line open`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page)
    await page.getByRole('button', { name: '10 trading days' }).click()
    await page.getByLabel('Compare several values').check()
    await page.getByRole('button', { name: '5 trading days', exact: true }).click()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

/** Prepared tests change Review for every origin, so its size is checked with them closed and open. */
const STEPS = ['job', 'stocks', 'target', 'features', 'model', 'rules', 'review'] as const
const PREPARED_TESTS = [{ qa: 'closed', steps: STEPS }, { qa: 'open', steps: ['review'] }] as const

for (const { qa, steps } of PREPARED_TESTS) for (const step of steps) {
  test(`step ${step} does not overflow sideways on a phone, prepared tests ${qa}`, async ({ page }) => {
    await preview(page, `qa=${qa}`)
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, step)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

/*
 * "Your run": what the quote says, the allowance, the checks before a run, and every
 * state on PromptPanel with the catalog's words (lab.composer.*). Fixture states come
 * from the "States" cookie.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

async function preview(page: Page, state: string) {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(state)), url: BASE }])
}

// A run that one test starts, and what it costs, is in that test's own world.
test.beforeEach(({ page }) => preview(page, ''))

/** Priced: the total stands over Run test in This run (Run test alone shows before the quote). */
async function priced(page: Page) {
  await expect(summary(page).locator('[data-composer-total]')).toBeVisible({ timeout: 30_000 })
}

test('without the capabilities payload there is no form, only an honest prompt', async ({ page }) => {
  await preview(page, 'capabilities=absent')
  await page.goto('/lab/new/money')
  await expect(page.getByRole('heading', { name: 'New theses can’t start', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open Lab home' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toHaveCount(0)
})

test('a sector list is built by the resolver for this test, and says its limit once', async ({ page }) => {
  await open(page, 'stocks')
  await page.locator('[data-universe="sector"]').click()
  // Before a list is built, the kind's own limit: today's members.
  const limit = page.locator('[data-universe-limit]')
  await expect(limit).toHaveCount(1)
  await expect(limit).toContainText(/Today.s members only/)
  await page.getByLabel('Sector').fill('Technology')
  await page.getByRole('button', { name: 'Build list' }).click()
  const answer = page.locator('[data-universe-answer="resolved"]')
  await expect(answer).toBeVisible({ timeout: 30_000 })
  // The list is made for this test's period (ENG-707): the platform's words for it stand under
  // the list, in place of the kind's limit, which no longer says stopped listings are missing.
  await expect(answer.locator('[data-universe-limit]')).toContainText(/a year of prices in this test.s period/)
  await expect(limit).toHaveCount(1)
  await expect(page.locator('[data-rule-universe="sector"]')).not.toContainText(/delisted are missing/)
  await expect(rail(page)).toContainText('A sector')
})

/** Resolve the Technology sector on the Stocks step and wait for the answer. */
async function buildTechnology(page: Page) {
  await page.locator('[data-universe="sector"]').click()
  await page.getByLabel('Sector').fill('Technology')
  await page.getByRole('button', { name: 'Build list' }).click()
  await expect(page.locator('[data-universe-answer="resolved"]')).toBeVisible({ timeout: 30_000 })
}

test('a resolved list reads its research data\'s last day and each stock\'s prices on file (finance-backend #207)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await open(page, 'stocks')
  // Before any resolution the stamp reads the capabilities' dataset (ENG-827); with no stock, prices on file ask for stocks, not Being built (ENG-879).
  await expect(page.locator('[data-board-element="composer-stocks.prices-to"]')).toHaveAttribute('data-prices-to', /^\d{4}-\d{2}-\d{2}$/)
  const empty = page.locator('[data-prices-on-file-empty]')
  await expect(empty).toBeVisible()
  await expect(empty.locator('[data-prompt-panel][data-status="empty"]')).toBeVisible()
  await expect(empty.getByRole('button')).toHaveCount(0)
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  await buildTechnology(page)
  await expect(empty).toHaveCount(0)
  const pricesTo = page.locator('[data-board-element="composer-stocks.prices-to"]')
  await expect(pricesTo).toHaveAttribute('data-prices-to', /^\d{4}-\d{2}-\d{2}$/)
  await expect(pricesTo).toContainText(/Prices to\s*[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/)
  const onFile = page.locator('[data-prices-on-file]')
  await expect(onFile).toBeVisible()
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  // One row per resolved stock, in the list's order, each a served span; the years used outlined.
  const rows = onFile.locator('[data-price-span]')
  expect(await rows.count()).toBeGreaterThan(1)
  await expect(rows.first().getByRole('img')).toHaveAttribute('aria-label', /: prices from [A-Z][a-z]{2} \d{1,2}(, \d{4})? to [A-Z][a-z]{2} \d{1,2}(, \d{4})?$/)
  await expect(onFile.locator('[data-years-used]')).toBeVisible()
  await expect(onFile).toContainText(/This run uses \d+ years?/)
  // The stamp follows the step on screen and keeps the date on every step, the Job step too (ENG-827).
  await rail(page).getByRole('button', { name: /Rules/ }).click()
  await expect(page).toHaveURL(/step=rules/)
  await expect(page.locator('[data-board-element="composer-rules.prices-to"]')).toHaveAttribute('data-prices-to', /^\d{4}-\d{2}-\d{2}$/)
  await rail(page).getByRole('button', { name: /Job/ }).click()
  await expect(page).toHaveURL(/step=job/)
  await expect(page.locator('[data-board-element="composer-job.prices-to"]')).toHaveAttribute('data-prices-to', /^\d{4}-\d{2}-\d{2}$/)
  await expect(page.locator('[data-being-built="composer-job.prices-to"]')).toHaveCount(0)
})

test('stocks picked by hand are resolved for their prices on file (ENG-827)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  // A thesis's own list opens as stocks picked by hand: they are asked for their spans, never changed.
  await preview(page, 'role=investor')
  const id = await thesisId(page)
  const asked = page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('universes/resolve'))
  await page.goto(`/lab/new/money?thesis=${id}&edit=1&step=stocks`)
  const body = JSON.parse((await asked).postData() ?? '{}')
  expect(body.rule).toEqual({ kind: 'list', ref: null, cap: null })
  expect(body.tickers).toEqual(['AAPL', 'MSFT', 'NVDA', 'COST', 'V', 'LLY'])
  const onFile = page.locator('[data-prices-on-file]')
  await expect(onFile).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  await expect(onFile.locator('[data-price-span]')).toHaveCount(6)
  await expect(onFile.locator('[data-price-span="AAPL"]').getByRole('img')).toHaveAttribute('aria-label', /^AAPL: prices from /)
  await expect(rail(page)).toContainText('6 stocks')
})

test('stocks picked by hand: their prices load in place, a failed ask offers Try again, and stocks with no prices say so; never Being built (ENG-888, ENG-889)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  let release = () => {}
  let hold: Promise<void> | null = new Promise((done) => { release = done })
  let failing = true
  await page.route('**/api/model-lab/universes/resolve', async (route) => {
    if (hold) await hold
    if (failing) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'unavailable', message: 'down' } }) })
    return route.fallback()
  })
  await open(page, 'stocks')
  const empty = page.locator('[data-prices-on-file-empty]')
  await expect(empty).toBeVisible()
  const emptyHeight = (await empty.boundingBox())!.height
  await addStocks(page, ['FXA1'])
  // Asked: a loading block in the chart's place, at the empty state's height (ENG-889).
  const loading = page.locator('[data-prices-on-file-loading]')
  await expect(loading).toBeVisible()
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  expect(Math.abs((await loading.boundingBox())!.height - emptyHeight)).toBeLessThanOrEqual(1)
  // The ask fails: the error state with Try again.
  release()
  const failed = page.locator('[data-prices-on-file-failed]')
  await expect(failed.locator('[data-prompt-panel][data-status="error"]')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  failing = false
  hold = null
  await failed.getByRole('button', { name: 'Try again' }).click()
  // Asked again and answered: the fixture's research data has no FXA1, so it says so, at the empty state's height.
  const none = page.locator('[data-prices-on-file-none]')
  await expect(none.locator('[data-prompt-panel][data-status="empty"]')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-prices-on-file-failed]')).toHaveCount(0)
  // Focus went with Try again to the block, not to the page.
  await expect(page.locator('[data-prices-on-file-block]')).toBeFocused()
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  expect(Math.abs((await none.boundingBox())!.height - emptyHeight)).toBeLessThanOrEqual(1)
  await page.unroute('**/api/model-lab/universes/resolve')
})

test('stocks picked by hand answered "unavailable": prices on file shows the served tag and reason, never Being built (ENG-974)', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const reason = 'Lists are not offered yet.'
  await page.route('**/api/model-lab/universes/resolve', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ outcome: 'unavailable', rule: { kind: 'list', ref: null, cap: null }, availability: { state: 'not_yet', reason, served: 'not_yet' } }),
  }))
  await open(page, 'stocks')
  const emptyHeight = (await page.locator('[data-prices-on-file-empty]').boundingBox())!.height
  await addStocks(page, ['FXA1'])
  const unavailable = page.locator('[data-prices-on-file-unavailable]')
  await expect(unavailable).toBeVisible({ timeout: 30_000 })
  await expect(unavailable).toContainText('Not yet')
  await expect(unavailable).toContainText(reason)
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toHaveCount(0)
  expect(Math.abs((await unavailable.boundingBox())!.height - emptyHeight)).toBeLessThanOrEqual(1)
  if (process.env.PLAYWRIGHT_CAPTURE === '1') await unavailable.screenshot({ path: info.outputPath('prices-on-file-unavailable.png') })
  await page.unroute('**/api/model-lab/universes/resolve')
})

test('after a draft change the total waits for that draft\'s own price, never showing the last one (ENG-903)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  const total = page.locator('[data-composer-total]')
  await expect(total).toHaveAttribute('data-composer-total', '', { timeout: 30_000 })
  // The next quote is held: from the change on, the line waits instead of showing the two-stock price.
  let release = () => {}
  const hold = new Promise<void>((done) => { release = done })
  await page.route('**/api/model-lab/quotes', async (route) => {
    await hold
    await route.fallback()
  })
  await addStocks(page, ['FXA3'])
  await expect(total).toHaveAttribute('data-composer-total', 'loading')
  release()
  await expect(total).toHaveAttribute('data-composer-total', '', { timeout: 30_000 })
  await page.unroute('**/api/model-lab/quotes')
})

test('a null cutoff or day keeps its served reason; a platform before #207 keeps Being built', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await preview(page, 'universes=dataset-gaps')
  await open(page, 'stocks')
  await buildTechnology(page)
  const pricesTo = page.locator('[data-board-element="composer-stocks.prices-to"]')
  await expect(pricesTo).toHaveAttribute('data-prices-to', 'missing')
  await expect(pricesTo.locator('[data-missing-value]')).toHaveCount(1)
  const rows = page.locator('[data-prices-on-file] [data-price-span]')
  // The first stock's first day and the second's last day are null, each with its reason; the rest are drawn.
  await expect(rows.nth(0).locator('[data-missing-value]')).toHaveText(/Not recorded/)
  await expect(rows.nth(0)).toContainText('first day')
  await expect(rows.nth(1).locator('[data-missing-value]')).toHaveText(/Not known/)
  await expect(rows.nth(2).getByRole('img')).toBeVisible()

  await preview(page, 'universes=pre-dataset')
  await open(page, 'stocks')
  await buildTechnology(page)
  await expect(page.locator('[data-being-built="composer-stocks.prices-to"]')).toBeVisible()
  await expect(page.locator('[data-being-built="composer-stocks.prices-on-file"]')).toBeVisible()
  await expect(page.locator('[data-prices-on-file]')).toHaveCount(0)
})

test('whole platform is tagged and cannot be picked', async ({ page }) => {
  await open(page, 'stocks')
  await expect(page.locator('button[data-universe="sector"]')).toBeEnabled()
  await expect(page.locator('button[data-universe="platform"]')).toBeDisabled()
})

test('missing data is the resolver\'s answer, shown with its reason, though the kind is tagged available', async ({ page }) => {
  await preview(page, 'universes=needs-data')
  await open(page, 'stocks')
  await page.locator('[data-universe="sector"]').click()
  await page.getByLabel('Sector').fill('Technology')
  await page.getByRole('button', { name: 'Build list' }).click()
  const answer = page.locator('[data-universe-answer="unavailable"]')
  await expect(answer).toHaveAttribute('data-universe-state', 'needs_data', { timeout: 30_000 })
  await expect(answer).toContainText('No stock in the research data has a sector recorded yet.')
  await expect(summary(page).getByText('Stocks needed')).toBeVisible()
  await answer.getByRole('button', { name: 'Use My list' }).click()
  await expect(page.getByLabel('Add a stock')).toBeVisible()
})

test('an older platform without the resolver says so and offers My list', async ({ page }) => {
  await preview(page, 'universes=not-open')
  await open(page, 'stocks')
  await page.locator('[data-universe="etf"]').click()
  await expect(page.getByRole('heading', { name: 'Can’t build this list' })).toBeVisible({ timeout: 30_000 })
})

test('with no stocks chosen, the list is an empty prompt and Run waits for stocks', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
  await expect(summary(page).getByText('Stocks needed')).toBeVisible()
  await summary(page).getByRole('button', { name: 'Add a stock' }).click()
  await expect(page).toHaveURL(/step=stocks/)
  await expect(page.getByLabel('Add a stock')).toBeFocused()
  await expect(page.getByRole('heading', { name: 'No stocks chosen yet' })).toBeVisible()
  await addStocks(page, ['FXA1', 'FXA2'])
  await expect(page.getByRole('heading', { name: 'No stocks chosen yet' })).toHaveCount(0)
  await priced(page)
  await expect(summary(page).getByRole('img', { name: /of 100 coins left; this run costs/ })).toBeVisible()
  await expect(summary(page).getByText('Ready to run')).toBeVisible()
  // This run keeps the three counts at desktop (Composer0); the run-size meter sits in the Stocks step.
  await expect(summary(page).locator('[data-composer-counts]')).toContainText('Stocks')
  await expect(summary(page).locator('[data-composer-counts]')).toContainText('2')
  await rail(page).getByRole('button', { name: /Review/ }).click()
  await openReviewFolds(page)
  await expect(page.getByText('In this run')).toBeVisible()
  await expect(page.getByText('Price by step')).toBeVisible()
})

test('a family removed on Features is in nothing the run sends, and Run waits while none is chosen', async ({ page }) => {
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await rail(page).getByRole('button', { name: /Features/ }).click()
  const families = page.locator('[data-families]')
  await families.locator('[data-family="Momentum"]').click()
  const asked = page.waitForRequest((request) => request.url().endsWith('/api/model-lab/quotes') && request.postDataJSON().families.join() === 'Volatility')
  await families.locator('[data-family="Liquidity"]').click()
  // The platform adds the family of the sentence's kind of stock (`who`) to the families sent.
  expect((await asked).postDataJSON().sentence.who).toBe('lowvol')
  const thesis = page.locator('[data-composer-sentence]')
  await expect(thesis.getByRole('button', { name: 'volatility', exact: true })).toBeVisible()
  await expect(summary(page).getByText('Ready to run')).toBeVisible({ timeout: 30_000 })

  await families.locator('[data-family="Volatility"]').click()
  await expect(summary(page).getByText('Features needed')).toBeVisible()
  await expect(thesis.getByRole('button', { name: 'my', exact: true })).toBeVisible()
  await rail(page).getByRole('button', { name: /Review/ }).click()
  await expect(page.locator('[data-composer-run]')).toBeDisabled()
  await expect(page.getByRole('list', { name: /^(Your choices|What this test uses)$/ }).getByRole('listitem').filter({ hasText: 'Features' })).toContainText('Not chosen')
  await summary(page).getByRole('button', { name: 'Add a family' }).click()
  await expect(families.locator('[data-family]').first()).toBeFocused()
  await families.locator('[data-family="Momentum"]').click()
  await expect(summary(page).getByText('Ready to run')).toBeVisible({ timeout: 30_000 })
})

test('a family the thesis starts from can be taken off, even when it cannot be picked today', async ({ page }) => {
  await page.goto('/lab/new/money?idea=value&step=features')
  const value = page.locator('[data-families] [data-family="Value"]')
  await expect(value).toHaveAttribute('aria-pressed', 'true')
  const closed = page.locator('[data-family-closed]').filter({ hasText: 'Value' })
  await expect(closed).toHaveCount(0)
  await value.click()
  await expect(value).toHaveCount(0)
  await expect(closed).toBeVisible()
  await expect(page.locator('[data-composer-sentence]').getByRole('button', { name: 'momentum, volatility and liquidity', exact: true })).toBeVisible()
})

test('the allowance sits right above Run test', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await preview(page, 'composer=ok')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await priced(page)
  const spend = summary(page).locator('[data-composer-spend]')
  const allowance = spend.locator('[data-composer-allowance]')
  const run = spend.getByRole('button', { name: 'Run test', exact: true })
  // The key says what is left once this run is paid (Composer0: "38.52 after").
  await expect(allowance).toContainText('after')
  const meterBox = (await allowance.boundingBox())!
  const runBox = (await run.boundingBox())!
  expect(runBox.y).toBeGreaterThanOrEqual(meterBox.y + meterBox.height)
  expect(runBox.y - (meterBox.y + meterBox.height)).toBeLessThan(40)
})

test('a fix on a blocking check runs again and focus lands on the new status', async ({ page }) => {
  await preview(page, 'credits=low')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5'])
  await priced(page)
  const checks = summary(page).getByRole('list', { name: 'Before you run' })
  await expect(checks.getByText('Not enough credit')).toBeVisible()
  await expect(checks.getByRole('img', { name: 'Blocks the run' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
  await checks.getByRole('button', { name: 'Switch to Quick' }).click()
  await expect(page.locator('[data-composer-status]')).toBeFocused()
  await rail(page).getByRole('button', { name: /Review/ }).click()
  await expect(page.getByRole('radio', { name: 'Quick' })).toBeChecked()
})

test('Check depth: three level cards with their served price, and the checks each level runs in the board\'s words', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await preview(page, 'role=investor')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5'])
  await priced(page)
  await rail(page).getByRole('button', { name: /Review/ }).click()
  await expect(page.getByRole('heading', { name: 'How careful' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Extra checks' })).toHaveCount(0)

  const checks = checksSection(page)
  const levels = checks.getByRole('radiogroup', { name: 'Check depth' })
  await expect(levels.getByRole('radio')).toHaveText([/Quick.*Claims only/, /Standard.*Adds 5 stress tests/, /Thorough.*Adds 1 stress test and shuffled answers/])
  await expect(levels.getByRole('radio', { name: /Standard/ })).toHaveAttribute('aria-checked', 'true')
  await expect(levels.locator('[data-level-price]')).toHaveCount(3)
  await expect(levels.locator('[data-level="standard"] [data-level-price]')).toHaveText(/^\d/, { timeout: 30_000 })

  // The claim's criteria are the quote's check_policy: each row keeps its threshold in its description.
  const matrix = checks.locator('[data-stress-matrix]')
  await expect(matrix.locator('[data-check="excess_after_costs"] [data-threshold]')).toHaveText(/> 0 points/)
  await expect(matrix.locator('[data-check="deflated_sharpe"] [data-threshold]')).toHaveText(/≥ 0.95 probability/)
  await expect(matrix.locator('[data-check="deflated_sharpe"]')).toContainText('Sharpe after counting tries')
  await expect(checks).toHaveAttribute('data-check-policy', /^2b2b2b2b/)
  // Board words only: no statistics' names, hashes or criteria stamps before a run.
  await expect(checks).not.toContainText(/Deflated Sharpe|content hash|Criteria v/)
  // Policy v2's prediction checks are rows like the others, never Being built (ENG-1058).
  await expect(matrix.locator('[data-being-built]')).toHaveCount(0)
  await expect(matrix.locator('[data-check="calibrated"]')).toContainText('Confidence means what it says')
  await expect(matrix.locator('[data-check="calibrated"] [data-threshold]')).toHaveText(/< 0.05 probability gap/)
  await expect(matrix.locator('[data-check="skill_positive_per_fold"] [data-runs]')).toHaveCount(2)
  await expect(matrix.locator('[data-check="other_seeds_agree"] [data-check-note]')).toHaveText('Forest and SVM only')

  // Standard runs five stress tests and the five claims; Thorough adds other seeds and shuffled answers.
  await expect(matrix.locator('tr[data-check] td[data-chosen] [data-runs]')).toHaveCount(5 + 5)
  await levels.getByRole('radio', { name: /Thorough/ }).click()
  await expect(levels.getByRole('radio', { name: /Thorough/ })).toHaveAttribute('aria-checked', 'true')
  await expect(matrix.locator('tr[data-check] td[data-chosen] [data-runs]')).toHaveCount(5 + 6 + 1)
  await expect(checks).toHaveAttribute('data-check-policy', /^3c3c3c3c/)
  const thorough = await levels.locator('[data-level="thorough"] [data-level-price]').textContent()
  // The chosen level's price is the run's total in This run (Composer0).
  await expect(summary(page).locator('[data-composer-total]')).toContainText(thorough!.replace(/[^\d.]/g, ''))
  await expect(checks).not.toContainText(/Holds|Unclear|Does not hold|Pass|Fail/)
})

test('on Free the Checks section shows the criteria and no price rows', async ({ page }) => {
  await preview(page, 'plan=free')
  await open(page, 'review')
  const checks = checksSection(page)
  await expect(checks.locator('[data-stress-matrix]')).toBeVisible()
  await expect(checks.locator('[data-price-row]')).toHaveCount(0)
  await expect(checks.locator('[data-level-price]')).toHaveCount(0)
  // No quote: the declared fallback (backend policy v2) draws the levels, never Being built (ENG-1058).
  await expect(checks.getByRole('radiogroup', { name: 'Check depth' }).getByRole('radio')).toHaveText([/Claims only/, /Adds 5 stress tests/, /Adds 1 stress test and shuffled answers/])
  await expect(checks.locator('[data-being-built]')).toHaveCount(0)
  await expect(checks.locator('[data-check="skill_above_base_rate"] [data-threshold]')).toHaveText(/> 0 skill score, and above what the best of all trials reaches by chance/)
})

test('an admin has no Register as a candidate, and the old check toggles are gone', async ({ page }) => {
  await preview(page, 'role=admin')
  await open(page, 'review')
  // K increment 0: the backend always refused it; the draft still sends `register_candidate: false`.
  await expect(page.getByLabel('Register the result as a candidate')).toHaveCount(0)
  await expect(page.getByText('Look-ahead check')).toHaveCount(0)
  await expect(page.getByText('Robustness checks')).toHaveCount(0)
})

test('on a Free account the composer works, no price is asked for and Run opens with Pro', async ({ page }) => {
  const quotes: string[] = []
  page.on('request', (request) => { if (request.url().includes('/api/model-lab/quotes')) quotes.push(request.url()) })
  await preview(page, 'plan=free')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await expect(summary(page).getByRole('heading', { name: 'Start runs with Pro' })).toBeVisible()
  await expect(summary(page).getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toHaveCount(0)
  // The prompt sits over a made-up run block: hidden from assistive technology, inert, in a unit no plan uses.
  const picture = summary(page).locator('[data-prompt-overlay] [data-locked-preview]')
  await expect(picture).toHaveAttribute('aria-hidden', 'true')
  await expect(picture).toHaveAttribute('inert', '')
  await expect(picture.locator('[data-run-preview]')).toContainText('lorems')
  await expect(summary(page).locator('[data-prompt-panel][data-surface="overlay"]')).toBeVisible()
  await page.waitForTimeout(800)
  expect(quotes).toEqual([])
})

for (const plan of ['free', 'pro']) {
  test(`while the plan cannot be confirmed, a ${plan} account reads why and is offered no plan for it`, async ({ page }) => {
    await preview(page, `plan=${plan};runs=unconfirmed`)
    await open(page, 'stocks')
    await addStocks(page, ['FXA1', 'FXA2'])
    await priced(page)
    const run = summary(page)
    await expect(run.locator('[data-composer-status="blocked"]')).toHaveText(/1 thing stops this run/)
    await expect(run.getByRole('list', { name: 'Before you run' })).toContainText('Your plan cannot be confirmed')
    await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
    await expect(run.locator('[data-composer-allowance]')).toContainText('Not available now')
    await expect(run.getByText('Start runs with Pro')).toHaveCount(0)
    await expect(run.getByRole('link', { name: 'See plans' })).toHaveCount(0)
  })
}

test('what stops a run is counted, whatever it is', async ({ page }) => {
  await preview(page, 'runs=unconfirmed')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1'])
  await priced(page)
  await expect(summary(page).locator('[data-composer-status="blocked"]')).toHaveText(/2 things stop this run/)
})

test('a refusal with a wait keeps Try again off and counts down, and a retry keeps focus on Run', async ({ page }) => {
  // Two refusals and their waits on the fake clock, plus the price: longer than the default.
  test.setTimeout(90_000)
  await page.clock.install()
  await preview(page, 'composer=refuse-unavailable')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5'])
  await priced(page)
  const run = page.getByRole('button', { name: 'Run test', exact: true })
  await run.click()
  const dialog = page.getByRole('dialog', { name: 'The run couldn’t start' })
  await expect(dialog).toBeVisible()
  // The fixture refuses with Retry-After: 30.
  const retry = dialog.getByRole('button', { name: 'Try again' })
  await expect(retry).toBeFocused()
  await expect(retry).toHaveAttribute('aria-disabled', 'true')
  await expect(retry).toContainText('0:30')
  // The live region is there from the start and says nothing while the wait runs.
  const waitOver = dialog.getByRole('status')
  await expect(waitOver).toHaveCount(1)
  await expect(waitOver).toHaveText('')
  await page.clock.runFor(10_000)
  await expect(retry).toContainText('0:20')
  await expect(waitOver).toHaveText('')
  // Pressed during the wait it does nothing (forced: Playwright would otherwise wait for it to turn on).
  await retry.click({ force: true })
  await expect(dialog).toBeVisible()
  await expect(retry).toContainText('0:20')
  await page.clock.runFor(21_000)
  await expect(retry).not.toHaveAttribute('aria-disabled', 'true')
  await expect(retry).toHaveText('Try again')
  // The end of the wait is announced once, and focus stays where it was.
  await expect(waitOver).toHaveText('You can try again now.')
  await expect(retry).toBeFocused()

  // The retry is sent while focus stays on Run, which reads Starting… until the answer.
  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/model-lab/runs', async (route) => {
    await held
    await route.continue()
  })
  await retry.click()
  const starting = page.getByRole('button', { name: 'Starting…' })
  await expect(starting).toBeFocused()
  await expect(starting).toHaveAttribute('aria-disabled', 'true')
  release()
  await expect(dialog).toBeVisible()
  await expect(retry).toBeFocused()
  await page.unroute('**/api/model-lab/runs')

  // Closed during the wait, the dialog hands focus to Run, which waits it out too.
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  const waitingRun = page.getByRole('button', { name: 'Run test', exact: true })
  await expect(waitingRun).toBeFocused()
  await expect(waitingRun).toHaveAttribute('aria-disabled', 'true')
  await expect(waitingRun).toContainText(/· 0:[0-3]\d$/)
  const sent: string[] = []
  page.on('request', (request) => { if (request.url().includes('/api/model-lab/runs') && request.method() === 'POST') sent.push(request.url()) })
  await waitingRun.click({ force: true })
  await expect(dialog).toBeHidden()
  expect(sent).toEqual([])
  await page.clock.runFor(31_000)
  await expect(waitingRun).not.toHaveAttribute('aria-disabled', 'true')
})

test('a price that fails is an inline error with a retry, and Run stays off', async ({ page }) => {
  await preview(page, 'composer=quote-fail')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await expect(summary(page).getByRole('heading', { name: 'The price didn’t load' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
  await summary(page).getByRole('button', { name: 'Try again' }).click()
  await expect(summary(page).getByRole('heading', { name: 'The price didn’t load' })).toBeVisible({ timeout: 30_000 })
})

test('a draft refused for its own values says which, and its button leads to them, never to a second try', async ({ page }) => {
  await preview(page, 'composer=quote-refused')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await page.getByRole('button', { name: '10 trading days' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: '5 trading days', exact: true }).click()
  await expect(summary(page).getByRole('heading', { name: 'Too many variants' })).toBeVisible({ timeout: 30_000 })
  await expect(summary(page).getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
  await summary(page).getByRole('button', { name: 'Change values' }).click()
  await expect(page.locator('button[data-param-compared]')).toBeFocused()
})

for (const [state, title, action] of [
  ['refuse-quota', 'Not enough allowance left', 'See plans'],
  ['refuse-storage', 'Not enough free storage', 'Open your runs'],
  ['refuse-forbidden', 'Your account can’t start this run', 'Open your plan'],
  ['refuse-unavailable', 'The run couldn’t start', 'Try again'],
] as const) {
  test(`a refused Run (${state}) is a dialog right after Run, and closing it returns to Run`, async ({ page }) => {
    await preview(page, `composer=${state}`)
    await open(page, 'stocks')
    await addStocks(page, ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5'])
    const quotes: string[] = []
    page.on('request', (request) => { if (request.url().includes('/api/model-lab/quotes')) quotes.push(request.url()) })
    await priced(page)
    const run = page.getByRole('button', { name: 'Run test', exact: true })
    await page.waitForTimeout(600)
    const quotesBefore = quotes.length
    await run.click()
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/Nothing was charged/)).toBeVisible()
    await expect(dialog.getByRole(action === 'Try again' ? 'button' : 'link', { name: action })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/lab\/new/)
    if (state === 'refuse-unavailable') {
      await expect(run).toBeFocused()
      return
    }
    // A refusal about the allowance or access prices the run again from fresh data. Run is
    // off until the price is in, so focus lands on Run or on the status it waits for, never lost.
    await expect.poll(() => page.evaluate(() => document.activeElement?.matches('[data-composer-status], button') ?? false)).toBe(true)
    await expect.poll(() => quotes.length, { timeout: 10_000 }).toBeGreaterThan(quotesBefore)
    await expect(run).toBeEnabled()
    // Closed once the new price is in, the dialog hands focus back to Run itself.
    await run.click()
    await expect(dialog).toBeVisible()
    await expect.poll(() => quotes.length, { timeout: 10_000 }).toBeGreaterThan(quotesBefore + 1)
    await expect(run).toBeEnabled()
    await page.keyboard.press('Escape')
    await expect(run).toBeFocused()
  })
}

test('a long list of stocks shows its count, and Remove all returns to the empty prompt', async ({ page }) => {
  await preview(page, 'composer=long-list')
  await open(page, 'stocks')
  const chosen = page.getByRole('list', { name: 'Chosen stocks' }).getByRole('listitem')
  await expect(chosen).toHaveCount(30)
  await expect(page.locator('[data-stock-count]')).toHaveText('30 of 100')
  await page.getByRole('button', { name: 'Remove FXA1' }).click()
  await expect(chosen).toHaveCount(29)
  await expect(page.getByRole('button', { name: 'Remove FXA2' })).toBeFocused()
  await page.getByRole('button', { name: 'Remove all' }).click()
  await expect(page.getByRole('heading', { name: 'No stocks chosen yet' })).toBeVisible()
  await expect(page.getByLabel('Add a stock')).toBeFocused()
})

for (const width of [320, 360, 375]) {
  test(`Your run and its states do not overflow at ${width}px`, async ({ page }) => {
    // Three page loads with typing in one test: the shared dev server can be slow.
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height: 640 })
    for (const state of ['composer=long-list', 'plan=free', 'credits=none']) {
      await preview(page, state)
      await open(page, 'stocks')
      if (state !== 'composer=long-list') await addStocks(page, ['FXA1', 'FXA2'])
      await page.waitForTimeout(600)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, state).toBeLessThanOrEqual(0)
    }
  })
}

test('exact copies: the quote refuses them, the warning names the groups and goes to the compared values (R5 D5)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await preview(page, 'role=investor;composer=duplicates')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await page.getByRole('button', { name: '10 trading days' }).click()
  await page.getByLabel('Compare several values').check()
  await page.getByRole('button', { name: '5 trading days', exact: true }).click()
  await priced(page)
  const panel = summary(page).locator('[data-composer-duplicates]')
  await expect(panel).toHaveAttribute('data-composer-duplicates', 'v001 = v002')
  await expect(panel.getByRole('heading', { name: 'Some tests repeat each other' })).toBeVisible()
  await expect(panel).toContainText('1 of 2 copy another exactly: v001 = v002.')
  // Said once: the copies finding leaves the list, and Run waits.
  await expect(summary(page).getByRole('list', { name: 'Before you run' }).getByText('Some tests repeat each other')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
  await expect(summary(page).locator('[data-composer-variants]')).toHaveText(/variants · \d+ trainings? · \d+ rule sets?/)
  await panel.getByRole('button', { name: 'Change values' }).click()
  // The horizon is compared over two values: its blank in the sentence takes focus.
  await expect(page.locator('button[data-param-compared]')).toBeFocused()
  const sheet = process.env.CONTACT_SHEET_DIR?.trim()
  if (sheet) {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await summary(page).screenshot({ path: `${sheet}/composer-duplicates-${scheme}.png`, animations: 'disabled' })
    }
  }
})

/*
 * FIX-P: on a phone each step fits one screen plus one fold (FV-35, about 1700 px of page
 * content). What a step folds away stays one tap from where it was, and nothing is folded at
 * desktop width.
 */
const frameBottom = (page: Page) =>
  page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))

/*
 * FV-35 in the states that make a step long (round-3 review B3): Pro and Free, the full feature
 * catalogue (BE-40 on), the rich capabilities, and a long list of stocks with its price. The
 * frame's real bottom edge, at 1440 (≤ 1800) and on a phone (≤ 1700).
 */
const LENGTH_STATES = [
  { name: 'Pro', cookie: 'role=investor;plan=pro', priced: false },
  { name: 'Free', cookie: 'role=investor;plan=free', priced: false },
  { name: 'catalogue served', cookie: 'role=investor;catalogue=on', priced: false },
  { name: 'rich capabilities', cookie: 'role=investor;capabilities=rich;composer=long-list', priced: true },
  { name: '30 stocks priced', cookie: 'role=investor;composer=long-list', priced: true },
  // Quote findings (R2-B1): a blocking one with its fix, a note, and both together.
  { name: '30 stocks, low credits', cookie: 'role=investor;composer=long-list;credits=low', priced: true },
  { name: '30 stocks, no credits', cookie: 'role=investor;composer=long-list;credits=none', priced: true },
  { name: '30 stocks, a note (stale prices)', cookie: 'role=investor;composer=long-list;data=stale', priced: true },
  { name: '30 stocks, low credits and a note', cookie: 'role=investor;composer=long-list;credits=low;data=stale', priced: true },
] as const

for (const { qa, steps } of PREPARED_TESTS) for (const state of LENGTH_STATES) {
  for (const { width, limit } of [{ width: 1440, limit: 1800 }, { width: 390, limit: 1700 }]) {
    test(`${qa === 'open' ? 'Review with prepared tests open' : 'every step'} ends by ${limit} px at ${width}: ${state.name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
      await preview(page, `qa=${qa};${state.cookie}`)
      for (const step of steps) {
        await open(page, step)
        await expect(page.locator('[data-composer-step]')).toHaveAttribute('data-composer-step', step)
        if (state.priced) await priced(page)
        // The Rules chart reads the last run after the step opens: measure what it draws, not the skeleton.
        if (step === 'rules') await expect(page.locator('[data-rules-chart="loading"]')).toHaveCount(0)
        expect(await frameBottom(page), `${step}`).toBeLessThanOrEqual(limit)
      }
    })
  }
}

test('ENG-890: a setting of another job is not drawn on Target, not even as Off for this setup', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'target')
  // Beat a benchmark: the target gain and the stop-loss belong to Gains before it loses (served applies_when names only the job).
  for (const id of ['gain', 'loss']) await expect(page.locator(`[data-param="${id}"]`)).toHaveCount(0)
  await rail(page).getByRole('button', { name: /Job/ }).click()
  await page.getByRole('list', { name: 'Jobs' }).locator('[data-job="barrier"]').click()
  await rail(page).getByRole('button', { name: /Target/ }).click()
  await expect(page.locator('[data-off-for-setup] [data-param="gain"]')).toHaveCount(0)
  await expect(page.locator('[data-setting-row="gain"]')).toBeVisible()
})

test('ENG-890 U3: Beats by at least is the served margin in its slot, only when the benchmark sets the hit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'target')
  const slot = page.locator('[data-board-element="composer-target.beats-by"]')
  await expect(slot.locator('[data-param="margin"]')).toBeVisible()
  await expect(slot.locator('[data-being-built]')).toHaveCount(0)
  await expect(page.locator('[data-param="margin"]')).toHaveCount(1)
  // Go up: the benchmark only judges, so the margin is not drawn at all (not Being built, not Off).
  await rail(page).getByRole('button', { name: /Job/ }).click()
  await page.getByRole('list', { name: 'Jobs' }).locator('[data-job="rise"]').click()
  await rail(page).getByRole('button', { name: /Target/ }).click()
  await expect(page.locator('[data-official-comparison]')).toBeVisible()
  await expect(page.locator('[data-param="margin"]')).toHaveCount(0)
  await expect(page.locator('[data-board-element="composer-target.beats-by"]')).toHaveCount(0)
})

/**
 * ENG-833 / ENG-890 U4: "A ticker" is one of the benchmark cards, and its symbol (served
 * `benchmark_symbol`) is picked inside it. No quote is asked until a symbol is picked; then the
 * draft sends `bench: ticker` with the symbol, and the quote prices it.
 */
test('ENG-833: picking a ticker as the benchmark sends it with its symbol, and the quote answers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const bodies = quoteBodies(page)
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await priced(page)
  await rail(page).getByRole('button', { name: /Target/ }).click()
  const block = page.locator('[data-benchmark-role]')
  // One card per served setting: no separate "Any ticker" card, no symbol row until "A ticker" is chosen.
  await expect(page.locator('[data-bench-card="any-ticker"]')).toHaveCount(0)
  await expect(page.locator('[data-param="benchmark_symbol"]')).toHaveCount(0)
  await expect(block.locator('[data-option="ticker"]')).toBeEnabled()
  await block.locator('[data-option="ticker"]').click()
  const symbol = block.locator('[data-option-child="ticker"] [data-param="benchmark_symbol"]')
  await expect(symbol).toBeVisible()
  await expect(page.locator('[data-param="benchmark_symbol"]')).toHaveCount(1)
  // No symbol yet: an empty inline panel asks for one, and nothing is priced.
  await expect(symbol.getByText('No ticker picked yet')).toBeVisible()
  await expect(page.locator('[data-composer-status="symbol-needed"]').first()).toBeVisible()
  await expect(summary(page).getByRole('button', { name: 'Run test', exact: true })).toBeDisabled()
  const answered = page.waitForResponse((r) => r.url().includes('/api/model-lab/quotes') && (r.request().postData() ?? '').includes('"benchmarkSymbol":"FXA3"'))
  await symbol.getByLabel('Search ticker').fill('FXA3')
  await symbol.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  expect((await answered).status()).toBe(200)
  const last = bodies[bodies.length - 1]
  expect([(last.values as Record<string, unknown>).bench, last.benchmarkSymbol]).toEqual([['ticker'], 'FXA3'])
  await priced(page)
  await expect(block.locator('[data-option="ticker"]')).toContainText('FXA3')
  // No quote ever went out with the ticker and no symbol.
  expect(bodies.filter((b) => (b.values as Record<string, unknown>).bench?.toString() === 'ticker').every((b) => b.benchmarkSymbol === 'FXA3')).toBe(true)
})

test('ENG-890 U3: Window is a served choice among the testing fields, drawn once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'model')
  const step = page.locator('[data-composer-step="model"]')
  await expect(step.locator('[data-testing-fields] [data-param="window"]')).toBeVisible()
  await expect(step.locator('[data-param="window"]')).toHaveCount(1)
  await expect(step.locator('[data-testing-fields] [data-being-built]')).toHaveCount(0)
})

test('ENG-890: the benchmark block follows the served benchmark_role', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'target')
  // Beat a benchmark (defines_target): inside What is a hit, as "Beat".
  const beat = page.locator('[data-benchmark-role="defines_target"]')
  await expect(beat).toContainText('Beat')
  await expect(beat).toContainText('Sets what counts as a hit.')
  await expect(page.getByText('Judge against')).toHaveCount(0)
  for (const [job, role] of [['rise', 'judges'], ['barrier', 'judges']] as const) {
    await rail(page).getByRole('button', { name: /Job/ }).click()
    await page.getByRole('list', { name: 'Jobs' }).locator(`[data-job="${job}"]`).click()
    await rail(page).getByRole('button', { name: /Target/ }).click()
    // One closed line that names what will be sent (ENG-1724); the list opens from it.
    const line = page.locator('[data-official-comparison]')
    await expect(line).toContainText('Official comparison: SPY')
    await expect(line).toContainText('You can look at others when the test is done, free.')
    const block = page.locator(`[data-benchmark-role="${role}"]`)
    await expect(block).toHaveCount(0)
    await line.getByRole('button', { name: 'Change the official comparison' }).press('Enter')
    await expect(block).toContainText('The checks use this one.')
    await expect(block.locator('[data-option="cash"]')).toContainText('Nothing')
    await expect(page.locator('[data-benchmark-role="defines_target"]')).toHaveCount(0)
  }
})

test('Model draws one card per served model, with its tag, its served facts and the price of one variant', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'model')
  const cards = page.locator('[data-board-element="composer-model.model-cards"]')
  await expect(cards.locator('[data-model-card]')).toHaveCount(6)
  const gbm = cards.locator('[data-option="gbm"]')
  await expect(gbm).toHaveAttribute('aria-pressed', 'true')
  await expect(gbm).toContainText('Gradient boosting')
  await expect(gbm).toContainText('Available')
  // ENG-892: what it does and the flexibility from the capabilities, the price from the quote's per_model.
  await expect(gbm.locator('[data-model-fact="what"]')).toContainText('Adds small trees')
  await expect(gbm.getByRole('img', { name: 'Flexibility 5 of 5' })).toBeVisible()
  await expect(cards.locator('[data-being-built]')).toHaveCount(0)
  // No stocks yet, so no quote: the price says so in place, never 0.
  await expect(gbm.locator('[data-model-missing="Price a variant"]')).toContainText('Not calculated')
  await rail(page).getByRole('button', { name: /Stocks/ }).click()
  await addStocks(page, ['FXA1', 'FXA2'])
  await priced(page)
  await rail(page).getByRole('button', { name: /Model/ }).click()
  await expect(gbm.locator('[data-model-price]')).toContainText(/\d coins? a variant/)
  await cards.locator('[data-option="forest"]').click()
  await expect(cards.locator('[data-option="forest"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(rail(page)).toContainText('Forest')
})

test('Rules keep the rules on confidence and the Positions group open, in the boards\' words', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'rules')
  const step = page.locator('[data-composer-step="rules"]')
  for (const label of ['Buy at', 'Sell below', 'Smooth over', 'Hold at least', 'Wait after selling', 'If the model fades']) {
    await expect(step.getByRole('heading', { name: label, exact: true })).toBeVisible()
  }
  const positions = step.locator('[data-board-element="composer-rules.positions"]')
  await expect(positions.getByRole('heading', { name: 'Positions' })).toBeVisible()
  for (const label of ['Direction', 'Size', 'Portfolio', 'Split money', 'Maximum gross exposure', 'Market condition']) {
    await expect(positions.getByRole('heading', { name: label, exact: true })).toBeVisible()
  }
  // ENG-890 U3: Direction and Portfolio are served choices in their slots, each drawn once.
  await expect(positions.locator('[data-being-built]')).toHaveCount(0)
  for (const id of ['direction', 'portfolio']) await expect(step.locator(`[data-param="${id}"]`)).toHaveCount(1)
  const direction = positions.locator('[data-position-slot="direction"]')
  await expect(direction.locator('[data-option="long_only"]')).toHaveAttribute('aria-pressed', 'true')
  // Long and short stays disabled with its served tag and reason.
  const short = direction.locator('[data-option="long_short"]')
  await expect(short).toBeDisabled()
  await expect(short).toContainText('Not yet')
  await expect(short).toContainText('Long and short is built, but not open yet.')
  await expect(step.locator('[data-every-setting] [data-param="direction"], [data-every-setting] [data-param="portfolio"], [data-every-setting] [data-param="topn"]')).toHaveCount(0)
  await expect(positions.getByRole('radiogroup', { name: 'Position size' }).getByRole('radio', { name: 'Same each time' })).toBeChecked()
  // A number drawn as a box takes a typed value.
  const smooth = step.locator('[data-param="smooth"] [data-value-box-input]')
  await smooth.fill('7')
  await smooth.press('Enter')
  await expect(smooth).toHaveValue('7')
})

test('Review: Run test is the step\'s own action, and This run keeps Save draft', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await rail(page).getByRole('button', { name: /Review/ }).click()
  await expect(page).toHaveURL(/step=review/)
  const nav = page.locator('[data-composer-step="review"]').getByRole('navigation', { name: 'Step' })
  await expect(nav.getByRole('button', { name: 'Run test', exact: true })).toBeVisible()
  await expect(summary(page).getByRole('button', { name: 'Run test', exact: true })).toHaveCount(0)
  await expect(summary(page).locator('[data-composer-save-draft]')).toBeVisible()
  const context = page.locator('[data-board-element="composer-review.run-context"]')
  await expect(context).toContainText(/this run makes \d+/, { timeout: 30_000 })
  // A new thesis has tried nothing yet and lands as run 1: both are known, nothing is Being built (ENG-890).
  await expect(context).toContainText('This thesis is new; this run makes')
  await expect(context).toContainText('Lands in a new thesis as run 1.')
  await expect(context).toHaveAttribute('data-run-context', 'served')
  await expect(context.locator('[data-being-built]')).toHaveCount(0)
  await rail(page).getByRole('button', { name: /Rules/ }).click()
  await expect(summary(page).getByRole('button', { name: 'Run test', exact: true })).toBeVisible()
})

test('on a phone the folded settings and Your run open in place; at desktop nothing is folded', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'rules')
  // The settings' own "Show N more" (the chart above them folds behind its own).
  const more = page.locator('[data-composer-step] [data-phone-more]:not([data-board-more])').first()
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('[data-setting-row]').nth(1)).toBeHidden()
  await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  await expect(more).toBeFocused()
  await expect(page.locator('[data-setting-row]').nth(1)).toBeVisible()
  // Your run: the size and the allowance open from Details; Start run is always in view.
  const details = summary(page).locator('[data-composer-run-toggle]')
  await expect(summary(page).locator('[data-run-size]')).toBeHidden()
  await expect(summary(page).getByRole('button', { name: 'Run test', exact: true })).toBeVisible()
  await details.click()
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await expect(summary(page).locator('[data-run-size]')).toBeVisible()

  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'rules')
  await expect(page.locator('[data-phone-more]').first()).toBeHidden()
  await expect(summary(page).locator('[data-composer-run-toggle]')).toBeHidden()
  // Desktop: the counts stay in This run; the run-size meter is drawn in the Stocks step (Composer2).
  await expect(summary(page).locator('[data-composer-counts]')).toBeVisible()
  await expect(page.locator('[data-setting-row]').nth(1)).toBeVisible()
  await rail(page).getByRole('button', { name: /Stocks/ }).click()
  await expect(page.locator('[data-composer-step="stocks"] [data-run-size]')).toBeVisible()
})

test('Change values opens the step of a compared model setting from Review and focuses it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await preview(page, 'role=investor;composer=duplicates')
  await open(page, 'stocks')
  await addStocks(page, ['FXA1', 'FXA2'])
  await rail(page).getByRole('button', { name: /Model/ }).click()
  const model = page.locator('[data-param="model"]')
  await model.getByRole('button', { name: '+ Try several' }).click()
  await model.locator('[data-option="ridge"]').click()
  await rail(page).getByRole('button', { name: /Review/ }).click()
  await expect(page).toHaveURL(/step=review/)
  await priced(page)
  const panel = summary(page).locator('[data-composer-duplicates]')
  await panel.getByRole('button', { name: 'Change values' }).click()
  await expect(page).toHaveURL(/step=model/)
  await expect(page.locator('[data-param-compared] button').first()).toBeFocused()
})

/*
 * BE-41 "Test again" reuses every setting of the run (FV-37). The page reads the run's draft on
 * the server; the quote the composer asks for must be that draft, key for key: nothing added,
 * nothing changed. The served draft is read here through the same fixture source and reader.
 */
async function againId(page: Page): Promise<string> {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Recent strong performers among my quality stocks/ }).first().click()
  const href = await page.getByRole('link', { name: 'Test again' }).first().getAttribute('href')
  const id = new URL(href!, BASE).searchParams.get('again')
  expect(id).toMatch(/^[0-9a-f-]{36}$/)
  return id!
}

async function servedDraft(state: string, id: string): Promise<Record<string, unknown>> {
  const read = await new FixtureSource(parseFixtureState(state)).runSettings(id)
  if (read.outcome !== 'ready') throw new Error(`run ${id} is not ready to test again`)
  return JSON.parse(JSON.stringify(read.draft)) as Record<string, unknown>
}

function quoteBodies(page: Page): Record<string, unknown>[] {
  const bodies: Record<string, unknown>[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/model-lab/quotes')) bodies.push(request.postDataJSON() as Record<string, unknown>)
  })
  return bodies
}

for (const [name, state, hyper] of [
  ['a run without model settings sends none', 'role=investor', false],
  ['a run with its own model settings sends them unchanged', 'role=investor;composer=again-hyper', true],
] as const) {
  test(`Test again: ${name}, and every other key as served`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await preview(page, state)
    const id = await againId(page)
    const bodies = quoteBodies(page)
    await page.goto(`/lab/new/money?again=${id}&step=model`)
    await expect(page.getByRole('heading', { name: 'Test again', level: 1 })).toBeVisible()
    await priced(page)
    const served = await servedDraft(state, id)
    expect(bodies.length).toBeGreaterThan(0)
    // The level quotes differ only in their level; every key and value is otherwise the run's.
    for (const body of bodies) expect({ ...body, rigor: served.rigor }).toEqual(served)
    expect(bodies.some((b) => b.rigor === served.rigor)).toBe(true)
    if (hyper) {
      expect(served.hyper).toEqual({ catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [4] } })
      await expect(page.locator('[data-model-as-run="own"]')).toContainText('As this run')
    } else {
      expect('hyper' in served).toBe(false)
      await expect(page.locator('[data-model-as-run="none"]')).toContainText('no preset')
    }
    await expect(page.locator('[data-again-held]')).toHaveCount(0)
    // Tabbing through the setting boxes is not an edit: nothing is re-sent with settings the run never had.
    const boxes = page.locator('[data-composer-step="model"] input[data-hyper-value]')
    const count = await boxes.count()
    for (let i = 0; i < count; i++) {
      await boxes.nth(i).focus()
      await boxes.nth(i).blur()
    }
    await page.getByRole('button', { name: /Run test/ }).first().focus()
    await expect(page.locator('[data-again-held]')).toHaveCount(0)
    for (const body of bodies) expect({ ...body, rigor: served.rigor }).toEqual(served)
  })
}

test('Test again: a run whose settings list was not read sends its own settings unchanged, never held', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = 'role=investor;composer=again-hyper;settings=absent'
  await preview(page, state)
  const id = await againId(page)
  const bodies = quoteBodies(page)
  await page.goto(`/lab/new/money?again=${id}&step=model`)
  await expect(page.getByRole('heading', { name: 'Test again', level: 1 })).toBeVisible()
  await priced(page)
  await expect(page.locator('[data-again-held]')).toHaveCount(0)
  await expect(summary(page).locator('[data-composer-status="settings-held"]')).toHaveCount(0)
  await expect(page.locator('[data-model-as-run="unread"]')).toContainText('sent back unchanged')
  const served = await servedDraft(state, id)
  expect(served.hyper).toEqual({ catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [4] } })
  expect(bodies.length).toBeGreaterThan(0)
  for (const body of bodies) expect({ ...body, rigor: served.rigor }).toEqual(served)
  await expect(page.getByRole('button', { name: 'Run test', exact: true })).toBeEnabled()
})

for (const name of ['Test again', 'Edit thesis']) {
  test(`${name} on the thesis page prices the run's own settings, not the defaults`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await preview(page, 'role=investor')
    // The newest run of this thesis compared three models, three confidences and three horizons.
    const id = await againId(page)
    const served = await servedDraft('role=investor', id)
    expect((served.values as Record<string, unknown[]>).conf).toEqual([50, 55, 60])
    const bodies = quoteBodies(page)
    await page.getByRole('link', { name, exact: true }).first().click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page.locator('[data-composer-defaults]')).toHaveCount(0)
    await priced(page)
    expect(bodies.length).toBeGreaterThan(0)
    for (const body of bodies) expect({ ...body, rigor: served.rigor }).toEqual(served)
  })
}

test('Change run on a failed run opens the composer on what that run asked for', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await preview(page, 'role=investor;run=fail')
  const id = await againId(page)
  await page.goto(`/lab/new/money?again=${id}&step=review`)
  await priced(page)
  // One setting changed before the run: only the failed run has it.
  await page.locator('[data-composer-step="review"]').getByRole('radio', { name: /Quick/ }).first().click()
  await priced(page)
  const sent = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/api/model-lab/runs'))
  await page.getByRole('button', { name: 'Run test', exact: true }).click()
  const failed = (await sent).postDataJSON() as Record<string, unknown>
  expect(failed.rigor).toBe('quick')
  await expect(page.getByRole('link', { name: 'Change run' })).toBeVisible({ timeout: 60_000 })
  const bodies = quoteBodies(page)
  await page.getByRole('link', { name: 'Change run' }).click()
  await expect(page.getByRole('heading', { name: 'Test again', level: 1 })).toBeVisible()
  await priced(page)
  expect(bodies.some((body) => JSON.stringify(body) === JSON.stringify(failed))).toBe(true)
})

test('Test again: a run the platform will not repeat (409) opens on the default settings and says so', async ({ page }) => {
  await preview(page, 'role=investor')
  const id = await againId(page)
  await preview(page, 'role=investor;composer=again-refused')
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`/lab/new/money?again=${id}`)
    const notice = page.locator('[data-composer-defaults="unread"]')
    await expect(notice).toContainText('These are the default settings')
    await expect(notice.getByRole('link', { name: 'Open the run' })).toHaveAttribute('href', `/lab/runs/${id}`)
    await expect(page.locator('[data-composer-step]')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBeLessThanOrEqual(0)
  }
})

/** A signal test and the thesis it started have no strategy: every way in says so, and no strategy form opens in its place. */
test('a signal test and its thesis open no strategy form, and say why', async ({ page }) => {
  await preview(page, 'role=investor')
  const [run, thesis] = [fixtureId('test:signal-1'), fixtureId('thesis:signal')]
  await page.goto(`/lab/theses/${thesis}`)
  const again = await page.getByRole('link', { name: 'Test again', exact: true }).first().getAttribute('href')
  const edit = await page.getByRole('link', { name: 'Edit thesis', exact: true }).first().getAttribute('href')
  for (const [href, title] of [[again!, 'Test again'], [edit!, 'Edit thesis'], [`/lab/new/money?again=${run}`, 'Test again']]) {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(href)
      const where = `${href} at ${width}px`
      await expect(page.getByRole('heading', { name: title, level: 1 }), where).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Signal tests can’t open here' }), where).toBeVisible()
      await expect(page.getByRole('link', { name: 'Open the thesis' }), where).toHaveAttribute('href', `/lab/theses/${thesis}`)
      await expect(page.locator('[data-composer-step], [data-composer-defaults]'), where).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBeLessThanOrEqual(0)
    }
  }
})

test('a thesis with no run opens on the default settings and says so; a new thesis says nothing', async ({ page }) => {
  await preview(page, 'role=investor')
  const id = await thesisId(page)
  await preview(page, 'role=investor;thesis=new')
  await page.goto(`/lab/theses/${id}`)
  await page.getByRole('link', { name: 'Test thesis' }).first().click()
  const notice = page.locator('[data-composer-defaults="no-run"]')
  await expect(notice).toContainText('These are the default settings')
  await expect(notice.getByRole('link', { name: 'Open the thesis' })).toHaveAttribute('href', `/lab/theses/${id}`)
  await open(page, 'stocks')
  await expect(page.locator('[data-composer-defaults]')).toHaveCount(0)
})

for (const plan of ['pro', 'free'] as const) {
  test(`Review on ${plan}: the luck rows run, and the Locked · plan line says their results show on the internal plan only`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await preview(page, `role=investor;plan=${plan}`)
    await open(page, 'review')
    const checks = checksSection(page)
    const line = checks.locator('[data-check-locked]')
    await expect(line).toBeVisible()
    await expect(line).toContainText('Locked · plan')
    await expect(line).toContainText('Statistics results show on the internal plan only.')
    await expect(checks.locator('[data-check="sharpe_above_chance"]')).toHaveAttribute('data-check-locked-row', '')
    await expect(checks.locator('[data-check="sharpe_above_chance"] [data-locked]').first()).toHaveAttribute('aria-label', 'Runs; results locked to plan')
    await expect(checks.locator('[data-check="excess_after_costs"]')).not.toHaveAttribute('data-check-locked-row', '')
  })
}

test('Review on the internal plan: no Locked · plan line and no locked rows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await preview(page, 'role=investor;plan=internal')
  await open(page, 'review')
  const checks = checksSection(page)
  await expect(checks.locator('[data-check="sharpe_above_chance"]')).toBeVisible()
  await expect(checks.locator('[data-check-locked]')).toHaveCount(0)
  await expect(checks.locator('[data-check-locked-row]')).toHaveCount(0)
})

test('the horizon picks one value on a segmented control, and several as toggles under Try several', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'target')
  const row = page.locator('[data-setting-row="horizon"]')
  const single = row.getByRole('radiogroup', { name: /quick values/ })
  await expect(single.getByRole('radio', { name: '10' })).toHaveAttribute('aria-checked', 'true')
  await row.getByRole('button', { name: /Try several/ }).click()
  await expect(row.getByRole('radiogroup')).toHaveCount(0)
  const several = row.getByRole('group', { name: /quick values/ })
  await expect(several.getByRole('button', { name: '10' })).toHaveAttribute('aria-pressed', 'true')
  await several.getByRole('button', { name: '21' }).click()
  await expect(several.getByRole('button', { name: '21' })).toHaveAttribute('aria-pressed', 'true')
  await expect(several.getByRole('button', { name: '10' })).toHaveAttribute('aria-pressed', 'true')
  await several.getByRole('button', { name: '10' }).click()
  await expect(several.getByRole('button', { name: '10' })).toHaveAttribute('aria-pressed', 'false')
})

/*
 * ENG-367: for a thesis that has runs, the Review's run context reads the thesis's served
 * `context`: the variants it has tried (locked by plan on Free), the run number this run takes
 * and the last run's result. Nothing is counted in the browser.
 */
async function thesisId(page: Page, name: RegExp = /Recent strong performers among my quality stocks/): Promise<string> {
  await page.goto('/lab')
  const href = await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name }).first().getAttribute('href')
  const id = href!.split('/').pop()!.split('?')[0]
  expect(id).toMatch(/^[0-9a-f-]{36}$/)
  return id
}

for (const [plan, tried] of [['pro', 'value'], ['free', 'locked']] as const) {
  test(`Review on a thesis with runs (${plan}): the run context reads the thesis's served context`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await preview(page, `role=investor;plan=${plan}`)
    const id = await thesisId(page)
    await page.goto(`/lab/new/money?thesis=${id}&step=review`)
    const context = page.locator('[data-board-element="composer-review.run-context"]')
    await expect(context).toHaveAttribute('data-run-context', 'served', { timeout: 30_000 })
    // The board names the thesis by its served title.
    await expect(context.locator('[data-context-thesis]')).toContainText('Recent strong performers')
    await expect(context).toContainText(/as run\s*\d+\./)
    await expect(context.locator('[data-context-value="Next run number"]')).toHaveText(/^\d+$/)
    await expect(context.locator('[data-context-value="Last run"]')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/)
    if (tried === 'value') {
      await expect(context.locator('[data-context-value="Variants tried before"]')).toHaveText(/^\d+$/)
    } else {
      await expect(context.locator('[data-context-missing="Variants tried before"] [data-missing-value]')).toHaveAttribute('data-reason', 'Locked · plan')
    }
    await expect(context.locator('[data-being-built]')).toHaveCount(0)
  })
}

// The last run's result is that run's, so its benchmark is not the one now chosen in the composer.
test('Review: changing the benchmark does not relabel the last run\'s result', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await preview(page, 'role=investor')
  const id = await thesisId(page, /Quiet, low-volatility/)
  await page.goto(`/lab/new/money?thesis=${id}&step=review`)
  const result = page.locator('[data-board-element="composer-review.run-context"] [data-context-value="Last run result"]')
  await expect(result).toHaveText(/^[+−]\d+\.\d% vs benchmark [+−]\d+\.\d%$/, { timeout: 30_000 })
  const before = await result.textContent()
  await page.getByRole('button', { name: 'SPY', exact: true }).click()
  await page.getByRole('button', { name: /QQQ/ }).first().click()
  await expect(page.getByRole('button', { name: 'QQQ', exact: true })).toBeVisible()
  await expect(result).toHaveText(before!)
  await expect(result).not.toContainText(/QQQ|SPY/)
})
