import { expect, test, type Page, type TestInfo } from './fixtures/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'
import { randomBytes } from 'node:crypto'
import { qaqLastYear, tickerFinancialStatementsFixture } from './fixtures/ticker-page.mjs'
import { windowStart, type HistoryTier } from '../lib/statement-period'
import { hydrated } from './fixtures/hydrated'

/**
 * Fundamentals by year and by quarter (docs/design/quarterly-view-spec.md) on fixture tickers:
 * QAQP has fifteen fiscal years with quarters, QAF reports years only. The plan window is the
 * backend's cut on `period_end`; the fixture backend applies it per ticker when asked
 * (`POST /__qa/statement-window`). QAQP is QAQ for this spec alone, so other specs keep their full
 * history and are not counted among its reads.
 */
test.use({ hasTouch: true })
// One worker, in order: the locked cases cut QAQP's history on the shared fixture backend.
test.describe.configure({ mode: 'default', timeout: 120_000 })

const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`
// QAQP's years move with the clock (fixture), so the plan cut always leaves its recent quarters.
const LAST = qaqLastYear()

async function statementWindow(ticker: string, years: number, signedInYears = 0, extra = '') {
  const response = await fetch(`${stub}/__qa/statement-window?ticker=${ticker}&years=${years}&signedInYears=${signedInYears}${extra}`, { method: 'POST' })
  expect(response.ok).toBe(true)
}

async function overflow(page: Page) {
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(size.scroll).toBeLessThanOrEqual(size.width + 1)
}

async function capture(page: Page, info: TestInfo, name: string, locator = '#revenue') {
  await page.locator(locator).screenshot({ path: info.outputPath(`${name}.png`) })
}

function consoleErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

/**
 * The first QAQP quarter the reader's plan opens, worked out from the fixture and the one
 * plan-window definition at today's date, so the lock checks hold on any date the fixture
 * still reaches.
 */
function firstPlanQuarter(tier: HistoryTier): string {
  const today = new Date().toISOString().slice(0, 10)
  const start = windowStart(tier, today) as string
  const read = tickerFinancialStatementsFixture as unknown as (ticker: string, statement: string, period: string) => { rows: Array<{ periodEnd: string; fiscalYear: number; fiscalQuarter: string }> }
  const rows = read('QAQP', 'income_statement', 'quarterly').rows
    .filter((row) => row.periodEnd >= start).sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))
  expect(rows.length, `QAQP's fixture quarters end before the ${tier} window (${start}); move its years forward`).toBeGreaterThan(4)
  return `${rows[0].fiscalQuarter} FY${rows[0].fiscalYear}`
}

// Whatever an earlier run left on the fixture backend, start from QAQP's full history.
test.beforeAll(async () => { await statementWindow('QAQP', 0) })

const periods = (page: Page) => page.getByRole('radiogroup', { name: 'Statement periods for the whole page' })

for (const first of ['period', 'currency'] as const) test(`quarters and a currency chosen right after one another are both kept, the ${first} first`, async ({ page }) => {
  await page.goto('/stocks/QAQP/fundamentals')
  await hydrated(page)
  const quarters = () => periods(page).getByRole('radio', { name: 'Quarters', exact: true }).click()
  const euros = async () => {
    await page.getByRole('button', { name: /^Listings and currency/ }).filter({ visible: true }).click()
    await page.getByRole('dialog', { name: 'Listings and currency' }).locator('[data-currency-option="EUR"]').click()
  }
  let send = () => {}
  const held = new Promise<void>((resolve) => { send = resolve }), of = (address: string) => new URL(address).pathname === '/stocks/QAQP/fundamentals' && new URL(address).searchParams.has(first)
  await page.route((url) => of(url.href), async (route) => { await held; await route.continue().catch(() => undefined) })
  const asked = page.waitForRequest((request) => of(request.url()))
  await (first === 'period' ? quarters : euros)()
  await asked
  await (first === 'period' ? euros : quarters)()
  await expect(periods(page).getByRole('radio', { name: 'Quarters', exact: true }), 'shown as chosen').toBeChecked()
  send()
  await expect(page).toHaveURL((url) => url.searchParams.get('period') === 'quarters' && url.searchParams.get('currency') === 'EUR', { timeout: 15_000 })
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal quarter')
  await expect(page.locator('[data-display-currency="EUR"]').first()).toBeAttached()
})

test('Years is the default: split-year bars, the Growth block and free cash flow by year', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAQP/fundamentals')
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal year')
  await expect(periods(page).getByRole('radio', { name: 'Years', exact: true })).toBeChecked()
  // No unit switch on Revenue; growth is its own block.
  await expect(page.getByRole('radiogroup', { name: 'Revenue in' })).toHaveCount(0)
  const revenue = page.locator('#revenue')
  await expect(revenue.locator('[data-split-years]')).toBeVisible()
  const growth = revenue.locator('[data-block="growth"]')
  await expect(growth).toContainText(`in fiscal ${LAST}`)
  // Served inflation (ENG-397): the served after-inflation figure and pace word in the header,
  // a names-only legend, a tick on every adjusted bar.
  await expect(growth).toContainText(/[+-]\d+\.\d% after inflation/)
  await expect(growth.locator('[data-word]')).toHaveText('Growing slower')
  await expect(growth.locator('[data-growth-variant="wide"] [data-key] > [class*="long"]')).toHaveText(['Up to inflation', 'Above inflation', 'Below inflation'])
  await expect(growth.locator('[data-growth-variant="wide"] line[class*="inflationTick"]')).toHaveCount(14)
  await expect(growth.getByRole('figure', { name: /^Revenue growth on the year before, .*split at each year's inflation$/ })).toBeVisible()
  await expect(growth.getByRole('tooltip')).toHaveText(/^Inflation compares average consumer prices/)
  // A year below inflation: the served after-inflation figure, in red; its gap is hatched.
  const wideGrowth = growth.locator('[data-growth-variant="wide"]')
  await wideGrowth.locator('rect[class*="pickSlot"]').nth(9).hover()
  const growthTag = wideGrowth.locator('[data-pointer-tag]')
  await expect(growthTag).toContainText(`FY${LAST - 5}`)
  await expect(growthTag).toContainText('Inflation 1.2%')
  await expect(growthTag.locator('[data-tone="down"]')).toContainText(/^After inflation -\d+\.\d%$/)
  await expect(wideGrowth.locator('rect[data-part="below"]')).not.toHaveCount(0)
  await capture(page, info, 'growth-below-inflation-desktop', '#revenue [data-block="growth"]')
  await page.mouse.move(0, 0)
  // Hover a worked-out Q4: the same quarter lights in every year; the label names how it was worked out.
  const q4 = revenue.locator(`[data-chart-variant="wide"] [data-split-year="${LAST - 1}"] rect[data-quarter="Q4"]`).first()
  await q4.hover()
  const tag = revenue.locator('[data-chart-variant="wide"] [data-pointer-tag]')
  await expect(tag).toContainText(`Q4 FY${LAST - 1}`)
  await expect(tag).toContainText('the year less Q1 to Q3')
  await expect(tag).toContainText('on a year earlier')
  await expect(revenue.locator('[data-chart-variant="wide"] rect[data-quarter="Q4"][data-state="lit"]')).toHaveCount(15)
  // Free cash flow: one bar per year, the quarters on hover.
  const fcf = page.locator('[data-fcf-view="totals"]')
  await expect(fcf).toBeVisible()
  await fcf.locator('[data-chart-variant="wide"] rect[class*="pickSlot"]').last().hover()
  await expect(fcf.locator(`[data-chart-variant="wide"] [data-year-tag="${LAST}"]`)).toContainText('Q4 worked out')
  await expect(page.locator('body')).not.toContainText(/Prototype/i)
  await overflow(page)
  await capture(page, info, 'years-desktop')
  await capture(page, info, 'growth-desktop', '#revenue [data-block="growth"]')
  await capture(page, info, 'fcf-years-desktop', '#free-cash-flow')
  await page.setViewportSize({ width: 390, height: 844 })
  await overflow(page)
  await capture(page, info, 'years-390')
  await capture(page, info, 'growth-390', '#revenue [data-block="growth"]')
  await capture(page, info, 'fcf-years-390', '#free-cash-flow')
  expect(errors).toEqual([])
})

test('the information note names the years drawn whose inflation covers eleven months', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAQP/fundamentals')
  await hydrated(page)
  const growth = page.locator('#revenue [data-block="growth"]')
  const about = growth.getByRole('button', { name: 'About growth after inflation' })
  const tip = growth.getByRole('tooltip')
  const note = tip.locator('[data-note="months"]:visible')
  const says = (years: string) => `Fiscal ${years}: inflation covers 11 months instead of 12, because one month has no published price figure.`
  // Nothing about it outside the note.
  await expect(growth.locator('[data-note="months"]')).toHaveCount(await tip.locator('[data-note="months"]').count())
  // The wide window draws both years.
  await about.hover()
  await expect(tip).toHaveCSS('opacity', '1')
  await expect(note).toHaveText(says(`${LAST - 9} and ${LAST - 8}`))
  await expect(about).toHaveAccessibleDescription(new RegExp(`units sold\\.\\s*Fiscal ${LAST - 9} and ${LAST - 8}: [^:]+\\.$`))
  await overflow(page)
  await capture(page, info, 'growth-eleven-months-1440', '#revenue [data-block="growth"]')
  // The phone's nine years start at the second one: the first is not named.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(note).toHaveText(says(String(LAST - 8)))
  await about.focus()
  await expect(tip).toHaveCSS('opacity', '1')
  await overflow(page)
  await capture(page, info, 'growth-eleven-months-390', '#revenue [data-block="growth"]')
  // Moved back, the window draws both again.
  await growth.getByRole('slider', { name: 'Years shown' }).locator('visible=true').press('Home')
  await expect(note).toHaveText(says(`${LAST - 9} and ${LAST - 8}`))
  // Quarters have no inflation, so nothing to say about its months.
  await page.goto('/stocks/QAQP/fundamentals?period=quarters')
  await hydrated(page)
  await expect(growth.locator('[data-growth-chart]')).toBeVisible()
  await expect(growth.locator('[data-note="months"]')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Quarters lives in the address, server-rendered, with the window over its strip', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAQP/fundamentals')
  await periods(page).getByRole('radio', { name: 'Quarters', exact: true }).click()
  await expect(page).toHaveURL(/\/stocks\/QAQP\/fundamentals\?period=quarters$/)
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal quarter')
  // Server-rendered: the address alone opens Quarters.
  await page.goto('/stocks/QAQP/fundamentals?period=quarters')
  const revenue = page.locator('#revenue')
  const window = revenue.locator('[data-quarters-view="window"]:visible')
  await expect(window).toBeVisible()
  await expect(window.locator('[data-chart-variant] rect[class*="qbar"]')).toHaveCount(20)
  await expect(window).toContainText(`Q4 FY${LAST - 4} to Q3 FY${LAST + 1}`)
  // Full history for this reader here: no lock.
  await expect(window.locator('[data-window-lock]')).toHaveCount(0)
  const strip = window.getByRole('slider', { name: 'Quarters shown' })
  await strip.focus()
  await page.keyboard.press('PageUp')
  await expect(strip).toHaveAttribute('aria-valuetext', `Q4 FY${LAST - 5} to Q3 FY${LAST}`)
  await page.keyboard.press('End')
  await expect(strip).toHaveAttribute('aria-valuetext', `Q4 FY${LAST - 4} to Q3 FY${LAST + 1}`)
  // Quarterly growth is served for QAQP: the Growth block draws quarters; operating margin stays Years only.
  await expect(revenue.locator('[data-block="growth"] [data-annual-only]')).toHaveCount(0)
  await expect(page.locator('#operating-margin [data-annual-only]')).toHaveText('Years only')
  await expect(page.locator('#cash-and-debt')).toContainText('Rows are the latest 8 quarter ends.')
  await expect(page.locator('#free-cash-flow [data-quarters-view="window"]:visible')).toBeVisible()
  await overflow(page)
  await capture(page, info, 'quarters-desktop')
  await capture(page, info, 'fcf-quarters-desktop', '#free-cash-flow')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(window.locator('[data-chart-variant] rect[class*="qbar"]')).toHaveCount(8)
  await overflow(page)
  await capture(page, info, 'quarters-390')
  await capture(page, info, 'fcf-quarters-390', '#free-cash-flow')
  // Tap a quarter: its amount, the change on a year earlier, and how a worked-out quarter was derived.
  await window.locator(`[data-pick-quarter="Q4 FY${LAST}"]`).tap()
  const tag = window.locator('[data-pointer-tag]')
  await expect(tag).toContainText(`Q4 FY${LAST}`)
  await expect(tag).toContainText('on a year earlier')
  await expect(tag).toContainText('the year less Q1 to Q3')
  await expect(window.locator('[data-quarter-tip]')).toContainText(`Q4 FY${LAST}, $`)
  await capture(page, info, 'quarters-tapped-390')
  await window.locator(`[data-pick-quarter="Q4 FY${LAST}"]`).tap()
  await expect(tag).toHaveCount(0)
  // Back to Years drops the parameter.
  await periods(page).getByRole('radio', { name: 'Years', exact: true }).click()
  await expect(page).toHaveURL(/\/stocks\/QAQP\/fundamentals$/)
  expect(errors).toEqual([])
})

test('Quarters: the Growth block draws each quarter on the same quarter a year earlier', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAQP/fundamentals?period=quarters')
  const growth = page.locator('#revenue [data-block="growth"]')
  await expect(growth).toContainText(`Q3 FY${LAST + 1} on a year earlier`)
  await expect(growth.getByRole('figure', { name: new RegExp(`^Revenue growth on the same quarter a year earlier, Q4 FY${LAST - 4} to Q3 FY${LAST + 1}`) })).toBeVisible()
  // Reported growth only in Quarters: no inflation legend; the definition gap withholds the pace word.
  await expect(growth.locator('[data-key]')).toHaveCount(0)
  await expect(growth.locator('[data-word]')).toHaveCount(0)
  await expect(growth.getByRole('tooltip')).toHaveText('No pace word: one of the last eight quarters is not comparable.')
  const wide = growth.locator('[data-growth-variant="wide"]:visible')
  const slots = wide.locator('rect[class*="pickSlot"]')
  await expect(slots).toHaveCount(20)
  const tag = wide.locator('[data-pointer-tag]')
  // Slots run Q4 FY(LAST-4) … Q3 FY(LAST+1). An ordinary quarter: its growth, no note.
  await slots.nth(15).hover()
  await expect(tag).toContainText(`Q3 FY${LAST}`)
  await expect(tag).toContainText(/[+-]\d+\.\d%/)
  await expect(tag.locator('[data-note]')).toHaveCount(0)
  // A 14-week quarter against a 13-week one: the value, and the lengths named.
  await slots.nth(16).hover()
  await expect(tag).toContainText(`Q4 FY${LAST}`)
  await expect(tag.locator('[data-note="length"]')).toHaveText('14 weeks vs 13')
  // A definition gap: no bar, an open circle on zero, the annual chart's reason words.
  await slots.nth(14).hover()
  await expect(tag).toContainText(`Q2 FY${LAST}`)
  await expect(tag).toContainText('Definition changed')
  await expect(wide.locator('circle[class*="noBar"]')).toHaveCount(2)
  // No growth row at all for a quarter with revenue: its slot stays, not published, never a guess.
  await slots.nth(11).hover()
  await expect(tag).toContainText(`Q3 FY${LAST - 1}`)
  await expect(tag).toContainText('Not published yet')
  await overflow(page)
  await capture(page, info, 'growth-quarters-desktop', '#revenue [data-block="growth"]')
  // Phones: the compact drawing, 8 quarters; tap shows the same note.
  await page.setViewportSize({ width: 390, height: 844 })
  const compact = growth.locator('[data-growth-variant="compact"]:visible')
  const phoneSlots = compact.locator('rect[class*="pickSlot"]')
  await expect(phoneSlots).toHaveCount(8)
  await phoneSlots.nth(4).tap()
  await expect(compact.locator('[data-pointer-tag]')).toContainText(`Q4 FY${LAST}`)
  await expect(compact.locator('[data-note="length"]')).toHaveText('14 weeks vs 13')
  await overflow(page)
  await capture(page, info, 'growth-quarters-390', '#revenue [data-block="growth"]')
  expect(errors).toEqual([])
})

test('Quarters: a company with quarters but no quarterly growth keeps "Years only" on Growth', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAS/fundamentals?period=quarters')
  await expect(page.locator('#revenue [data-quarters-view="window"]:visible')).toBeVisible()
  await expect(page.locator('#revenue [data-block="growth"] [data-annual-only]')).toHaveText('Years only')
  await expect(page.locator('#revenue [data-block="growth"] [data-growth-chart]')).toHaveCount(0)
})

test('a phone paints its own drawings first: before hydration, 8 quarters and the compact growth chart', async ({ page }) => {
  // The app's scripts never load, so nothing hydrates: what shows is the server's HTML,
  // and the container query alone picks the drawing.
  await page.route('**/_next/static/**', (route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue()))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/stocks/QAQP/fundamentals?period=quarters')
  const window = page.locator('#revenue [data-quarters-view="window"]:visible')
  await expect(window).toHaveCount(1)
  await expect(window).toHaveAttribute('data-window-variant', 'compact')
  await expect(window.locator('rect[class*="qbar"]')).toHaveCount(8)
  await page.goto('/stocks/QAQP/fundamentals')
  await expect(page.locator('#revenue [data-growth-variant]:visible')).toHaveAttribute('data-growth-variant', 'compact')
})

/** The backend reads one page view made for QAQP, as the fixture backend saw them. */
async function backendCalls(): Promise<string[]> {
  const response = await fetch(`${stub}/__qa/calls?ticker=QAQP`)
  expect(response.ok).toBe(true)
  return response.json()
}

test('each view reads only the statements it draws, once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const reads: Record<string, string[]> = {}
  for (const [view, path] of [['years', '/stocks/QAQP/fundamentals'], ['quarters', '/stocks/QAQP/fundamentals?period=quarters']]) {
    await backendCalls()
    await page.goto(path)
    await expect(page.locator('#revenue [data-chart-frame]').first()).toBeVisible()
    await hydrated(page)
    const calls = await backendCalls()
    reads[view] = calls.flatMap((call) => {
      const url = new URL(call, stub)
      const item = url.searchParams.get('lineItemId')
      // One entry per read: a later page of the same read is not another read.
      if (!url.pathname.endsWith('/financial-statements') || Number(url.searchParams.get('page') || 0) > 0) return []
      return [`${url.searchParams.get('statementType')}/${url.searchParams.get('periodType')}${item ? `:${item}` : ''}`]
    })
    console.log('RESOURCE_MEASUREMENT ' + JSON.stringify({ view, backend: calls.length, statements: reads[view].length, calls: calls.map((call) => call.split('?')[0].replace('/v1/tickers/QAQP/', '')) }))
    // Every statement read once.
    expect(new Set(reads[view]).size).toBe(reads[view].length)
  }
  // Years splits each year into its quarters (revenue alone from the quarterly income statement,
  // free cash flow and dividends paid alone from the quarterly cash flow, ENG-404); only Quarters
  // draws quarter-end balances and quarterly growth. Years 6, Quarters 8.
  expect(reads.years.sort()).toEqual(['balance_sheet/annual', 'cash_flow/annual', 'cash_flow/quarterly:dividends_paid_amount', 'cash_flow/quarterly:free_cash_flow', 'income_statement/annual', 'income_statement/quarterly:revenue'])
  expect(reads.quarters.sort()).toEqual([...reads.years, 'balance_sheet/quarterly', 'income_statement/quarterly:revenue_growth_yoy'].sort())
})

test('a failed quarterly read is not "Years only"', async ({ page }) => {
  // Revenue's quarters are served, the quarterly cash-flow read fails.
  await statementWindow('QAQP', 0, 0, '&failQuarterly=cash_flow')
  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAQP/fundamentals?period=quarters')
    await expect(page.locator('#revenue [data-quarters-view="window"]:visible')).toBeVisible()
    await expect(page.locator('#operating-margin [data-annual-only]')).toHaveText('Years only')
    // Free cash flow and dividends paid keep their Years drawing and claim nothing about quarters.
    await expect(page.locator('[data-fcf-view="totals"]')).toBeVisible()
    await expect(page.locator('#free-cash-flow [data-annual-only]')).toHaveCount(0)
    await expect(page.locator('#dividends [data-annual-only]')).toHaveCount(0)
    await expect(page.locator('#free-cash-flow')).not.toContainText(/Not reported/)
  } finally {
    await statementWindow('QAQP', 0)
  }
})

/** QAQP's revenue quarters a reader of `years` gets, worked out from the fixture as the backend cuts it. */
function quartersOnPlan(years: number): number {
  const today = new Date().toISOString().slice(0, 10)
  const since = `${Number(today.slice(0, 4)) - years}${today.slice(4, 10)}`
  const read = tickerFinancialStatementsFixture as unknown as (ticker: string, statement: string, period: string) => { rows: Array<{ periodEnd: string; lineItemId: string }> }
  return read('QAQP', 'income_statement', 'quarterly').rows.filter((row) => row.lineItemId === 'revenue' && row.periodEnd >= since).length
}

// The plan's row cap (50 rows signed out, 250 free, newest first) counts every income line; the
// page reads revenue and its growth alone, so every quarter on the plan arrives in one page each.
for (const plan of [{ name: 'signed out', years: 2, query: '' }, { name: 'free', years: 5, query: '&tier=free' }]) {
  test(`under the ${plan.name} row cap every quarter on the plan arrives, one page per read`, async ({ page }) => {
    await statementWindow('QAQP', plan.name === 'free' ? 0 : plan.years, plan.name === 'free' ? plan.years : 0, plan.query)
    try {
      const expected = quartersOnPlan(plan.years)
      expect(expected).toBeGreaterThan(4)
      // A whole quarterly income read would not fit in one page under this cap.
      const whole = await (await fetch(`${stub}/v1/tickers/QAQP/financial-statements?statementType=income_statement&periodType=quarterly&limit=500`)).json()
      expect(whole.truncated).toBe(true)
      await backendCalls()
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/stocks/QAQP/fundamentals?period=quarters')
      const window = page.locator('#revenue [data-quarters-view="window"]:visible')
      // The overview strip draws one mark per real quarter served (the window's 20 slots may hold the locked stretch).
      await expect(window.locator('rect[class*="mini"]')).toHaveCount(expected)
      await expect(page.locator('#revenue [data-block="growth"] [data-growth-variant="wide"]:visible rect[class*="pickSlot"]')).toHaveCount(expected)
      const income = (await backendCalls()).filter((call) => call.includes('/financial-statements') && call.includes('statementType=income_statement') && call.includes('periodType=quarterly'))
      expect(income.filter((call) => /[?&]page=[1-9]/.test(call))).toEqual([])
      expect(income.map((call) => new URL(call, stub).searchParams.get('lineItemId')).sort()).toEqual(['revenue', 'revenue_growth_yoy'])
    } finally {
      await statementWindow('QAQP', 0)
    }
  })
}

test('a failed quarterly growth read is not "Years only"', async ({ page }) => {
  await statementWindow('QAQP', 0, 0, '&failQuarterly=revenue_growth_yoy')
  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAQP/fundamentals?period=quarters')
    await expect(page.locator('#revenue [data-quarters-view="window"]:visible')).toBeVisible()
    await expect(page.locator('#revenue [data-block="growth"]')).toHaveCount(0)
  } finally {
    await statementWindow('QAQP', 0)
  }
})

test('a company with no quarterly rows shows "Years only" instead of the control', async ({ page }) => {
  await page.goto('/stocks/QAF/fundamentals?period=quarters')
  await expect(page.locator('[data-period-switch="none"]')).toHaveText('Years only')
  await expect(periods(page)).toHaveCount(0)
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal year')
})

test('a fiscal year that was not twelve months long gets no growth bar, nor does the year after it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAGX/fundamentals')
  const growth = page.locator('#revenue [data-block="growth"]')
  const slots = growth.locator('rect[class*="pickSlot"]')
  // The wide window shows FY2008 to FY2025: FY2015 (9 months) is the eighth slot, FY2016 the ninth.
  await slots.nth(7).hover()
  await expect(growth.locator('[data-pointer-tag]')).toContainText('FY2015')
  // FY2015's revenue is in the earlier currency, so no published row names its length.
  await expect(growth.locator('[data-pointer-tag]')).toContainText('Fiscal year not 12 months')
  await slots.nth(8).hover()
  await expect(growth.locator('[data-pointer-tag]')).toContainText('FY2016')
  await expect(growth.locator('[data-pointer-tag]')).toContainText('Year before was short')
})

test('the price index is incomplete: plain bars, the served reason, no pace word', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAGX/fundamentals')
  const growth = page.locator('#revenue [data-block="growth"]')
  // The header keeps the after-inflation slot as a dashed mark with the served reason.
  await expect(growth.locator('[data-after-inflation="missing"] [data-missing-value]')).toBeVisible()
  await expect(growth.locator('[data-after-inflation="missing"]').getByRole('button', { name: /Price index incomplete/ })).toBeVisible()
  await expect(growth.locator('[data-word]')).toHaveCount(0)
  await expect(growth.getByRole('tooltip')).toHaveText('No pace word: no price index for one of the last six years.')
  await expect(growth.locator('[data-key]')).toHaveCount(0)
  await expect(growth.locator('line[class*="inflationTick"]')).toHaveCount(0)
  const wide = growth.locator('[data-growth-variant="wide"]')
  await wide.locator('rect[class*="pickSlot"]').last().hover()
  await expect(wide.locator('[data-pointer-tag]')).toContainText('FY2025')
  await expect(wide.locator('[data-pointer-tag] [data-reason="index-missing"]')).toHaveText('Price index incomplete')
  await capture(page, info, 'growth-index-missing-desktop', '#revenue [data-block="growth"]')
  expect(errors).toEqual([])
})

test('rows built before the growth fields: every figure kept, the rest says not published', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAS/fundamentals')
  const growth = page.locator('#revenue [data-block="growth"]')
  await expect(growth).toContainText('+9.0%')
  await expect(growth.locator('[data-note="months"]')).toHaveCount(0)
  await expect(growth.locator('[data-after-inflation="missing"]').getByRole('button', { name: /Inflation not published yet/ })).toBeVisible()
  // The first year has no growth row before the field existed: no slot is invented for it.
  await expect(growth.locator('[data-growth-variant="wide"] circle[class*="noBar"]')).toHaveCount(0)
  await expect(growth.getByRole('tooltip')).toHaveText('No pace word yet.')
  const wide = growth.locator('[data-growth-variant="wide"]')
  await wide.locator('rect[class*="pickSlot"]').last().hover()
  await expect(wide.locator('[data-pointer-tag] [data-reason="not-published"]')).toHaveText('Inflation not published yet')
  await capture(page, info, 'growth-not-published-desktop', '#revenue [data-block="growth"]')
  await page.setViewportSize({ width: 320, height: 900 })
  await overflow(page)
  // The sticky site header would cover an element capture: scroll the block below it, capture the screen.
  await growth.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 150))
  await page.screenshot({ path: info.outputPath('growth-not-published-320.png') })
  expect(errors).toEqual([])
})

// Each locked case sets the cut it needs; the history is restored after.
test.describe('past the plan window', () => {
  test.afterAll(async () => { await statementWindow('QAQP', 0) })

  for (const width of [1440, 390]) {
    test(`made-up bars, blurred, behind the PromptPanel at ${width} px`, async ({ page }, info) => {
      const errors = consoleErrors(page)
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await statementWindow('QAQP', 2)
      await page.setViewportSize({ width, height: width > 600 ? 900 : 844 })
      await page.goto('/stocks/QAQP/fundamentals?period=quarters')
      const window = page.locator('#revenue [data-quarters-view="window"]:visible')
      await expect(window).toBeVisible()
      const before = requests.length
      // The window measures itself first: a phone's layout keeps its own edge rule.
      await expect(window.locator(width > 600 ? '[class*="stripHead"]:not([data-one-line])' : '[data-one-line]')).toBeVisible()
      await window.getByRole('slider', { name: 'Quarters shown' }).focus()
      await page.keyboard.press('Home')
      const lock = window.locator('[data-window-lock="signed-out"]')
      await expect(lock).toBeVisible()
      await expect(lock.getByRole('link', { name: 'Create account' })).toBeVisible()
      // The made-up bars ask nothing for themselves (no statements, no page data) and carry no labels, values or dates.
      // (The lock's own links may be prefetched by the production build; they are not the bars.)
      const asked = requests.slice(before).filter((url) => !/\/(sign-up|sign-in|pricing)\?/.test(url))
      expect(asked.filter((url) => /financial-statements|fundamentals|_rsc=/.test(url))).toEqual([])
      const preview = window.locator('[data-locked-preview]')
      await expect(preview).toHaveCount(1)
      if (width > 600) {
        await expect(preview).toHaveAttribute('aria-hidden', 'true')
        await expect(preview).toHaveAttribute('inert', '')
        await expect(preview).toHaveText('')
      }
      await expect(window.locator('[class*="stripLocked"]')).toHaveCount(1)
      // Desktop keeps at least 8 of its 20 quarters readable at the plan edge.
      if (width > 600) expect(Number(await window.getAttribute('data-locked-in-view'))).toBeLessThanOrEqual(12)
      if (width <= 600) {
        // Phones: the panel's small form, and at least 4 of the 8 quarters stay readable.
        await expect(lock.locator('[data-prompt-short]')).toBeVisible()
        await expect(lock.locator('[data-prompt-short]')).toHaveText('Free account: 5 years')
        expect(Number(await window.getAttribute('data-locked-in-view'))).toBeLessThanOrEqual(4)
      }
      await overflow(page)
      if (width > 600) await expect(window).toContainText(`${firstPlanQuarter('anonymous')} is the first quarter on your plan`)
      await capture(page, info, `locked-signed-out-${width}`)
      expect(errors).toEqual([])
    })
  }

  test('the backend says no earlier quarters exist: no lock, whatever the dates', async ({ page }) => {
    // Cut at two years, as signed out, but `historyWindow.earlierPeriodsExist` is false.
    await statementWindow('QAQP', 2, 0, '&earlier=0')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAQP/fundamentals?period=quarters')
    const window = page.locator('#revenue [data-quarters-view="window"]:visible')
    await expect(window.locator('[class*="stripHead"]:not([data-one-line])')).toBeVisible()
    await window.getByRole('slider', { name: 'Quarters shown' }).focus()
    await page.keyboard.press('Home')
    await expect(window.locator('[data-window-lock]')).toHaveCount(0)
    await expect(window.locator('[class*="stripLocked"]')).toHaveCount(0)
    await expect(window).not.toContainText('first quarter on your plan')
    // Without the field (an older backend) the date rule still draws the lock.
    await statementWindow('QAQP', 2, 0, '&served=0')
    await page.reload()
    await expect(window.locator('[class*="stripHead"]:not([data-one-line])')).toBeVisible()
    await window.getByRole('slider', { name: 'Quarters shown' }).focus()
    await page.keyboard.press('Home')
    await expect(window.locator('[data-window-lock="signed-out"]')).toBeVisible()
  })

  test('the lock\'s link opens sign-up', async ({ page }, info) => {
    await statementWindow('QAQP', 2)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/stocks/QAQP/fundamentals?period=quarters')
    const window = page.locator('#revenue [data-quarters-view="window"]:visible')
    await expect(window.locator('[data-one-line]')).toBeVisible()
    await window.getByRole('slider', { name: 'Quarters shown' }).focus()
    await page.keyboard.press('Home')
    const link = window.locator('[data-window-lock="signed-out"]').getByRole('link', { name: 'Create account' })
    await link.tap()
    await page.waitForURL(/\/sign-up\?redirect_url=/)
    // Clerk's sign-up form, not just the route.
    await expect(page.locator('.cl-rootBox').first()).toBeVisible({ timeout: 30_000 })
    await page.screenshot({ path: info.outputPath('lock-link-clicked.png') })
  })

  /*
   * A free account at the edge of its five years. Opt-in, as in account-page.spec.ts: it creates
   * a synthetic `+clerk_test` user on the Clerk Development instance and deletes it after.
   */
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? ''
  const secretKey = process.env.CLERK_SECRET_KEY?.trim() ?? ''
  const signedInEnabled = process.env.E2E_ACCOUNT_SIGNED_IN === '1' && publishableKey.startsWith('pk_test_') && secretKey.startsWith('sk_test_')

  test.describe('free account', () => {
    test.skip(!signedInEnabled, 'Opt-in: E2E_ACCOUNT_SIGNED_IN=1 with Clerk Development keys')
    const email = `vesconte-quarters-${Date.now()}-${randomBytes(3).toString('hex')}+clerk_test@example.com`
    let userId: string | null = null

    test.beforeAll(async () => {
      await clerkSetup({ publishableKey, secretKey })
      userId = (await createClerkClient({ secretKey }).users.createUser({ emailAddress: [email], skipPasswordRequirement: true })).id
    })
    test.afterAll(async () => {
      if (userId) await createClerkClient({ secretKey }).users.deleteUser(userId)
    })

    for (const width of [1440, 390]) {
      test(`the Pro prompt at the edge of five years at ${width} px`, async ({ page }, info) => {
        await statementWindow('QAQP', 2, 5)
        await page.setViewportSize({ width, height: width > 600 ? 900 : 844 })
        await page.goto('/')
        await clerk.signIn({ page, emailAddress: email })
        await page.goto('/stocks/QAQP/fundamentals?period=quarters')
        const window = page.locator('#revenue [data-quarters-view="window"]:visible')
        // The window measures itself first: a phone's layout keeps its own edge rule.
      await expect(window.locator(width > 600 ? '[class*="stripHead"]:not([data-one-line])' : '[data-one-line]')).toBeVisible()
      await window.getByRole('slider', { name: 'Quarters shown' }).focus()
        await page.keyboard.press('Home')
        const lock = window.locator('[data-window-lock="free"]')
        await expect(lock).toBeVisible()
        await expect(lock.getByRole('link', { name: 'See plans' })).toBeVisible()
        expect(Number(await window.getAttribute('data-locked-in-view'))).toBeLessThanOrEqual(width > 600 ? 12 : 4)
        // Five years served: the first quarter on the plan, not the full history.
        const first = firstPlanQuarter('free')
        await expect(window).toContainText(width > 600 ? `${first} is the first quarter on your plan` : `${first.replace(/FY\d\d/, "'")} to `)
        await overflow(page)
        await capture(page, info, `locked-free-${width}`)
        if (width > 600) {
          await lock.getByRole('link', { name: 'See plans' }).click()
          await page.waitForURL(/\/pricing/)
        }
      })
    }
  })
})

/**
 * Financials under each plan (ENG-404): the fiscal years offered are exactly the years the plan's
 * window opens, nothing marks or counts years it held back, and no held period's date reaches the
 * browser, even when the backend serves the window without cutting the rows (`cut=0`).
 */
for (const plan of [
  { name: 'signed out', years: 2, set: () => statementWindow('QAQP', 2) },
  { name: 'signed out, rows not cut', years: 2, set: () => statementWindow('QAQP', 2, 0, '&cut=0') },
  { name: 'free account', years: 5, set: () => statementWindow('QAQP', 0, 5, '&tier=free') },
  { name: 'free account, rows not cut', years: 5, set: () => statementWindow('QAQP', 0, 5, '&tier=free&cut=0') },
  { name: 'Pro', years: null, set: () => statementWindow('QAQP', 0, 0, '&tier=pro') },
] as const) {
  test(`Financials offers only the years the ${plan.name} plan serves`, async ({ page }) => {
    await plan.set()
    try {
      const today = new Date().toISOString().slice(0, 10)
      const since = plan.years === null ? '' : `${Number(today.slice(0, 4)) - plan.years}${today.slice(4, 10)}`
      const read = tickerFinancialStatementsFixture as unknown as (ticker: string, statement: string, period: string) => { rows: Array<{ periodEnd: string; fiscalYear: number; lineItemId: string; value: number | null }> }
      const revenue = read('QAQP', 'income_statement', 'annual').rows.filter((row) => row.lineItemId === 'revenue' && row.value !== null)
      const served = [...new Set(revenue.filter((row) => row.periodEnd >= since).map((row) => row.fiscalYear))].sort((a, b) => a - b).map(String)
      const held = [...new Set(read('QAQP', 'income_statement', 'annual').rows.filter((row) => row.periodEnd < since).map((row) => row.periodEnd.slice(0, 10)))]
      expect(served.length).toBeGreaterThan(0)
      if (plan.years !== null) expect(held.length).toBeGreaterThan(0)
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/stocks/QAQP/financials')
      const flow = page.locator('#sales-flow')
      await expect(flow.locator('[data-sales-flow]')).toBeVisible()
      // One year: no choice to make, the flow names that year. More: the choice lists exactly them.
      if (served.length === 1) {
        await expect(flow.getByRole('group', { name: `Where each dollar of sales went in FY${served[0]}` })).toBeVisible()
        await expect(flow.getByRole('radiogroup', { name: 'Fiscal year' })).toHaveCount(0)
        await expect(flow.getByRole('combobox', { name: 'Fiscal year' })).toHaveCount(0)
      } else {
        const choice = served.length > 5
          ? flow.getByRole('combobox', { name: 'Fiscal year' }).locator('option')
          : flow.getByRole('radiogroup', { name: 'Fiscal year' }).getByRole('radio')
        await expect(choice).toHaveText(served)
      }
      // No lock, no prompt, no count of held years.
      await expect(page.locator('[data-window-lock], [data-locked-preview]')).toHaveCount(0)
      await expect(flow).not.toContainText(/earlier (years|quarters)|Create account|Free account/i)
      // The held periods' dates are nowhere in what the browser received.
      const html = await page.content()
      for (const periodEnd of held) expect(html, `held period ${periodEnd}`).not.toContain(periodEnd)
    } finally {
      await statementWindow('QAQP', 0)
    }
  })
}
