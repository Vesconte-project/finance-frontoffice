import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * States outside Model Lab, drawn by PromptPanel from lib/state-copy.ts.
 *
 * The route states (/screener, /markets) are page panels below the fixed header
 * with no horizontal scroll; the ticker states sit inline under the company
 * header. With PLAYWRIGHT_CAPTURE=1 the spec also writes the review screenshots
 * (desktop and phone, light and dark) and the words visible in the first
 * viewport to STATES_CAPTURE_DIR, labelled STATES_CAPTURE_LABEL (before/after).
 */

const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const captureDir = process.env.STATES_CAPTURE_DIR || 'test-results/redesign-states'
const captureLabel = process.env.STATES_CAPTURE_LABEL || 'after'

/**
 * Console errors and page errors, minus Clerk's development-key warning (and
 * nothing else from Clerk). A test
 * that drives a failure on purpose names the one server log `next dev` replays
 * for it (`expected`); every other error still fails the test.
 */
const CLERK_DEV_KEYS = /^Clerk: Clerk has been loaded with development keys\./

function trackErrors(page: Page, expected: RegExp[] = []) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (CLERK_DEV_KEYS.test(text) || expected.some((pattern) => pattern.test(text))) return
    errors.push(text)
  })
  return errors
}

/** The summary failure `next dev` replays from the server for one ticker. */
const summaryFailed = (ticker: string) => new RegExp(`\\[stock-page\\] required summary unavailable[\\s\\S]*\\bticker: ${ticker}\\b`)

/** Whether this fixture run publishes the free weekly ranking, which decides the way out. */
async function weeklyPublished(page: Page) {
  await page.goto('/picks/weekly')
  return (await page.locator('[data-weekly-cut]').getAttribute('data-weekly-cut')) === 'ok'
}

for (const route of [
  { path: '/screener', title: 'Signals aren’t published yet' },
  { path: '/markets', title: 'Market direction isn’t published yet' },
]) {
  test(`${route.path} is one page state, clear of the header, with no sideways scroll`, async ({ page }) => {
    test.setTimeout(120_000)
    const errors = trackErrors(page)
    const published = await weeklyPublished(page)
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route.path, { waitUntil: 'load' })
      const panel = page.locator('[data-prompt-panel][data-surface="page"][data-status="empty"]')
      await expect(panel).toHaveCount(1)
      const title = panel.getByRole('heading', { level: 1, name: route.title })
      await expect(title).toBeVisible()
      const header = await page.getByRole('banner').first().boundingBox()
      const box = await panel.boundingBox()
      expect(header && box).toBeTruthy()
      expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height + 16)
      // The panel sits inside the page gutter.
      expect(box!.x).toBeGreaterThanOrEqual(16)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width - 16)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    // The way out: the weekly ranking when it has rows, else the company search; never a Pro gate.
    await expect(page.locator('main a[href^="/picks/long-term"], main a[href^="/picks/income"], main a[href^="/picks/short-term"]')).toHaveCount(0)
    if (published) {
      await expect(page.getByRole('link', { name: 'Open weekly ranking' })).toHaveAttribute('href', '/picks/weekly')
    } else {
      await expect(page.getByRole('link', { name: /ranking/i })).toHaveCount(0)
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(route.path, { waitUntil: 'load' })
        await page.getByRole('button', { name: 'Find a company' }).click()
        // Wide: the header field takes focus. Narrow: the header's search opens.
        if (width >= 768) await expect(page.locator('[data-header-search] input')).toBeFocused()
        else await expect(page.locator('button[aria-controls="site-header-search"]')).toHaveAttribute('aria-expanded', 'true')
      }
    }
    expect(errors).toEqual([])
  })
}

test('every Signals URL of a company opens its overview while Signals are unpublished', async ({ request }) => {
  test.setTimeout(60_000)
  for (const path of ['/stocks/QAS/signals', '/stocks/qas/signal-history', '/stocks/QAS/performance', '/stocks/QAS/indicators?family=trend']) {
    const response = await request.get(path, { maxRedirects: 0 })
    // Temporary: once Signals are published these paths lead to the tab again.
    expect(response.status(), path).toBe(307)
    expect(new URL(response.headers()['location'] ?? '', 'http://x').pathname.toUpperCase(), path).toBe('/STOCKS/QAS')
  }
})

test('an unknown ticker fails closed with the inline error', async ({ page }) => {
  test.setTimeout(60_000)
  const errors = trackErrors(page, [summaryFailed('NOFIXTURE')])
  await page.goto('/stocks/NOFIXTURE')
  const panel = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
  await expect(panel.getByRole('heading', { level: 3, name: 'NOFIXTURE didn’t load' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.waitForTimeout(1500)
  expect(errors).toEqual([])
})

test('a company page over its limit invites a free account, signed out', async ({ page }) => {
  test.setTimeout(60_000)
  const errors = trackErrors(page, [summaryFailed('QALIMIT')])
  await page.goto('/stocks/QALIMIT')
  const panel = page.locator('[data-prompt-panel][data-surface="inline"][data-status="invite"]')
  await expect(panel.getByRole('heading', { level: 3, name: 'Keep reading with an account' })).toBeVisible()
  await expect(panel).toContainText('More company pages open in about 3 hours without an account.')
  await expect(panel.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/sign-up?redirect_url=%2Fstocks%2FQALIMIT')
  await expect(panel.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in?redirect_url=%2Fstocks%2FQALIMIT')
  await expect(panel.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('company pages link to no Signals tab while Signals are unpublished', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/stocks/QAS')
  const nav = page.getByRole('navigation', { name: 'Ticker research' })
  await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Signals', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Indicator details/ })).toHaveCount(0)
  // A Signals URL opens the overview.
  await page.goto('/stocks/QAS/signals')
  await expect(page).toHaveURL(/\/stocks\/QAS$/)
  await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('a route that throws draws the real route error boundary', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/qa/route-error')
  const panel = page.locator('[data-prompt-panel][data-surface="page"][data-status="error"]')
  await expect(panel.getByRole('heading', { level: 1, name: 'This page didn’t load' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/')
})

test('a research tab whose data failed is the inline error, under the company header', async ({ page }) => {
  test.setTimeout(60_000)
  // The fixture's converted summary fails; the plain one behind the company header works.
  await page.goto('/stocks/QAS/business?currency=KRW')
  const panel = page.locator('[data-prompt-panel][data-surface="inline"][data-status="error"]')
  await expect(panel.getByRole('heading', { level: 3, name: 'QAS research didn’t load' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Ticker research' })).toBeVisible()
})

/* ---------------------------------------------------------------- capture */

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const

const SCHEMES = ['light', 'dark'] as const

/**
 * `mode`: the fixture run a shot needs (see e2e/picks-gate.spec.ts): `ranked` with
 * E2E_STUB_PICKS=ranked, `platform` with E2E_PLATFORM=1; otherwise the default run.
 */
type Mode = 'default' | 'ranked' | 'platform'
type Shot = { slug: string; path: string; open?: (page: Page) => Promise<void>; mode?: Mode; fullPage?: boolean }
const MODE: Mode = process.env.E2E_PLATFORM === '1' ? 'platform' : process.env.E2E_STUB_PICKS === 'ranked' ? 'ranked' : 'default'

async function openChart(page: Page) {
  await page.getByRole('button', { name: 'Expand chart' }).click()
  const dialog = page.getByRole('dialog', { name: 'QAS' })
  await expect(dialog).toBeVisible()
  return dialog
}

const SHOTS: Shot[] = [
  { slug: 'screener', path: '/screener' },
  { slug: 'markets', path: '/markets' },
  { slug: 'ticker-failed', path: '/stocks/NOFIXTURE' },
  { slug: 'company-limit-signed-out', path: '/stocks/QALIMIT' },
  // Signed in needs Clerk, which browser QA does not run: the gallery draws the catalog entry.
  { slug: 'company-limit-plan-gallery', path: '/qa/states?id=company.limit.plan' },
  // The real boundaries: a route that throws, and a research tab whose own read fails.
  { slug: 'route-failed', path: '/qa/route-error' },
  { slug: 'research-failed', path: '/stocks/QAS/business?currency=KRW' },
  { slug: 'picks-weekly-unpublished', path: '/picks/weekly' },
  // Without E2E_STUB_PICKS the summary is missing, so this is the failed ranking.
  { slug: 'picks-failed', path: '/picks/long-term' },
  { slug: 'picks-locked-rows', path: '/picks/long-term', mode: 'ranked' },
  { slug: 'picks-empty', path: '/picks/income', mode: 'ranked' },
  // The account refuses a signed-out reader (401) through the platform session.
  { slug: 'picks-pro-only', path: '/picks/long-term', mode: 'platform' },
  // Signed in needs Clerk, which browser QA does not run: the gallery draws the catalog entry.
  { slug: 'picks-pro-only-signed-in-gallery', path: '/qa/states?id=picks.pro-only' },
  { slug: 'picks-locked-rows-signed-in-gallery', path: '/qa/states?id=picks.locked-rows' },
  // Every block state the routes above do not reach, as the gallery draws it.
  ...[
    'atlas-place.signed-out',
    'research.failed',
    'panels.empty',
    'company.failed',
    'company.limit.signed-out',
    'company.prices.failed',
    'company.prices.empty',
    'picks.failed',
    'picks.empty',
    'picks.weekly.unpublished',
    'chart.events.failed',
  ].map((id) => ({ slug: `gallery-${id.replaceAll('.', '-')}`, path: `/qa/states?id=${id}` })),
  // Every catalog entry on one sheet.
  { slug: 'gallery-sheet', path: '/qa/states?sheet=1', fullPage: true },
  {
    slug: 'export-signed-out',
    path: '/stocks/QAK',
    open: async (page) => {
      if ((page.viewportSize()?.width ?? 0) < 768) {
        await page.locator('[data-ticker-chrome="ready"]').getByRole('button', { name: 'Menu' }).click()
      }
      await page.getByRole('button', { name: 'Export QAK data as CSV' }).click()
      await expect(page.getByRole('dialog', { name: /Export QAK/ })).toBeVisible()
    },
  },
  {
    slug: 'chart-indicator',
    path: '/stocks/QAS',
    open: async (page) => {
      // Pressed once its series have settled, so the shot shows RSI's real state, not "Loading".
      const series = page.waitForResponse((response) => response.url().includes('/api/stocks/QAS/technical-series'))
      const dialog = await openChart(page)
      await series
      await dialog.getByRole('button', { name: 'RSI', exact: true }).click({ force: true })
      await expect(dialog.getByRole('status').filter({ hasText: 'RSI' })).not.toContainText('Loading')
    },
  },
  {
    slug: 'chart-intraday',
    path: '/stocks/QAS',
    open: async (page) => {
      const dialog = await openChart(page)
      await dialog.getByRole('button', { name: /^1D/ }).click({ force: true })
    },
  },
  {
    slug: 'chart-events',
    path: '/stocks/QAS',
    open: async (page) => {
      await page.route('**/api/stocks/QAS/chart-events', (route) => route.fulfill({ status: 500, json: { detail: 'unavailable' } }))
      const dialog = await openChart(page)
      await dialog.locator('[data-events-toggle]').click({ force: true })
    },
  },
  {
    slug: 'atlas-pro',
    path: '/markets/network',
    open: async (page) => {
      await expect(page.getByRole('application', { name: /Relationship atlas/ })).toBeVisible({ timeout: 30_000 })
      await page.getByRole('button', { name: 'Earlier weeks: Pro' }).click()
      await expect(page.getByRole('dialog', { name: /A year of history/ })).toBeVisible()
    },
  },
]

/** Words a reader can see in the first viewport, outside the site header. */
function visibleWords(page: Page) {
  return page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const words: string[] = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      if (!parent || parent.closest('.site-header, script, style, [aria-hidden="true"], .sr-only')) continue
      const style = getComputedStyle(parent)
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0 || rect.bottom <= 0 || rect.top >= window.innerHeight) continue
      words.push(...(node.textContent ?? '').split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)))
    }
    return words.length
  })
}

if (capture) {
  for (const shot of SHOTS.filter((entry) => (entry.mode ?? 'default') === MODE)) {
    test(`capture ${shot.slug}`, async ({ page }) => {
      test.setTimeout(240_000)
      fs.mkdirSync(captureDir, { recursive: true })
      const counts: Record<string, number> = {}
      for (const scheme of SCHEMES) {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        for (const viewport of VIEWPORTS) {
          await page.setViewportSize({ width: viewport.width, height: viewport.height })
          await page.goto(shot.path, { waitUntil: 'load' })
          await expect(page.locator('body')).toBeVisible()
          if (shot.open) {
            try {
              await shot.open(page)
            } catch (error) {
              // A "before" capture of a state that main draws differently still gets its picture.
              console.warn(`${shot.slug}: ${(error as Error).message.split('\n')[0]}`)
            }
          }
          await page.evaluate(() => document.fonts.ready)
          // `next dev` marks a thrown route error with its own badge; the reader never sees it.
          await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })
          await page.waitForTimeout(700)
          const name = `${captureLabel}-${shot.slug}-${viewport.name}-${scheme}`
          counts[`${viewport.name}-${scheme}`] = await visibleWords(page)
          await page.screenshot({ path: path.join(captureDir, `${name}.png`), fullPage: shot.fullPage ?? false })
        }
      }
      fs.writeFileSync(path.join(captureDir, `${captureLabel}-${shot.slug}-words.json`), JSON.stringify(counts, null, 2))
    })
  }
}
