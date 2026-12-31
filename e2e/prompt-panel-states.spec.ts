import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { hydrated } from './fixtures/hydrated'

/*
 * Every PromptPanel status on every surface, from the copy catalog, through the
 * gated gallery at /qa/states. Checks the anatomy, the copy budgets as rendered,
 * console errors and overflow down to 320 px. With PLAYWRIGHT_CAPTURE or
 * STATE_SCREENSHOTS=<dir> it also saves one screenshot per state, viewport and
 * theme, and the word counts, for visual review.
 */

const STATUSES = ['invite', 'locked', 'error', 'empty'] as const
const SURFACES = ['dialog', 'page', 'inline', 'overlay'] as const
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const
const SCHEMES = ['light', 'dark'] as const
/**
 * No route is locked whole: a locked ranking keeps its frame (docs/design/design-system.md,
 * "States"). An overlay pictures a gated block, so only locked uses it today.
 */
const unused = (surface: string, status: string) =>
  (surface === 'page' && status === 'locked') || (surface === 'overlay' && status !== 'locked')
const HEADING: Record<(typeof SURFACES)[number], string> = { dialog: 'h2', page: 'h1', inline: 'h3', overlay: 'h3' }
/** The constellation's field: the full header, or the inline band. */
const FIELD: Record<(typeof SURFACES)[number], string> = {
  dialog: '0 0 400 132',
  page: '0 0 400 132',
  inline: '0 0 960 72',
  overlay: '0 0 400 132',
}

const captureDir = process.env.STATE_SCREENSHOTS?.trim() || (process.env.PLAYWRIGHT_CAPTURE ? 'test-results/prompt-panel-states' : '')

const countWords = (text: string | null) => (text ?? '').split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function open(page: Page, surface: string, status: string) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  const response = await page.goto(`/qa/states?surface=${surface}&status=${status}`, { waitUntil: 'load' })
  expect(response?.status()).toBe(200)
  await page.evaluate(() => document.fonts.ready)
  return errors
}

for (const surface of SURFACES) {
  for (const status of STATUSES) {
    if (unused(surface, status)) continue
    test(`${surface} ${status}: one anatomy, copy within budget, no errors, no overflow`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1440, height: 900 })
      const errors = await open(page, surface, status)

      const panel = page.locator(`[data-prompt-panel][data-surface="${surface}"][data-status="${status}"]`)
      await expect(panel).toBeVisible()
      await expect(page.locator('[data-prompt-panel]')).toHaveCount(1)
      if (surface === 'dialog') await expect(page.locator('dialog[open]')).toBeVisible()

      const title = panel.locator(`${HEADING[surface]}[data-prompt-title]`)
      await expect(title).toBeVisible()
      const label = countWords(await panel.locator('[data-prompt-status]').innerText())
      const titleWords = countWords(await title.innerText())
      expect(label).toBeGreaterThanOrEqual(1)
      expect(label).toBeLessThanOrEqual(2)
      expect(titleWords).toBeGreaterThanOrEqual(2)
      expect(titleWords).toBeLessThanOrEqual(6)
      const description = panel.locator('[data-prompt-description]')
      if (await description.count()) expect(countWords(await description.innerText())).toBeLessThanOrEqual(14)
      const buttons = panel.locator('[data-prompt-actions] button, [data-prompt-actions] a')
      const actions = await buttons.count()
      expect(actions).toBeGreaterThanOrEqual(1)
      expect(actions).toBeLessThanOrEqual(2)
      for (let index = 0; index < actions; index += 1) {
        const words = countWords(await buttons.nth(index).innerText())
        expect(words).toBeGreaterThanOrEqual(1)
        expect(words).toBeLessThanOrEqual(3)
      }
      // No state is a plain card: every surface draws the constellation, inline as a band.
      await expect(panel.locator('[data-prompt-constellation]')).toHaveCount(1)
      await expect(panel.locator('[data-prompt-constellation]')).toHaveAttribute('viewBox', FIELD[surface])
      if (surface === 'overlay') {
        // The picture under the panel: made up, hidden from assistive technology and inert.
        const preview = page.locator('[data-locked-preview]')
        await expect(preview).toHaveAttribute('aria-hidden', 'true')
        await expect(preview).toHaveAttribute('inert', '')
        await expect(preview.locator('[data-preview-row]').first()).toBeAttached()
        // The panel sits over the picture, centred across it.
        const stage = await page.locator('[data-prompt-overlay]').boundingBox()
        const box = await panel.boundingBox()
        expect(stage && box).toBeTruthy()
        expect(Math.abs(stage!.x + stage!.width / 2 - (box!.x + box!.width / 2))).toBeLessThanOrEqual(1)
        expect(Math.abs(stage!.y + stage!.height / 2 - (box!.y + box!.height / 2))).toBeLessThanOrEqual(1)
      }

      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        expect(await overflow(page), `${width}px overflow`).toBeLessThanOrEqual(0)
        const box = await panel.boundingBox()
        expect(box && box.x >= 0 && box.x + box.width <= width, `${width}px panel inside the viewport`).toBeTruthy()
      }
      expect(errors).toEqual([])
    })
  }
}

test('a dialog state takes focus, closes on Escape and returns the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'dialog', 'error')
  const dialog = page.locator('dialog[open]')
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAttribute('aria-labelledby', /.+/)
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog')))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

test('motion plays without reduced motion and leaves the finished picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'page', 'error')
  const badge = page.locator('[data-prompt-panel] [aria-hidden="true"] svg').first()
  await expect(badge).toBeVisible()
  const animated = await page.evaluate(() => document.getAnimations().length)
  expect(animated).toBeGreaterThan(0)
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState === 'finished'), undefined, { timeout: 5_000 })
})

test.describe('screenshots for visual review', () => {
  test.skip(!captureDir, 'set PLAYWRIGHT_CAPTURE or STATE_SCREENSHOTS to capture')
  for (const viewport of VIEWPORTS) {
    for (const scheme of SCHEMES) {
      test(`${viewport.name} ${scheme}`, async ({ page }) => {
        test.setTimeout(120_000)
        fs.mkdirSync(captureDir, { recursive: true })
        const counts: Record<string, Record<string, number>> = {}
        for (const surface of SURFACES) {
          for (const status of STATUSES) {
            if (unused(surface, status)) continue
            await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
            await page.setViewportSize({ width: viewport.width, height: viewport.height })
            const errors = await open(page, surface, status)
            const panel = page.locator('[data-prompt-panel]')
            await expect(panel).toBeVisible()
            // Hydrated first, and no injected caret style, so the capture cannot race React.
            await hydrated(page)
            await page.screenshot({ path: path.join(captureDir, `${surface}-${status}-${viewport.name}-${scheme}.png`), caret: 'initial' })
            const text = (selector: string) => panel.locator(selector).allInnerTexts().then((parts) => parts.join(' '))
            counts[`${surface}/${status}`] = {
              label: countWords(await text('[data-prompt-status]')),
              title: countWords(await text('[data-prompt-title]')),
              description: countWords(await text('[data-prompt-description]')),
              actions: countWords(await text('[data-prompt-actions]')),
              total: countWords(await panel.innerText()),
            }
            expect(errors).toEqual([])
            page.removeAllListeners('console')
            page.removeAllListeners('pageerror')
          }
        }
        if (viewport.name === 'desktop' && scheme === 'light') fs.writeFileSync(path.join(captureDir, 'word-counts.json'), `${JSON.stringify(counts, null, 2)}\n`)
      })
    }
  }
})
