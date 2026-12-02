import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/*
 * Captures of the composer's key states for a contact sheet (never in CI): before
 * (CAPTURE_PHASE=before, main) and after. Runs against a server the caller started
 * (PLAYWRIGHT_BASE_URL) with MODEL_LAB_FIXTURES=true; the composer needs no sign-in
 * on fixtures. Phones also get the run block on its own, since it sits far below.
 */
const phase = process.env.CAPTURE_PHASE === 'before' ? 'before' : 'after'
const out = join(process.env.CAPTURE_DIR || 'test-results/composer-capture', phase)
const words: Record<string, number> = {}

const VIEWS = [
  { name: '1440-light', width: 1440, height: 900, scheme: 'light' },
  { name: '1440-dark', width: 1440, height: 900, scheme: 'dark' },
  { name: '390-light', width: 390, height: 844, scheme: 'light' },
  { name: '320-light', width: 320, height: 568, scheme: 'light' },
] as const

const STATES = [
  { name: 'empty', state: 'role=investor', depth: 'guided', stocks: 0 },
  { name: 'priced', state: 'role=investor', depth: 'advanced', stocks: 5 },
  { name: 'blocked', state: 'credits=low', depth: 'guided', stocks: 5 },
  { name: 'quote-fail', state: 'composer=quote-fail', depth: 'guided', stocks: 5 },
  { name: 'free', state: 'plan=free', depth: 'guided', stocks: 2 },
  { name: 'refused', state: 'composer=refuse-quota', depth: 'guided', stocks: 5, run: true },
  { name: 'admin-full', state: 'role=admin', depth: 'lab', stocks: 5 },
] as const

test.describe.configure({ mode: 'serial' })
test.setTimeout(540_000)
test.use({ navigationTimeout: 30_000, actionTimeout: 20_000 })

test.beforeAll(() => mkdirSync(out, { recursive: true }))
test.afterAll(() => writeFileSync(join(out, 'words.json'), JSON.stringify(words, null, 2)))

async function preview(page: Page, state: string, depth: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100').origin
  await page.context().clearCookies()
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url },
    { name: 'model_lab_depth', value: depth, url },
  ])
}

const runButton = (page: Page) => page.getByRole('button', { name: /^(Run test|Start run)/ })

test('captures', async ({ page }) => {
  for (const v of VIEWS) {
    await page.emulateMedia({ colorScheme: v.scheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: v.width, height: v.height })
    for (const s of STATES) {
      await preview(page, s.state, s.depth)
      await page.goto('/lab/new')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const search = page.getByLabel('Add a stock')
      for (const symbol of ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5'].slice(0, s.stocks)) {
        await search.fill(symbol)
        await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
      }
      if (s.stocks > 0) await page.waitForTimeout(1500)
      if ('run' in s && s.run) {
        await expect(runButton(page)).toBeEnabled({ timeout: 20_000 }).catch(() => undefined)
        await runButton(page).click({ timeout: 5_000 }).catch(() => undefined)
        await page.waitForTimeout(800)
      }
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(300)
      const name = `${s.name}-${v.name}`
      await page.screenshot({ path: join(out, `${name}.png`), fullPage: v.width >= 1024 && !('run' in s) })
      if (v.width < 1024 && !('run' in s)) {
        const aside = page.locator('aside').first()
        await aside.scrollIntoViewIfNeeded()
        await aside.screenshot({ path: join(out, `${name}-run-block.png`) })
      }
      words[name] = await page.evaluate(() => (document.querySelector('main')?.innerText ?? document.body.innerText).split(/\s+/).filter(Boolean).length)
    }
  }
})
