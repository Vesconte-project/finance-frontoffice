import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'

/*
 * The page behind an open header menu (founder, 2026-12-01): it stays in view,
 * blurred, under a dim that is strongest by the header and fades going down.
 * Escape or a press outside closes the menu and gives the page back exactly
 * where it was.
 *
 * PLAYWRIGHT_CAPTURE=1 writes screenshots to
 * test-results/header-menu-backdrop/<BACKDROP_CAPTURE_PHASE>;
 * BACKDROP_CAPTURE_PHASE=before captures the base without asserting the backdrop.
 */
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const phase = process.env.BACKDROP_CAPTURE_PHASE || 'after'
const after = phase === 'after'
const directory = join(process.cwd(), 'test-results', 'header-menu-backdrop', phase)

const secretKey = process.env.CLERK_SECRET_KEY
const signedInAvailable = Boolean(secretKey?.startsWith('sk_test_'))
const email = `vesconte-backdrop-${Date.now()}+clerk_test@example.com`
let userId: string | null = null

test.describe.configure({ mode: 'default' })

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const
const SCHEMES = ['light', 'dark'] as const
// A company page and a ranking page: real content behind the menu.
const PAGES = [
  { name: 'company', path: '/stocks/QAM' },
  { name: 'ranking', path: '/picks/weekly' },
] as const

const BACKDROP = '.site-header__backdrop'
const hideDevOverlay = (page: Page) => page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })

async function shot(page: Page, name: string) {
  if (!capture) return
  mkdirSync(directory, { recursive: true })
  await page.screenshot({ path: join(directory, `${name}.png`) })
}

/*
 * Headless Chromium composites in software, slower than any real GPU, so the
 * frame watch would drop the blur on most openings here. Visits pin the blur,
 * except where the test is about that fallback.
 */
async function visit(page: Page, path: string, { pinBlur = true } = {}) {
  await page.goto(path)
  await hideDevOverlay(page)
  await page.evaluate(() => document.fonts.ready)
  // Clerk resolves after hydration; the header settles once it has.
  await page.locator('.site-header').getByRole('button', { name: 'Today' }).or(
    page.locator('[data-ticker-mobile-controls]').getByRole('button', { name: /menu/i })
  ).first().waitFor({ timeout: 30_000 })
  if (pinBlur) await page.evaluate(() => { document.documentElement.dataset.headerBackdrop = 'blur' })
}

/** Whatever the backdrop shows right now, as the browser computed it. */
function backdropStyle(page: Page) {
  return page.locator(BACKDROP).evaluate((node) => {
    const style = getComputedStyle(node)
    const root = getComputedStyle(document.documentElement)
    return {
      opacity: Number(style.opacity),
      visibility: style.visibility,
      pointerEvents: style.pointerEvents,
      backgroundImage: style.backgroundImage,
      backdropFilter: style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter'),
      transitionDuration: style.transitionDuration,
      top: parseFloat(root.getPropertyValue('--header-backdrop-top')),
      bottom: parseFloat(root.getPropertyValue('--header-backdrop-bottom')),
    }
  })
}

/** Where the page sits: scroll offset and the main content's box. */
function pagePosition(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector('main')!.getBoundingClientRect()
    return { scrollY: Math.round(window.scrollY), top: Math.round(main.top), left: Math.round(main.left), width: Math.round(main.width) }
  })
}

async function openToday(page: Page) {
  const trigger = page.locator('.site-header').getByRole('button', { name: 'Today' })
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#site-header-menu')).toHaveAttribute('aria-hidden', 'false')
  await page.waitForTimeout(600)
  return trigger
}

async function expectOpenBackdrop(page: Page) {
  await expect.poll(async () => (await backdropStyle(page)).opacity).toBe(1)
  const style = await backdropStyle(page)
  expect(style.visibility).toBe('visible')
  expect(style.pointerEvents).toBe('auto')
  // A gradient, not a flat fill, and stronger at the top than at the bottom.
  expect(style.backgroundImage).toContain('linear-gradient')
  expect(style.top).toBeGreaterThan(style.bottom)
  expect(style.backdropFilter).toContain('blur(')
}

async function expectClosedBackdrop(page: Page) {
  await expect.poll(async () => (await backdropStyle(page)).visibility).toBe('hidden')
  const style = await backdropStyle(page)
  expect(style.opacity).toBe(0)
  expect(style.pointerEvents).toBe('none')
}

test.describe('signed out', () => {
  for (const viewport of VIEWPORTS) {
    for (const colorScheme of SCHEMES) {
      for (const target of PAGES) {
        test(`Today over the ${target.name} page, ${viewport.name} ${colorScheme}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
          await page.setViewportSize({ width: viewport.width, height: viewport.height })
          await visit(page, target.path)
          await shot(page, `${target.name}-closed-${viewport.name}-${colorScheme}`)

          // The ticker page on a phone folds the site header into its own band:
          // its search and menu are full-screen sheets with nothing behind them.
          const today = page.locator('.site-header').getByRole('button', { name: 'Today' })
          if (!(await today.isVisible())) {
            const menu = page.locator('[data-ticker-mobile-controls]').getByRole('button', { name: /menu/i })
            await menu.click()
            await page.waitForTimeout(400)
            await shot(page, `${target.name}-today-${viewport.name}-${colorScheme}`)
            await page.keyboard.press('Escape')
            return
          }

          const before = await pagePosition(page)
          const trigger = await openToday(page)
          await shot(page, `${target.name}-today-${viewport.name}-${colorScheme}`)
          if (!after) return

          await expectOpenBackdrop(page)
          // Opening moves nothing on the page.
          expect(await pagePosition(page)).toEqual(before)

          await page.keyboard.press('Escape')
          await expect(trigger).toHaveAttribute('aria-expanded', 'false')
          await expectClosedBackdrop(page)
          expect(await pagePosition(page)).toEqual(before)
        })
      }

      if (viewport.name === 'mobile') {
        test(`the compact search over the ranking page, ${colorScheme}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
          await page.setViewportSize({ width: viewport.width, height: viewport.height })
          await visit(page, '/picks/weekly')
          const trigger = page.locator('.site-header').getByRole('button', { name: 'Search tickers or companies' })
          await trigger.click()
          await expect(trigger).toHaveAttribute('aria-expanded', 'true')
          await page.waitForTimeout(500)
          await shot(page, `ranking-search-mobile-${colorScheme}`)
          await page.locator('#site-header-search input').fill('Q')
          await page.waitForTimeout(500)
          await shot(page, `ranking-search-typed-mobile-${colorScheme}`)
          if (!after) return
          await expectOpenBackdrop(page)
          await page.getByRole('button', { name: 'Cancel' }).click()
          await expectClosedBackdrop(page)
        })
      }
    }
  }

  test('a press on the dimmed page closes the menu and does nothing else', async ({ page }) => {
    test.skip(!after, 'The backdrop is new.')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await visit(page, '/picks/weekly')
    await page.mouse.wheel(0, 500)
    await page.waitForTimeout(400)
    // Scrolling down tucks the header away; a small scroll back brings it in.
    await page.mouse.wheel(0, -60)
    await page.waitForTimeout(500)
    const before = await pagePosition(page)
    const url = page.url()
    const trigger = await openToday(page)
    await page.mouse.click(720, 820)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expectClosedBackdrop(page)
    expect(page.url()).toBe(url)
    expect(await pagePosition(page)).toEqual(before)
  })

  test('the backdrop fades in and out, and holds still under reduced motion', async ({ page }) => {
    test.skip(!after, 'The backdrop is new.')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await visit(page, '/stocks/QAM')
    const moving = await backdropStyle(page)
    expect(moving.transitionDuration.split(',').some((value) => parseFloat(value) > 0)).toBe(true)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    const still = await backdropStyle(page)
    expect(still.transitionDuration.split(',').every((value) => parseFloat(value) === 0)).toBe(true)
    await openToday(page)
    await expectOpenBackdrop(page)
    await page.keyboard.press('Escape')
    await expectClosedBackdrop(page)
  })

  test('a device that cannot keep up gets the dim without the blur', async ({ page }) => {
    test.skip(!after, 'The backdrop is new.')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await visit(page, '/picks/weekly')
    await page.evaluate(() => { document.documentElement.dataset.headerBackdrop = 'dim' })
    await openToday(page)
    const style = await backdropStyle(page)
    expect(style.opacity).toBe(1)
    expect(style.backgroundImage).toContain('linear-gradient')
    expect(style.backdropFilter).toBe('none')
    await shot(page, 'ranking-today-desktop-light-dim-only')
  })

  test('a device that drops frames while the menu opens keeps the dim and loses the blur', async ({ page }) => {
    test.skip(!after, 'The backdrop is new.')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await visit(page, '/picks/weekly', { pinBlur: false })
    await page.evaluate(() => {
      delete document.documentElement.dataset.headerBackdrop
      // Every frame for the next second takes 40ms: a device at 25 fps.
      const until = performance.now() + 1000
      const busy = () => {
        const end = performance.now() + 40
        while (performance.now() < end) { /* hold the frame */ }
        if (performance.now() < until) requestAnimationFrame(busy)
      }
      requestAnimationFrame(busy)
    })
    await page.locator('.site-header').getByRole('button', { name: 'Today' }).click()
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.headerBackdrop ?? null)).toBe('dim')
    expect((await backdropStyle(page)).backdropFilter).toBe('none')
    await page.keyboard.press('Escape')
    // The verdict holds for the session: the next page starts on the dim.
    await page.reload()
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.headerBackdrop ?? null)).toBe('dim')
  })

  /*
   * What the blur costs on a long page: frame intervals while the menu opens,
   * blurred against dim-only, at normal speed and with the CPU slowed 4x.
   * Software compositing in headless Chromium makes this an upper bound.
   */
  test('backdrop cost on a long page', async ({ page }) => {
    test.skip(!capture, 'Capture only.')
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await visit(page, '/stocks/QAM', { pinBlur: false })
    await page.mouse.wheel(0, 1400)
    await page.waitForTimeout(600)
    await page.mouse.wheel(0, -60)
    await page.waitForTimeout(800)
    const cdp = await page.context().newCDPSession(page)
    const trigger = page.locator('.site-header').getByRole('button', { name: 'Today' })
    const results: Record<string, unknown>[] = []
    for (const rate of [1, 4]) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
      for (const mode of ['blur', 'dim'] as const) {
        const intervals: number[] = []
        let downgraded = 0
        for (let run = 0; run < 4; run += 1) {
          await page.evaluate((dim) => {
            try { sessionStorage.removeItem('vesconte:header-backdrop') } catch {}
            if (dim) document.documentElement.dataset.headerBackdrop = 'dim'
            else delete document.documentElement.dataset.headerBackdrop
            const w = window as unknown as { __frames: number[] }
            w.__frames = []
            let last = 0
            const until = performance.now() + 700
            const tick = (now: number) => {
              if (last) w.__frames.push(now - last)
              last = now
              if (now < until) requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
          }, mode === 'dim')
          await trigger.click()
          await page.waitForTimeout(900)
          const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames)
          intervals.push(...frames.slice(1))
          if (mode === 'blur' && await page.evaluate(() => document.documentElement.dataset.headerBackdrop === 'dim')) downgraded += 1
          await page.keyboard.press('Escape')
          await page.waitForTimeout(500)
        }
        const sorted = [...intervals].sort((a, b) => a - b)
        const mean = intervals.reduce((sum, value) => sum + value, 0) / intervals.length
        results.push({
          cpuSlowdown: rate,
          mode,
          frames: intervals.length,
          meanMs: Number(mean.toFixed(1)),
          p95Ms: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(1)),
          maxMs: Number(sorted[sorted.length - 1].toFixed(1)),
          over25ms: intervals.filter((value) => value > 25).length,
          downgradedToDim: downgraded,
        })
      }
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'backdrop-cost.json'), JSON.stringify(results, null, 2))
  })

  /*
   * The transition itself, for review: a frame strip sampled from the running
   * CSS transitions (paused and stepped, so the frames are exact), and a short
   * video of a real open and close.
   */
  test('transition frames', async ({ browser }) => {
    test.skip(!capture, 'Capture only.')
    for (const colorScheme of SCHEMES) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        colorScheme,
        reducedMotion: 'no-preference',
        recordVideo: { dir: join(directory, 'video-raw'), size: { width: 1440, height: 900 } },
      })
      const page = await context.newPage()
      await visit(page, '/stocks/QAM')
      await page.waitForTimeout(800)
      const trigger = page.locator('.site-header').getByRole('button', { name: 'Today' })
      await trigger.click()
      await page.waitForTimeout(900)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(900)
      await trigger.click()
      await page.waitForTimeout(900)
      await page.mouse.click(720, 820)
      await page.waitForTimeout(900)

      // Stepped frames of the opening.
      await trigger.click()
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()))
      for (const ms of [0, 60, 120, 180, 240, 320]) {
        await page.evaluate((time) => document.getAnimations().forEach((animation) => { animation.currentTime = time }), ms)
        mkdirSync(join(directory, 'frames'), { recursive: true })
        await page.screenshot({ path: join(directory, 'frames', `open-${colorScheme}-${String(ms).padStart(3, '0')}ms.png`) })
      }
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()))
      const video = page.video()
      await context.close()
      await video?.saveAs(join(directory, 'video', `open-close-${colorScheme}.webm`))
      await video?.delete()
    }
  })
})

test.describe('signed in', () => {
  test.skip(!signedInAvailable, 'The account menu needs the Development Clerk key pair.')

  test.beforeAll(async () => {
    await clerkSetup()
    const user = await createClerkClient({ secretKey }).users.createUser({ emailAddress: [email], skipPasswordRequirement: true })
    userId = user.id
  })

  test.afterAll(async () => {
    if (userId) await createClerkClient({ secretKey }).users.deleteUser(userId)
  })

  for (const viewport of VIEWPORTS) {
    for (const colorScheme of SCHEMES) {
      test(`the account menu over the ranking and company pages, ${viewport.name} ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto('/faq')
        await clerk.signIn({ page, emailAddress: email })
        for (const target of PAGES) {
          await visit(page, target.path)
          const trigger = page.locator('.site-header').getByRole('button', { name: /^Account menu for / })
          // The phone ticker band has no site header (see the signed-out test).
          const shown = await trigger.waitFor({ timeout: 15_000 }).then(() => true, () => false)
          if (!shown) continue
          const before = await pagePosition(page)
          await trigger.click()
          await expect(trigger).toHaveAttribute('aria-expanded', 'true')
          await page.waitForTimeout(600)
          await shot(page, `${target.name}-account-${viewport.name}-${colorScheme}`)
          if (!after) {
            await page.keyboard.press('Escape')
            continue
          }
          await expectOpenBackdrop(page)
          await page.keyboard.press('Escape')
          await expect(trigger).toHaveAttribute('aria-expanded', 'false')
          await expectClosedBackdrop(page)
          expect(await pagePosition(page)).toEqual(before)
        }
      })
    }
  }
})
