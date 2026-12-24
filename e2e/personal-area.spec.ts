import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'

/**
 * The personal area: the watchlist, saved AI research and the old addresses
 * that lead to them.
 *
 * Signed-out checks run everywhere. The signed-in checks need a real Clerk
 * Development session and the platform API switched on, so they run only when
 * E2E_PERSONAL_SIGNED_IN=1 (with NEXT_PUBLIC_PLATFORM_API_ENABLED=true and the
 * Clerk Development keys in the process environment). They create one Clerk
 * test user (`+clerk_test` address) and delete it at the end. The fixture
 * backend serves the account, watchlist, scorecards and runs from
 * e2e/fixtures/personal.mjs; the spec picks the scenario before each page.
 *
 * PLAYWRIGHT_CAPTURE=1 adds one test that captures every personal screen at
 * 1440×900 and 390×844 in both themes into PERSONAL_CAPTURE_DIR (default
 * test-results/personal): the first viewport and the full page, plus
 * words.json with the visible word count of each first viewport. It asserts
 * nothing about the design, so it can capture any revision.
 */

const signedInEnabled = process.env.E2E_PERSONAL_SIGNED_IN === '1'
const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const captureDir = process.env.PERSONAL_CAPTURE_DIR || 'test-results/personal'
const watchlistCapture = process.env.WATCHLIST_CAPTURE === '1'
const watchlistCaptureDir = process.env.WATCHLIST_CAPTURE_DIR || 'test-results/watchlist'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } } as const
const RUN_ID = '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d01'
const FAILED_RUN_ID = '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d03'
const STARTED_RUN_ID = '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d04'

type Scenario = 'several' | 'scored' | 'many' | 'figures' | 'one' | 'empty' | 'error'

async function scenario(name: Scenario) {
  const response = await fetch(`${stub}/__qa/personal?scenario=${name}`, { method: 'POST' })
  expect(response.status).toBe(200)
}

async function sidewaysOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

function collectConsoleErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

/** Words a reader can see in the first viewport: rendered text nodes inside it, whole page and main alone. */
async function visibleWords(page: Page) {
  return page.evaluate(() => {
    const count = (root: Element | null) => {
      if (!root) return 0
      let total = 0
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim()
        const parent = node.parentElement
        if (!text || !parent) continue
        const style = getComputedStyle(parent)
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue
        if (parent.closest('[aria-hidden="true"], .sr-only, script, style, noscript')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const rect = range.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0 || rect.bottom <= 0 || rect.top >= window.innerHeight) continue
        total += text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
      }
      return total
    }
    return { page: count(document.body), main: count(document.querySelector('main')) }
  })
}

/** "Find a company" hands the reader to the header search: the field on wide screens, the folded search on phones. */
async function expectFindCompanyOpensSearch(page: Page) {
  await page.setViewportSize(VIEWPORTS.desktop)
  await page.getByRole('button', { name: 'Find a company' }).click()
  await expect(page.locator('[data-header-search] input')).toBeFocused()
  await page.setViewportSize(VIEWPORTS.mobile)
  await page.reload()
  await page.getByRole('button', { name: 'Find a company' }).click()
  await expect(page.locator('[data-mobile-search] input')).toBeFocused()
  await expect(page.locator('button[aria-controls="site-header-search"]')).toHaveAttribute('aria-expanded', 'true')
}

test.describe('personal area, signed out', () => {
  test('the watchlist is private', async ({ page }) => {
    await page.goto('/dashboard/watchlist')
    await page.waitForLoadState('networkidle')
    // Clerk protects the personal area; without Clerk the page shows its own invite.
    const url = new URL(page.url())
    if (url.pathname === '/dashboard/watchlist') {
      await expect(page.getByRole('heading', { level: 1, name: 'Sign in to see your watchlist' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', /\/sign-in/)
    } else {
      expect(url.pathname).toMatch(/^\/sign-in/)
    }
  })
})

test.describe('personal area, signed in', () => {
  test.describe.configure({ mode: 'serial' })
  test.skip(!signedInEnabled, 'needs E2E_PERSONAL_SIGNED_IN=1 with Clerk Development keys and the platform API')

  const email = `vesconte-personal-${Date.now()}+clerk_test@example.com`
  let userId: string | null = null
  const api = () => createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY })

  test.beforeAll(async () => {
    process.env.CLERK_PUBLISHABLE_KEY ||= process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
    await clerkSetup()
    const user = await api().users.createUser({ emailAddress: [email], skipPasswordRequirement: true })
    userId = user.id
  })

  test.afterAll(async () => {
    if (userId) await api().users.deleteUser(userId)
  })

  async function signIn(page: Page) {
    await page.goto('/')
    await clerk.signIn({ page, emailAddress: email })
  }

  /** The answer about /companies, which opens its figures on the watchlist too; open unless a test says otherwise. */
  async function companiesPage(page: Page, access: 'closed' | 'unreadable') {
    await page.context().addCookies([{ name: 'model_lab_preview', value: `access=${access}`, url: new URL(page.url()).origin }])
  }

  test('watchlist: open with /companies, the reader’s companies among all the others, and a change is the account’s', async ({ page }) => {
    const errors = collectConsoleErrors(page)
    await scenario('figures')
    await signIn(page)
    await fetch(`${stub}/__qa/calls?ticker=QBIR`)
    await page.setViewportSize(VIEWPORTS.desktop)
    await page.goto('/dashboard/watchlist')
    const table = page.getByRole('table', { name: 'Your companies' })
    const names = () => table.locator('[data-company] [role="rowheader"] button').evaluateAll((all) => all.map((one) => one.querySelector('span span')!.textContent))
    const order = (by: string) => page.getByRole('radiogroup', { name: 'Order', exact: true }).getByRole('radio', { name: by })
    await expect(page.getByRole('heading', { level: 1, name: 'Watchlist' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Show Net margin' })).toBeVisible()
    expect(await names()).toEqual(['Brindlow Rail', 'Inverlock Orchards', 'Kestrelholm Energy', 'Qa Short Inc.', 'Silverbeck Shipping'])
    await page.getByRole('button', { name: 'Show Net margin' }).click()
    // A company the answer does not have keeps its row, with its price.
    await expect(table.locator('[data-company="QAS"]')).toContainText('Figures not available')
    await expect(table.locator('[data-company="QAS"]')).toContainText('$')
    await expect(table.locator('[data-company="QBIR"]')).toContainText('12.6%')
    await expect(table.locator('[data-company="QBIR"]')).toContainText('$')
    // Nothing of the scores, and no request for them.
    await expect(page.locator('main')).not.toContainText(/score|0–100|method/i)
    const reads = await (await fetch(`${stub}/__qa/calls?ticker=QBIR`)).json() as string[]
    expect(reads.length).toBeGreaterThan(0)
    expect(reads.filter((read) => read.includes('scorecard'))).toEqual([])

    await order('Last added').click()
    expect(await names()).toEqual(['Silverbeck Shipping', 'Qa Short Inc.', 'Kestrelholm Energy', 'Brindlow Rail', 'Inverlock Orchards'])
    const company = table.locator('[data-company="QKRE"]')
    await company.getByRole('button', { name: /^Kestrelholm Energy/ }).click()
    await company.getByRole('button', { name: 'Remove from watchlist: Kestrelholm Energy' }).click()
    await expect(table.getByText('Kestrelholm Energy removed')).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(company).toBeVisible()
    await page.reload()
    await expect(company).toBeVisible()
    expect(await names(), 'the account has it again, as the last one added').toEqual(['Kestrelholm Energy', 'Silverbeck Shipping', 'Qa Short Inc.', 'Brindlow Rail', 'Inverlock Orchards'])
    expect(errors).toEqual([])
  })

  test('watchlist: a list of one opens its company, and its facts keep their side when the page is the first one loaded', async ({ page }) => {
    await scenario('one')
    await signIn(page)
    await page.evaluate(() => window.localStorage.setItem('vesconte:companies-saved', JSON.stringify([{ key: 'netMargin', slot: 1, direction: 'high', typed: '5' }])))
    for (const [viewport, side] of [[VIEWPORTS.desktop, 'left'], [VIEWPORTS.mobile, 'right']] as const) {
      await page.setViewportSize(viewport)
      await page.goto('/dashboard/watchlist')
      const facts = page.locator('[data-company="QBIR"] dl dd')
      await expect(facts.first()).toBeVisible()
      expect(await facts.evaluateAll((all) => all.map((fact) => getComputedStyle(fact).textAlign))).toEqual(Array(await facts.count()).fill(side))
    }
  })

  test('watchlist: with /companies closed, or its answer unreadable, the scores stay', async ({ page }) => {
    await scenario('several')
    await signIn(page)
    for (const access of ['closed', 'unreadable'] as const) {
      await companiesPage(page, access)
      await page.goto('/dashboard/watchlist')
      await expect(page.locator('[data-score-scale]')).toHaveText('Scores 0–100')
      await expect(page.getByRole('table', { name: 'Watchlist' }).locator('[data-watchlist-row]')).toHaveCount(6)
      await expect(page.locator('[data-watchlist-stage]')).toHaveCount(0)
    }
  })

  test('watchlist: five dimensions with their date, sortable, linked to the list strips, coverage explicit', async ({ page }) => {
    const errors = collectConsoleErrors(page)
    await scenario('several')
    await signIn(page)
    await companiesPage(page, 'closed')
    await page.setViewportSize(VIEWPORTS.desktop)
    await page.goto('/dashboard/watchlist')

    await expect(page.getByRole('heading', { level: 1, name: 'Watchlist' })).toBeVisible()
    await expect(page.locator('[data-watchlist-count]')).toHaveText('6')
    await expect(page.getByRole('link', { name: 'Method' })).toHaveAttribute('href', '/product#methodology')
    // The scale is said once, beside the method.
    await expect(page.locator('[data-score-scale]')).toHaveText('Scores 0–100')
    // One personal area, no sub-navigation and no second Today.
    await expect(page.locator('main').getByRole('link', { name: 'Today', exact: true })).toHaveCount(0)

    const table = page.getByRole('table', { name: 'Watchlist' })
    await expect(table.locator('[data-watchlist-row]')).toHaveCount(6)
    const qas = table.locator('[data-watchlist-row="QAS"]')
    await expect(qas).toContainText('Qa Short Inc.')
    // A missing score is the dashed mark with its reason (FV-19): no dash, no 0, and the reason
    // in its name for screen readers, in a tip on hover or focus, and on a tap.
    await expect(qas.locator('[data-axis]')).toHaveText(['38', '81', '74', '', '88'])
    const income = qas.locator('[data-axis="income"] [data-missing-value]')
    await expect(income).toHaveAttribute('data-reason', 'Not scored')
    const incomeMark = qas.getByRole('button', { name: 'Income: Not scored. Dividend history is not captured yet.' })
    await incomeMark.hover()
    await expect(page.getByRole('tooltip')).toContainText('Dividend history is not captured yet.')
    await page.mouse.move(0, 0)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await expect(qas.locator('[data-as-of]')).toHaveText(/^Nov 27/)
    await expect(qas.getByRole('link', { name: /^QAS Qa Short/ })).toHaveAttribute('href', '/stocks/QAS')
    // Each row also opens the company's research tabs.
    await expect(qas.locator('[data-research-links] a')).toHaveText(['Fundamentals', 'Financials', 'Valuation'])
    await expect(qas.getByRole('link', { name: 'QAS Valuation' })).toHaveAttribute('href', '/stocks/QAS/valuation')
    // One key names the petals of every rose.
    await expect(table.locator('[data-rose-key] [data-key-petal]')).toHaveCount(5)
    await expect(page.getByRole('columnheader', { name: /^Profile: Value, Potential, Health, Income, Momentum/ })).toBeAttached()

    // Coverage stays explicit row by row and never falls back to sample scores.
    await expect(table.locator('[data-watchlist-row="QANEW"] [data-row-state]')).toHaveText('Being built')
    await expect(table.locator('[data-watchlist-row="QAFAIL"] [data-row-state]')).toHaveText('Unavailable')
    await expect(table.locator('[data-watchlist-row="QAFAIL"] [data-axis] [data-missing-value]')).toHaveCount(5)
    await expect(table.locator('[data-watchlist-row="QAFAIL"] [data-axis] [data-reason="Unavailable"]')).toHaveCount(5)
    await expect(page.getByRole('heading', { level: 3, name: 'Some scores didn’t load' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()

    // Beside the list, each dimension across it: the whole list counts, so missing scores show.
    const strip = (key: string) => page.locator(`[data-strip="${key}"]`)
    await expect(strip('value').locator('[data-strip-count]')).toHaveText('4/6')
    await expect(strip('income').locator('[data-strip-count]')).toHaveText('3/6')
    // With nothing picked, nothing is lit: each strip shows the list's median.
    await expect(table.locator('[data-watchlist-row][data-active]')).toHaveCount(0)
    await expect(page.locator('[data-watchlist-strips] [data-marker]')).toHaveCount(0)
    await expect(strip('value').locator('[data-median]')).toHaveAttribute('data-median', '68')
    await expect(strip('value').getByRole('img')).toHaveAccessibleName(/median 68/)
    // Pointing at a column lights its petal in the key and in every rose.
    await table.locator('[data-watchlist-row="QAM"] [data-axis="health"]').hover()
    await expect(table.locator('[data-rose-key] [data-key-petal="health"]')).toHaveAttribute('data-lit', 'true')
    await expect(table.locator('[data-watchlist-row="QAS"] [data-petal="health"]')).toHaveAttribute('data-lit', 'true')
    await page.mouse.move(0, 0)

    // The sort control orders by a dimension, highest first, unscored last; List restores your order.
    await page.getByRole('radio', { name: 'Value' }).click()
    const value = page.getByRole('columnheader', { name: 'Value', exact: true })
    await expect(value).toHaveAttribute('aria-sort', 'descending')
    await expect(table.locator('[data-watchlist-row]').first()).toHaveAttribute('data-watchlist-row', 'QAK')
    await expect(table.locator('[data-watchlist-row]').last()).toHaveAttribute('data-watchlist-row', 'QAFAIL')
    await expect(table.locator('[data-rose-key] [data-key-petal="value"]')).toHaveAttribute('data-lit', 'true')

    // Pointing at a row or focusing it lights it in the strips; pressing its rose keeps it lit.
    await table.locator('[data-watchlist-row="QAM"]').hover()
    await expect(table.locator('[data-watchlist-row="QAM"]')).toHaveAttribute('data-active', 'true')
    await expect(strip('health').locator('[data-marker]')).toHaveAttribute('data-marker', 'QAM')
    // The lit company's place sits beside its dot and in the strip's name.
    await expect(strip('value').locator('[data-place]')).toHaveText('3rd of 4')
    await expect(strip('value').getByRole('img')).toHaveAccessibleName(/QAM 64, 3rd of 4/)
    await page.getByRole('button', { name: 'Highlight QAS' }).click()
    await page.mouse.move(0, 0)
    await expect(page.getByRole('button', { name: 'Highlight QAS' })).toHaveAttribute('aria-pressed', 'true')
    await expect(strip('value').locator('[data-marker]')).toHaveAttribute('data-marker', 'QAS')
    // QAS has no Income score: the strip names it with the missing mark and keeps it off the scale.
    await expect(strip('income').locator('[data-strip-missing]')).toHaveText('QAS')
    await expect(strip('income').getByRole('button', { name: 'QAS Income: Not scored' })).toBeVisible()
    await expect(strip('income').locator('[data-marker]')).toHaveCount(0)
    await expect(strip('income').getByRole('img')).toHaveAccessibleName(/QAS no score/)
    // The legend names the pinned company with a chip that unpins it.
    await expect(page.getByRole('button', { name: 'Unpin QAS' })).toBeVisible()
    await table.locator('[data-watchlist-row="QAL"] a').first().focus()
    await expect(strip('value').locator('[data-marker]')).toHaveAttribute('data-marker', 'QAL')
    // A tick in a strip lights its row.
    await strip('momentum').locator('[data-tick="QAK"]').hover()
    await expect(table.locator('[data-watchlist-row="QAK"]')).toHaveAttribute('data-active', 'true')

    await page.getByRole('radio', { name: 'List' }).click()
    await expect(value).not.toHaveAttribute('aria-sort', 'descending')
    await expect(table.locator('[data-watchlist-row]').first()).toHaveAttribute('data-watchlist-row', 'QAS')

    for (const size of [VIEWPORTS.mobile, { width: 320, height: 640 }]) {
      await page.setViewportSize(size)
      expect(await sidewaysOverflow(page), `watchlist overflows at ${size.width}px`).toBeLessThanOrEqual(0)
    }
    // On a phone the strips come before the rows.
    await page.setViewportSize(VIEWPORTS.mobile)
    const stripsBox = await page.locator('[data-watchlist-strips]').boundingBox()
    const firstRowBox = await table.locator('[data-watchlist-row]').first().boundingBox()
    expect(stripsBox && firstRowBox && stripsBox.y < firstRowBox.y, 'strips above the rows at 390px').toBe(true)
    // While a company is pinned there, the strips stay on screen as the rows
    // scroll: at the top once the header slides away on scroll down.
    await table.locator('[data-watchlist-row]').last().scrollIntoViewIfNeeded()
    await expect.poll(async () => Math.round((await page.locator('[data-watchlist-strips]').boundingBox())?.y ?? -1)).toBe(0)
    await page.getByRole('button', { name: 'Unpin QAS' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Highlight QAS' })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('[data-unpin]')).toHaveCount(0)
    // Unpinning hands focus back to the company's rose.
    await expect(page.getByRole('button', { name: 'Highlight QAS' })).toBeFocused()
    await page.setViewportSize(VIEWPORTS.desktop)

    expect(errors).toEqual([])
  })

  test.describe('on a touch phone', () => {
    test.use({ viewport: VIEWPORTS.mobile, hasTouch: true, isMobile: true })

    test('watchlist: a pinned row is never under the strips, and the header comes back', async ({ page }) => {
      const errors = collectConsoleErrors(page)
      await scenario('many')
      await signIn(page)
      await companiesPage(page, 'closed')
      await page.goto('/dashboard/watchlist')
      const table = page.getByRole('table', { name: 'Watchlist' })
      const panel = page.locator('[data-watchlist-strips]')
      const header = page.locator('.site-header')
      await expect(table.locator('[data-watchlist-row]')).toHaveCount(12)
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 })
        expect(await sidewaysOverflow(page), `watchlist overflows at ${width}px on touch`).toBeLessThanOrEqual(0)
      }
      await page.setViewportSize(VIEWPORTS.mobile)

      // The key to the roses sits in the strips' legend, not on a row of its own.
      await expect(panel.locator('[data-rose-key]')).toBeVisible()
      await expect(table.locator('[data-rose-key]')).toBeHidden()
      const letter = await panel.locator('[data-rose-key] text').first().boundingBox()
      expect(letter && letter.height >= 11, 'key letters at least 11 px').toBe(true)
      // Nothing lit yet: the legend says the roses can be pressed.
      await expect(panel.locator('[data-pick-hint]')).toHaveText('Tap a rose')
      // Research links are touch-sized.
      for (const link of await table.locator('[data-watchlist-row="QAS"] [data-research-links] a').all()) {
        expect((await link.boundingBox())?.height ?? 0, 'research link height').toBeGreaterThanOrEqual(24)
      }
      const before = (await panel.boundingBox())?.height ?? 0

      // A row near the top of the screen, with the strips scrolled away above it.
      const target = table.locator('[data-watchlist-row="QAD"]')
      await target.evaluate((row) => window.scrollBy(0, row.getBoundingClientRect().top - 140))
      await page.waitForTimeout(700)
      await page.getByRole('button', { name: 'Highlight QAD' }).tap()
      await expect(page.getByRole('button', { name: 'Highlight QAD' })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('button', { name: 'Unpin QAD' })).toBeVisible()
      // The row settles just below the strips, which sit just below the header.
      await expect.poll(async () => {
        const [row, strips, bar] = await Promise.all([target.boundingBox(), panel.boundingBox(), header.boundingBox()])
        if (!row || !strips || !bar) return 'missing'
        if (Math.round(strips.y) !== Math.round(bar.y + bar.height)) return `strips at ${strips.y}, header ends ${bar.y + bar.height}`
        return row.y >= strips.y + strips.height ? 'clear' : `row at ${row.y}, strips end ${strips.y + strips.height}`
      }, { timeout: 5_000 }).toBe('clear')
      // Lighting a company keeps the legend on one line: the strips keep their height.
      expect(Math.abs(((await panel.boundingBox())?.height ?? 0) - before), 'panel height change on pin').toBeLessThanOrEqual(1)

      // Scrolling down tucks the header away and the strips move up with it;
      // scrolling up brings both back.
      await page.evaluate(() => window.scrollBy(0, 600))
      await expect.poll(async () => Math.round((await panel.boundingBox())?.y ?? -1)).toBe(0)
      await page.evaluate(() => window.scrollBy(0, -200))
      await expect.poll(async () => {
        const [strips, bar] = await Promise.all([panel.boundingBox(), header.boundingBox()])
        return strips && bar && bar.y >= 0 && Math.round(strips.y) === Math.round(bar.y + bar.height)
      }).toBe(true)

      // The chip unpins.
      await page.getByRole('button', { name: 'Unpin QAD' }).tap()
      await expect(page.getByRole('button', { name: 'Highlight QAD' })).toHaveAttribute('aria-pressed', 'false')
      expect(errors).toEqual([])
    })

    // Small phones: the strips stay one line per dimension, and stick only
    // when they leave the rows more than half the screen.
    for (const size of [
      { width: 320, height: 568 },
      { width: 360, height: 640 },
      { width: 375, height: 667 },
      { width: 390, height: 844 },
    ]) {
      test(`watchlist: a pinned row stays in view below the strips at ${size.width}×${size.height}`, async ({ page }, testInfo) => {
        const errors = collectConsoleErrors(page)
        await scenario('many')
        await signIn(page)
        await companiesPage(page, 'closed')
        await page.setViewportSize(size)
        await page.goto('/dashboard/watchlist')
        const table = page.getByRole('table', { name: 'Watchlist' })
        const panel = page.locator('[data-watchlist-strips]')
        await expect(table.locator('[data-watchlist-row]')).toHaveCount(12)
        expect(await sidewaysOverflow(page), `watchlist overflows at ${size.width}px`).toBeLessThanOrEqual(0)
        const before = (await panel.boundingBox())?.height ?? 0
        // One line per strip at every phone width: name and count beside the scale, no label row above it.
        for (const box of await Promise.all((await panel.locator('[data-strip]').all()).map((item) => item.boundingBox()))) {
          expect(box?.height ?? 0, `strip height at ${size.width}px`).toBeLessThanOrEqual(56)
        }

        const target = table.locator('[data-watchlist-row="QAD"]')
        await target.evaluate((row) => window.scrollBy(0, row.getBoundingClientRect().top - 140))
        await page.waitForTimeout(700)
        const rose = page.getByRole('button', { name: 'Highlight QAD' })
        await rose.tap()
        await expect(rose).toHaveAttribute('aria-pressed', 'true')
        const stick = await page.locator('[data-watchlist-view="profiles"] > [data-stick]').getAttribute('data-stick')
        const height = (await panel.boundingBox())?.height ?? 0
        testInfo.annotations.push({ type: 'strips', description: `${size.width}×${size.height}: ${Math.round(height)} px, stick ${stick}` })
        expect(Math.abs(height - before), 'panel height change on pin').toBeLessThanOrEqual(1)
        // Sticking strips never take more than 45 % of the screen.
        expect(stick === 'true', `strips stick at ${size.width}×${size.height}`).toBe(height <= size.height * 0.45)
        // The pinned row is below the strips, its rose and name on screen.
        await expect.poll(async () => {
          const [row, strips, button] = await Promise.all([target.boundingBox(), panel.boundingBox(), rose.boundingBox()])
          if (!row || !strips || !button) return 'missing'
          if (row.y < strips.y + strips.height) return `row at ${row.y}, strips end ${strips.y + strips.height}`
          if (button.y < 0 || button.y + button.height > size.height) return `rose at ${button.y}`
          return 'clear'
        }, { timeout: 5_000 }).toBe('clear')
        expect(await sidewaysOverflow(page), `watchlist overflows pinned at ${size.width}px`).toBeLessThanOrEqual(0)

        await page.getByRole('button', { name: 'Unpin QAD' }).tap()
        await expect(rose).toHaveAttribute('aria-pressed', 'false')
        await expect(rose).toBeFocused()
        expect(errors).toEqual([])
      })
    }
  })

  for (const access of ['open', 'closed'] as const) test(`watchlist: empty and failed, with /companies ${access}`, async ({ page }) => {
    await scenario('empty')
    await signIn(page)
    if (access === 'closed') await companiesPage(page, access)
    await page.goto('/dashboard/watchlist')
    await expect(page.getByRole('heading', { level: 1, name: 'No companies saved yet' })).toBeVisible()
    await expectFindCompanyOpensSearch(page)

    await scenario('error')
    await page.goto('/dashboard/watchlist')
    await expect(page.getByRole('heading', { level: 1, name: 'Your watchlist didn’t load' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  })

  test('old personal addresses lead to their new places', async ({ page }) => {
    await scenario('several')
    await signIn(page)
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/dashboard\/watchlist$/)
    await page.goto('/dashboard/alerts')
    await expect(page).toHaveURL(/\/alerts$/)
    await page.goto(`/dashboard/ai-research/${RUN_ID}`)
    await expect(page).toHaveURL(new RegExp(`/dashboard/research/${RUN_ID}$`))
  })

  test('saved research: newest first, dated, one line each', async ({ page }) => {
    const errors = collectConsoleErrors(page)
    await scenario('several')
    await signIn(page)
    await page.setViewportSize(VIEWPORTS.desktop)
    await page.goto('/dashboard/research')
    await expect(page.getByRole('heading', { level: 1, name: 'Saved research' })).toBeVisible()
    await expect(page.locator('[data-research-count]')).toHaveText('4')
    const runs = page.locator('[data-run]')
    await expect(runs).toHaveCount(4)
    const first = runs.first()
    await expect(first.locator('time')).toHaveAttribute('datetime', '2026-11-28T14:12:00Z')
    await expect(first.locator('time')).toHaveText(/^Nov 28, (2026, )?14:12 UTC$/)
    await expect(page.getByRole('link', { name: 'Compare variants' })).toHaveCount(0)
    await expect(first.locator('[data-run-sources]')).toHaveText('3')
    await expect(page.locator('[data-run-status="failed"]')).toHaveText('Unfinished')
    await expect(page.locator('[data-run-status="started"]')).toHaveText('Writing')
    for (const size of [VIEWPORTS.mobile, { width: 320, height: 640 }]) {
      await page.setViewportSize(size)
      expect(await sidewaysOverflow(page), `saved research overflows at ${size.width}px`).toBeLessThanOrEqual(0)
    }
    await first.getByRole('link', { name: /What changed in the latest quarter/ }).click()
    await expect(page).toHaveURL(new RegExp(`/dashboard/research/${RUN_ID}$`))
    expect(errors).toEqual([])
  })

  test('saved research: empty and failed', async ({ page }) => {
    await scenario('empty')
    await signIn(page)
    await page.goto('/dashboard/research')
    await expect(page.getByRole('heading', { level: 1, name: 'No saved research yet' })).toBeVisible()
    await expectFindCompanyOpensSearch(page)

    await scenario('error')
    await page.goto('/dashboard/research')
    await expect(page.getByRole('heading', { level: 1, name: 'Saved research didn’t load' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  })

  test('saved answer: question, answer, sources', async ({ page }) => {
    await scenario('several')
    await signIn(page)
    await page.goto(`/dashboard/research/${RUN_ID}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('What changed in the latest quarter, and does it alter the long-term case?')
    await expect(page.locator('[data-run-answer] p')).toHaveCount(2)
    await expect(page.locator('[data-run-sources] li')).toHaveCount(3)
    // Same date format as the list; the model is named, the prompt label is not repeated.
    await expect(page.locator('header time')).toHaveText(/^Nov 28, (2026, )?14:12 UTC$/)
    await expect(page.getByRole('complementary').getByText('Prompt', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('complementary').getByText('Model', { exact: true })).toBeVisible()
    for (const size of [VIEWPORTS.mobile, { width: 320, height: 640 }]) {
      await page.setViewportSize(size)
      expect(await sidewaysOverflow(page), `saved answer overflows at ${size.width}px`).toBeLessThanOrEqual(0)
    }
    await expect(page.getByRole('link', { name: 'Ask again' })).toHaveAttribute('href', '/stocks/QAM/ai-research')
    await expect(page.getByRole('link', { name: 'Saved research' })).toHaveAttribute('href', '/dashboard/research')

    await page.goto(`/dashboard/research/${FAILED_RUN_ID}`)
    await expect(page.getByRole('heading', { level: 3, name: 'This answer didn’t finish' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: 'Ask again' }).first()).toHaveAttribute('href', '/stocks/QAL/ai-research')

    await page.goto(`/dashboard/research/${STARTED_RUN_ID}`)
    await expect(page.getByRole('heading', { level: 3, name: 'Answer still being written' })).toBeVisible()
  })

  test('capture every personal screen', async ({ page }) => {
    test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 only')
    test.setTimeout(10 * 60_000)
    await signIn(page)
    const screens: Array<{ name: string; scenario: Scenario; path: string }> = [
      { name: 'watchlist', scenario: 'several', path: '/dashboard/watchlist' },
      { name: 'watchlist-scored', scenario: 'scored', path: '/dashboard/watchlist' },
      { name: 'watchlist-empty', scenario: 'empty', path: '/dashboard/watchlist' },
      { name: 'watchlist-error', scenario: 'error', path: '/dashboard/watchlist' },
      { name: 'research', scenario: 'several', path: '/dashboard/research' },
      { name: 'research-empty', scenario: 'empty', path: '/dashboard/research' },
      { name: 'research-error', scenario: 'error', path: '/dashboard/research' },
      { name: 'research-detail', scenario: 'several', path: `/dashboard/research/${RUN_ID}` },
      { name: 'research-detail-failed', scenario: 'several', path: `/dashboard/research/${FAILED_RUN_ID}` },
      { name: 'research-detail-started', scenario: 'several', path: `/dashboard/research/${STARTED_RUN_ID}` },
    ]
    mkdirSync(captureDir, { recursive: true })
    const words: Record<string, { page: number; main: number }> = {}
    for (const screen of screens) {
      await scenario(screen.scenario)
      for (const [viewport, size] of Object.entries(VIEWPORTS)) {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.setViewportSize(size)
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
          await page.goto(screen.path)
          await page.waitForLoadState('networkidle')
          const file = `${captureDir}/${screen.name}-${viewport}-${colorScheme}`
          await page.screenshot({ path: `${file}.png` })
          await page.screenshot({ path: `${file}-full.png`, fullPage: true })
          if (colorScheme === 'light') words[`${screen.name}-${viewport}`] = await visibleWords(page)
        }
      }
    }
    writeFileSync(`${captureDir}/words.json`, `${JSON.stringify(words, null, 2)}\n`)
  })

  /**
   * WATCHLIST_CAPTURE=1: the watchlist for design review, with four and
   * twelve companies, at 1440×900 and 390×844 (a touch context) in both
   * themes, plus a company pinned on a sorted list and, on a phone, one pinned
   * from the middle of the list. Asserts nothing about the design.
   */
  test('capture the watchlist views', async ({ browser, baseURL }) => {
    test.skip(!watchlistCapture, 'WATCHLIST_CAPTURE=1 only')
    test.setTimeout(10 * 60_000)
    const views = ['A']
    const paths: Record<string, string> = { A: '/dashboard/watchlist' }
    const words: Record<string, { page: number; main: number }> = {}
    // The phone captures come from a touch context, so touch-only affordances show.
    for (const [viewport, size] of Object.entries(VIEWPORTS)) {
      const touch = viewport === 'mobile'
      const context = await browser.newContext({ baseURL, viewport: size, hasTouch: touch, isMobile: touch })
      const signedIn = await context.newPage()
      await signIn(signedIn)
      await companiesPage(signedIn, 'closed')
      await signedIn.close()
      let page = signedIn
      // A mouse click in a touch context switches Chromium to a fine pointer, so touch taps.
      const press = (name: string, role: 'button' | 'radio' = 'button') => {
        const target = page.getByRole(role, { name })
        return touch ? target.tap() : target.click()
      }
      for (const view of views) {
        const dir = `${watchlistCaptureDir}/${view}`
        mkdirSync(dir, { recursive: true })
        for (const [count, name] of [['4', 'scored'], ['12', 'many']] as const) {
          await scenario(name)
          for (const colorScheme of ['light', 'dark'] as const) {
            // A full-page shot ends Chromium's touch emulation for its page, so
            // each round gets a fresh page and takes the full page last.
            page = await context.newPage()
            await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
            await page.goto(paths[view])
            await page.waitForLoadState('networkidle')
            if (!touch) await page.mouse.move(0, 0)
            const file = `${dir}/${count}-${viewport}-${colorScheme}`
            await page.screenshot({ path: `${file}.png` })
            if (colorScheme === 'light') words[`${view}-${count}-${viewport}`] = await visibleWords(page)
            if (view === 'A') {
              // A company pinned on a sorted list.
              await press('Value', 'radio')
              await press('Highlight QAL')
              if (!touch) await page.mouse.move(0, 0)
              await page.waitForTimeout(300)
              await page.screenshot({ path: `${file}-pinned.png` })
              if (touch && count === '12') {
                // Pinning a row near the top of the screen, with the strips scrolled away above it.
                await press('Unpin QAL')
                await page.evaluate(() => window.scrollTo(0, 0))
                const row = page.locator('[data-watchlist-row="QAD"]')
                await row.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 140))
                await page.waitForTimeout(300)
                await page.screenshot({ path: `${file}-before-pin.png` })
                await press('Highlight QAD')
                await page.waitForTimeout(600)
                await page.screenshot({ path: `${file}-pinned-scrolled.png` })
              }
            }
            await page.goto(paths[view])
            await page.waitForLoadState('networkidle')
            if (!touch) await page.mouse.move(0, 0)
            await page.screenshot({ path: `${file}-full.png`, fullPage: true })
            await page.close()
          }
        }
      }
      await context.close()
    }
    writeFileSync(`${watchlistCaptureDir}/words.json`, `${JSON.stringify(words, null, 2)}\n`)
  })

  /**
   * WATCHLIST_CAPTURE=1 also captures view A with twelve companies on small
   * phones (touch, both themes): a company pinned from near the top of the
   * screen, then the list scrolled on with it pinned, with the strips' height
   * and whether they stick in phones.json. Asserts nothing about the design.
   */
  test('capture the pinned watchlist on small phones', async ({ browser, baseURL }) => {
    test.skip(!watchlistCapture, 'WATCHLIST_CAPTURE=1 only')
    test.setTimeout(10 * 60_000)
    const dir = `${watchlistCaptureDir}/A/phones`
    mkdirSync(dir, { recursive: true })
    const metrics: Record<string, unknown> = {}
    await scenario('many')
    for (const size of [
      { width: 320, height: 568 },
      { width: 360, height: 640 },
      { width: 375, height: 667 },
      { width: 390, height: 844 },
    ]) {
      const context = await browser.newContext({ baseURL, viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })
      const signedIn = await context.newPage()
      await signIn(signedIn)
      await companiesPage(signedIn, 'closed')
      await signedIn.close()
      for (const colorScheme of ['light', 'dark'] as const) {
        const page = await context.newPage()
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        await page.goto('/dashboard/watchlist')
        await page.waitForLoadState('networkidle')
        const file = `${dir}/${size.width}x${size.height}-${colorScheme}`
        await page.screenshot({ path: `${file}-load.png` })
        const row = page.locator('[data-watchlist-row="QAD"]')
        await row.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 140))
        await page.waitForTimeout(300)
        await page.getByRole('button', { name: 'Highlight QAD' }).tap()
        await page.waitForTimeout(600)
        await page.screenshot({ path: `${file}-pinned.png` })
        // The strips close up (3× device pixels), wherever they are on the page.
        const stuck = (await page.locator('[data-stick]').getAttribute('data-stick')) === 'true'
        await page.locator('[data-watchlist-strips]').screenshot({ path: `${file}-strips.png` })
        if (!stuck) {
          // Back to where the reader pinned it.
          await row.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 140))
          await page.waitForTimeout(600)
        }
        const read = () => page.evaluate(() => {
          const box = (selector: string) => {
            const rect = document.querySelector(selector)?.getBoundingClientRect()
            return rect ? { top: Math.round(rect.top), bottom: Math.round(rect.bottom), height: Math.round(rect.height) } : null
          }
          return {
            scrollY: Math.round(window.scrollY),
            stick: document.querySelector<HTMLElement>('[data-stick]')?.dataset.stick ?? null,
            header: box('.site-header'),
            panel: box('[data-watchlist-strips]'),
            pinnedRow: box('[data-watchlist-row="QAD"]'),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          }
        })
        const pinned = await read()
        await page.evaluate(() => window.scrollBy(0, 400))
        await page.waitForTimeout(600)
        await page.screenshot({ path: `${file}-pinned-scrolled.png` })
        metrics[`${size.width}x${size.height}-${colorScheme}`] = { pinned, scrolled: await read() }
        await page.close()
      }
      await context.close()
    }
    writeFileSync(`${dir}/phones.json`, `${JSON.stringify(metrics, null, 2)}\n`)
  })
})
