import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/*
 * Captures of the panels' key states for a contact sheet (never in CI): before
 * (CAPTURE_PHASE=before, main) and after. Runs against a server the caller started
 * (PLAYWRIGHT_BASE_URL) with MODEL_LAB_FIXTURES=true. Desktop is the full page;
 * phones get the first screen plus the block named in `block`, on its own.
 */
const phase = process.env.CAPTURE_PHASE === 'before' ? 'before' : 'after'
const out = join(process.env.CAPTURE_DIR || 'test-results/panels-capture', phase)
const words: Record<string, number> = {}

const VIEWS = [
  { name: '1440-light', width: 1440, height: 900, scheme: 'light' },
  { name: '1440-dark', width: 1440, height: 900, scheme: 'dark' },
  { name: '390-light', width: 390, height: 844, scheme: 'light' },
  { name: '320-light', width: 320, height: 568, scheme: 'light' },
] as const

type Capture = Readonly<{ name: string; state: string; depth: string; path: 'list' | 'new' | 'new-two' | 'core'; block?: string }>

const STATES: readonly Capture[] = [
  { name: 'list', state: 'role=investor', depth: 'guided', path: 'list' },
  { name: 'list-empty', state: 'panels=none', depth: 'guided', path: 'list' },
  { name: 'builder', state: 'role=investor', depth: 'guided', path: 'new-two', block: 'What these models cover' },
  { name: 'panel', state: 'role=investor', depth: 'guided', path: 'core', block: 'Replay' },
  { name: 'panel-fail', state: 'panels=tabs-fail', depth: 'guided', path: 'core' },
  { name: 'panel-admin-full', state: 'role=admin', depth: 'lab', path: 'core', block: 'How it was calculated' },
]

test.describe.configure({ mode: 'serial' })
test.setTimeout(900_000)
test.use({ navigationTimeout: 60_000, actionTimeout: 20_000 })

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

async function open(page: Page, path: Capture['path']) {
  if (path === 'list') return page.goto('/lab/panels')
  if (path === 'new') return page.goto('/lab/panels/new')
  if (path === 'new-two') {
    const library = await (await page.request.get('/api/model-lab/library')).json()
    const runs = (library.models as { runId: string }[]).slice(0, 2).map((m) => m.runId)
    return page.goto(`/lab/panels/new?models=${runs.join(',')}`)
  }
  await page.goto('/lab/panels')
  const href = await page.locator('a[href^="/lab/panels/"]:not([href$="/new"])').filter({ hasText: 'Core panel' }).first().getAttribute('href')
  return page.goto(href!)
}

test('captures', async ({ page }) => {
  for (const v of VIEWS) {
    await page.emulateMedia({ colorScheme: v.scheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: v.width, height: v.height })
    for (const s of STATES) {
      await preview(page, s.state, s.depth)
      await open(page, s.path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The fixtures-only States switcher is not part of the product.
      await page.addStyleTag({ content: 'div.fixed.bottom-4.right-4.z-40{display:none!important}' }).catch(() => undefined)
      await page.waitForTimeout(400)
      const name = `${s.name}-${v.name}`
      await page.screenshot({ path: join(out, `${name}.png`), fullPage: v.width >= 1024 })
      if (v.width < 1024 && s.block) {
        const heading = page.getByRole('heading', { name: s.block, exact: true }).first()
        if (await heading.count()) {
          const region = page.locator('section').filter({ has: heading }).first()
          await region.scrollIntoViewIfNeeded()
          await region.screenshot({ path: join(out, `${name}-block.png`) }).catch(() => undefined)
        }
      }
      words[name] = await page.evaluate(() => {
        const main = document.querySelector('main')
        if (!main) return 0
        const r = main.getBoundingClientRect()
        // Words in the first viewport of <main>.
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
        let n = 0
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const el = node.parentElement
          if (!el || !el.checkVisibility?.()) continue
          const box = el.getBoundingClientRect()
          if (box.top < window.innerHeight && box.bottom > Math.max(0, r.top)) n += (node.textContent ?? '').split(/\s+/).filter(Boolean).length
        }
        return n
      })
      words[`${name}:overflow`] = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    }
  }
})
