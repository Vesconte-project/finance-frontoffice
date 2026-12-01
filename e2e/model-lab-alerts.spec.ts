import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

/*
 * The Model Lab alerts inbox on its synthetic fixtures (MODEL_LAB_FIXTURES=true).
 * The fixture "alerts" state picks the inbox: some (default), many, none or fail.
 *
 * PLAYWRIGHT_CAPTURE=1 adds one test that captures the inbox in every state at
 * 1440×900 and 390×844 in both themes into ALERTS_CAPTURE_DIR (default
 * test-results/alerts): the first viewport and the full page, plus words.json
 * with the visible word count of each first viewport. It asserts nothing about
 * the design, so it can capture any revision.
 */

const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const captureDir = process.env.ALERTS_CAPTURE_DIR || 'test-results/alerts'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } } as const
const ORIGIN = 'http://localhost:3100'

type Scenario = 'some' | 'many' | 'none' | 'fail'

async function scenario(page: Page, alerts: Scenario, extra = '') {
  await page.context().addCookies([{ name: 'model_lab_preview', value: `alerts=${alerts}${extra}`, url: ORIGIN }])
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

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('capture the alerts inbox in every state', async ({ page }) => {
  test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 only')
  test.setTimeout(10 * 60_000)
  const screens: Array<{ name: string; alerts: Scenario }> = [
    { name: 'populated', alerts: 'some' },
    { name: 'many', alerts: 'many' },
    { name: 'empty', alerts: 'none' },
    { name: 'error', alerts: 'fail' },
  ]
  mkdirSync(captureDir, { recursive: true })
  const words: Record<string, { page: number; main: number }> = {}
  for (const screen of screens) {
    await scenario(page, screen.alerts)
    for (const [viewport, size] of Object.entries(VIEWPORTS)) {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.setViewportSize(size)
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        await page.goto('/models/alerts')
        await page.waitForLoadState('networkidle')
        // The fixture-only "States" switcher is a review tool, not part of the page.
        await page.addStyleTag({ content: '.fixed.bottom-4.right-4 { display: none !important; }' })
        const file = `${captureDir}/${screen.name}-${viewport}-${colorScheme}`
        await page.screenshot({ path: `${file}.png` })
        await page.screenshot({ path: `${file}-full.png`, fullPage: true })
        if (colorScheme === 'light') words[`${screen.name}-${viewport}`] = await visibleWords(page)
      }
    }
  }
  writeFileSync(`${captureDir}/words.json`, `${JSON.stringify(words, null, 2)}\n`)
})
