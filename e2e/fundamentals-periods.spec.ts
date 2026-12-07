import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'
import { randomBytes } from 'node:crypto'

/**
 * Fundamentals by year and by quarter (docs/design/quarterly-view-spec.md) on fixture tickers:
 * QAQ has fifteen fiscal years with quarters, QAF reports years only. The plan window is the
 * backend's cut on `period_end`; the fixture backend applies it per ticker when asked
 * (`POST /__qa/statement-window`), so other specs keep their full history.
 */
test.use({ hasTouch: true })
// One worker, in order: the locked cases cut QAQ's history on the shared fixture backend.
test.describe.configure({ mode: 'default', timeout: 120_000 })

const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`

async function statementWindow(ticker: string, years: number, signedInYears = 0) {
  const response = await fetch(`${stub}/__qa/statement-window?ticker=${ticker}&years=${years}&signedInYears=${signedInYears}`, { method: 'POST' })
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

const periods = (page: Page) => page.getByRole('radiogroup', { name: 'Statement periods for the whole page' })

test('Years is the default: split-year bars, the Growth block and free cash flow by year', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAQ/fundamentals')
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal year')
  await expect(periods(page).getByRole('radio', { name: 'Years', exact: true })).toBeChecked()
  // No unit switch on Revenue; growth is its own block.
  await expect(page.getByRole('radiogroup', { name: 'Revenue in' })).toHaveCount(0)
  const revenue = page.locator('#revenue')
  await expect(revenue.locator('[data-split-years]')).toBeVisible()
  const growth = revenue.locator('[data-block="growth"]')
  await expect(growth).toContainText('in fiscal 2025')
  // No price series is served: no "after inflation", no legend, no tick.
  await expect(growth).not.toContainText('after inflation')
  await expect(growth.locator('[data-key]')).toHaveCount(0)
  await expect(growth.locator('line[class*="inflationTick"]')).toHaveCount(0)
  await expect(growth.getByRole('figure', { name: /^Revenue growth on the year before/ })).toBeVisible()
  // Hover a worked-out Q4: the same quarter lights in every year; the label names how it was worked out.
  const q4 = revenue.locator('[data-chart-variant="wide"] [data-split-year="2024"] rect[data-quarter="Q4"]').first()
  await q4.hover()
  const tag = revenue.locator('[data-chart-variant="wide"] [data-pointer-tag]')
  await expect(tag).toContainText('Q4 FY2024')
  await expect(tag).toContainText('the year less Q1 to Q3')
  await expect(revenue.locator('[data-chart-variant="wide"] rect[data-quarter="Q4"][data-state="lit"]')).toHaveCount(15)
  // Free cash flow: one bar per year, the quarters on hover.
  const fcf = page.locator('[data-fcf-view="totals"]')
  await expect(fcf).toBeVisible()
  await fcf.locator('[data-chart-variant="wide"] rect[class*="pickSlot"]').last().hover()
  await expect(fcf.locator('[data-chart-variant="wide"] [data-year-tag="2025"]')).toContainText('Q4 worked out')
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

test('Quarters lives in the address, server-rendered, with the window over its strip', async ({ page }, info) => {
  const errors = consoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAQ/fundamentals')
  await periods(page).getByRole('radio', { name: 'Quarters', exact: true }).click()
  await expect(page).toHaveURL(/\/stocks\/QAQ\/fundamentals\?period=quarters$/)
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal quarter')
  // Server-rendered: the address alone opens Quarters.
  await page.goto('/stocks/QAQ/fundamentals?period=quarters')
  const revenue = page.locator('#revenue')
  const window = revenue.locator('[data-quarters-view="window"]')
  await expect(window).toBeVisible()
  await expect(window.locator('[data-chart-variant] rect[class*="qbar"]')).toHaveCount(20)
  await expect(window).toContainText('Q4 FY2021 to Q3 FY2026')
  // Full history for this reader here: no lock.
  await expect(window.locator('[data-window-lock]')).toHaveCount(0)
  const strip = window.getByRole('slider', { name: 'Quarters shown' })
  await strip.focus()
  await page.keyboard.press('PageUp')
  await expect(strip).toHaveAttribute('aria-valuetext', 'Q4 FY2020 to Q3 FY2025')
  await page.keyboard.press('End')
  await expect(strip).toHaveAttribute('aria-valuetext', 'Q4 FY2021 to Q3 FY2026')
  // Quarterly growth is not served: the Growth block says Years only, as operating margin does.
  await expect(revenue.locator('[data-block="growth"] [data-annual-only]')).toHaveText('Years only')
  await expect(page.locator('#operating-margin [data-annual-only]')).toHaveText('Years only')
  await expect(page.locator('#cash-and-debt')).toContainText('Rows are the latest 8 quarter ends.')
  await expect(page.locator('#free-cash-flow [data-quarters-view="window"]')).toBeVisible()
  await overflow(page)
  await capture(page, info, 'quarters-desktop')
  await capture(page, info, 'fcf-quarters-desktop', '#free-cash-flow')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(window.locator('[data-chart-variant] rect[class*="qbar"]')).toHaveCount(8)
  await overflow(page)
  await capture(page, info, 'quarters-390')
  await capture(page, info, 'fcf-quarters-390', '#free-cash-flow')
  // Back to Years drops the parameter.
  await periods(page).getByRole('radio', { name: 'Years', exact: true }).click()
  await expect(page).toHaveURL(/\/stocks\/QAQ\/fundamentals$/)
  expect(errors).toEqual([])
})

test('a company that files no quarters shows "Reports yearly" instead of the control', async ({ page }) => {
  await page.goto('/stocks/QAF/fundamentals?period=quarters')
  await expect(page.locator('[data-period-switch="none"]')).toHaveText('Reports yearly')
  await expect(periods(page)).toHaveCount(0)
  await expect(page.locator('[data-period-bar]')).toContainText('Each fiscal year')
})

// Each locked case sets the cut it needs; the history is restored after.
test.describe('past the plan window', () => {
  test.afterAll(async () => { await statementWindow('QAQ', 0) })

  for (const width of [1440, 390]) {
    test(`made-up bars, blurred, behind the PromptPanel at ${width} px`, async ({ page }, info) => {
      const errors = consoleErrors(page)
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await statementWindow('QAQ', 2)
      await page.setViewportSize({ width, height: width > 600 ? 900 : 844 })
      await page.goto('/stocks/QAQ/fundamentals?period=quarters')
      const window = page.locator('#revenue [data-quarters-view="window"]')
      await expect(window).toBeVisible()
      const before = requests.length
      await window.getByRole('slider', { name: 'Quarters shown' }).focus()
      await page.keyboard.press('Home')
      const lock = window.locator('[data-window-lock="signed-out"]')
      await expect(lock).toBeVisible()
      await expect(lock.getByRole('link', { name: 'Create account' })).toBeVisible()
      // The made-up bars ask nothing for themselves (no statements, no page data) and carry no labels, values or dates.
      expect(requests.slice(before).filter((url) => /financial-statements|fundamentals|_rsc=/.test(url))).toEqual([])
      const preview = window.locator('[data-locked-preview]')
      await expect(preview).toHaveCount(1)
      if (width > 600) {
        await expect(preview).toHaveAttribute('aria-hidden', 'true')
        await expect(preview).toHaveAttribute('inert', '')
        await expect(preview).toHaveText('')
      }
      await expect(window.locator('[class*="stripLocked"]')).toHaveCount(1)
      if (width <= 600) {
        // Phones: the panel's small form, and at least 4 of the 8 quarters stay readable.
        await expect(lock.locator('[data-prompt-short]')).toBeVisible()
        await expect(lock.locator('[data-prompt-short]')).toHaveText('Free account: 5 years')
        expect(Number(await window.getAttribute('data-locked-in-view'))).toBeLessThanOrEqual(4)
      }
      await overflow(page)
      await capture(page, info, `locked-signed-out-${width}`)
      expect(errors).toEqual([])
    })
  }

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
        await statementWindow('QAQ', 2, 5)
        await page.setViewportSize({ width, height: width > 600 ? 900 : 844 })
        await page.goto('/')
        await clerk.signIn({ page, emailAddress: email })
        await page.goto('/stocks/QAQ/fundamentals?period=quarters')
        const window = page.locator('#revenue [data-quarters-view="window"]')
        await window.getByRole('slider', { name: 'Quarters shown' }).focus()
        await page.keyboard.press('Home')
        const lock = window.locator('[data-window-lock="free"]')
        await expect(lock).toBeVisible()
        await expect(lock.getByRole('link', { name: 'See plans' })).toBeVisible()
        // Five years served: the first quarter on the plan is in FY2022, not the full history.
        await expect(window).toContainText(width > 600 ? /FY202[12] is the first quarter on your plan/ : /Q[1-4] '2[12] to /)
        await overflow(page)
        await capture(page, info, `locked-free-${width}`)
      })
    }
  })
})
