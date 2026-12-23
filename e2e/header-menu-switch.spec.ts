import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'

/*
 * Switching between header menus (founder, 2026-12-06): the panel resizes to
 * the new menu instead of jumping, the open menu rises and fades while the new
 * one's cards rise in, and a switch is not a closing and an opening.
 *
 * The signed-out part (Today alone) runs in CI. A switch needs a second menu,
 * the account one, so it runs through a real Clerk Development session, opt-in
 * like the other signed-in header specs.
 *
 * PLAYWRIGHT_CAPTURE=1 also writes stepped frames of a switch to
 * test-results/header-menu-switch/.
 */
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const directory = join(process.cwd(), 'test-results', 'header-menu-switch')
const secretKey = process.env.CLERK_SECRET_KEY
const signedInAvailable = process.env.E2E_ACCOUNT_SIGNED_IN === '1' && Boolean(secretKey?.startsWith('sk_test_'))
const email = `vesconte-switch-${Date.now()}+clerk_test@example.com`
let userId: string | null = null

test.describe.configure({ mode: 'default' })

const PANEL = '#site-header-menu'
const LEAVING = `${PANEL} [data-menu-layer="leaving"]`
const CURRENT = `${PANEL} [data-menu-layer="current"]`
const ACCOUNT = /^Account menu for /

const hideDevOverlay = (page: Page) => page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })

async function visit(page: Page, path: string) {
  await page.goto(path)
  await hideDevOverlay(page)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.site-header').getByRole('button', { name: 'Today' }).waitFor({ timeout: 30_000 })
}

const trigger = (page: Page, name: string | RegExp) => page.locator('.site-header').getByRole('button', { name })

/** Lets the header's animations and transitions reach their end (the page's own may loop). */
async function settle(page: Page) {
  await page.evaluate(() => {
    const header = document.querySelector('.site-header')
    const own = document.getAnimations().filter((animation) => {
      const target = (animation.effect as KeyframeEffect | null)?.target
      return target instanceof Element && header?.contains(target)
    })
    return Promise.all(own.map((animation) => animation.finished.catch(() => null)))
  })
  await expect(page.locator(LEAVING)).toHaveCount(0)
}

/** The panel's height against the menu it holds, once both have settled. */
function heights(page: Page) {
  return page.locator(PANEL).evaluate((panel) => ({
    panel: panel.getBoundingClientRect().height,
    menu: (panel.querySelector('[data-menu-layer="current"]') as HTMLElement).offsetHeight,
  }))
}

test('the panel is as tall as the menu it opens to', async ({ page, context, baseURL }) => {
  // No destination behind a feature arrives while the panel is measured.
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url: baseURL! }])
  await page.setViewportSize({ width: 1440, height: 900 })
  await visit(page, '/stocks/QAM')
  await trigger(page, 'Today').click()
  await settle(page)
  await expect(page.locator(CURRENT)).toHaveAttribute('data-menu-key', 'today')
  const { panel, menu } = await heights(page)
  expect(Math.abs(panel - menu)).toBeLessThanOrEqual(1)
  // Every destination is reachable: nothing is clipped by a fixed ceiling.
  const clipped = await page.locator(PANEL).evaluate((node) => node.scrollHeight - node.clientHeight)
  expect(clipped).toBeLessThanOrEqual(1)
})

test.describe('switching menus', () => {
  test.skip(!signedInAvailable, 'Opt-in: E2E_ACCOUNT_SIGNED_IN=1 with the Development Clerk key pair')

  test.beforeAll(async () => {
    await clerkSetup()
    const user = await createClerkClient({ secretKey }).users.createUser({ emailAddress: [email], skipPasswordRequirement: true })
    userId = user.id
  })

  test.afterAll(async () => {
    if (userId) await createClerkClient({ secretKey }).users.deleteUser(userId)
  })

  // A ranking page: real content behind the menu, and the site header at every
  // width (a company page on a phone has its own controls).
  async function signedIn(page: Page, width: number, height: number, { signIn = true } = {}) {
    await page.setViewportSize({ width, height })
    if (signIn) {
      await page.goto('/faq')
      await clerk.signIn({ page, emailAddress: email })
    }
    await visit(page, '/picks/weekly')
    await expect(trigger(page, ACCOUNT)).toBeVisible({ timeout: 15_000 })
  }

  for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    test(`a switch hands the panel from one menu to the other, ${viewport.name}`, async ({ page }) => {
      await signedIn(page, viewport.width, viewport.height)
      await trigger(page, 'Today').click()
      await settle(page)

      // Count the open/close signals the canvases listen to: a switch sends none.
      await page.evaluate(() => {
        const win = window as unknown as { menuSignals: boolean[] }
        win.menuSignals = []
        window.addEventListener('vesconte:header-menu', (event) => win.menuSignals.push((event as CustomEvent).detail.open))
      })

      await trigger(page, ACCOUNT).click()
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()))
      // Mid-switch: both menus in one place, the leaving one out of reach.
      await expect(page.locator(LEAVING)).toHaveAttribute('data-menu-key', 'today')
      await expect(page.locator(LEAVING)).toHaveAttribute('inert', '')
      await expect(page.locator(LEAVING)).toHaveAttribute('aria-hidden', 'true')
      await expect(page.locator(CURRENT)).toHaveAttribute('data-menu-key', 'account')
      await expect(page.locator(PANEL)).toHaveAttribute('data-switching', '')
      const ids = await page.locator(`${PANEL} [id]`).evaluateAll((nodes) => nodes.map((node) => node.id))
      expect(new Set(ids).size, 'no id repeats while two menus share the panel').toBe(ids.length)
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.play()))

      await settle(page)
      await expect(page.locator(`${PANEL} [data-menu-layer]`)).toHaveCount(1)
      await expect(page.locator(PANEL)).not.toHaveAttribute('data-switching', '')
      const { panel, menu } = await heights(page)
      if (viewport.name === 'desktop') expect(Math.abs(panel - menu)).toBeLessThanOrEqual(1)
      else expect(panel).toBeLessThanOrEqual(menu + 1)
      await expect(page.locator('html')).toHaveClass(/has-header-menu/)
      expect(await page.evaluate(() => (window as unknown as { menuSignals: boolean[] }).menuSignals)).toEqual([])

      // The entrance timing is fixed at arrival: the old menu settling away
      // mid-entrance must not shift the running cards (a changed delay jumps them).
      await trigger(page, 'Today').click()
      await expect(page.locator(CURRENT)).toHaveAttribute('data-menu-key', 'today')
      await expect(page.locator(CURRENT)).toHaveAttribute('data-entry', 'switch')
      const delays = () => page.locator(`${CURRENT} .site-header__dropgrid > *`).evaluateAll((nodes) =>
        nodes.map((node) => node.getAnimations().map((animation) => (animation.effect as KeyframeEffect).getTiming().delay).join()))
      const atArrival = await delays()
      await expect(page.locator(LEAVING)).toHaveCount(0)
      await expect(page.locator(CURRENT)).toHaveAttribute('data-entry', 'switch')
      expect(await delays()).toEqual(atArrival)
      await settle(page)

      // Rapid presses end on the last menu, alone. The account cards cut short
      // keep their entrance under the fade instead of snapping to full strength.
      await trigger(page, ACCOUNT).click()
      await trigger(page, 'Today').click()
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()))
      await expect(page.locator(LEAVING)).toHaveAttribute('data-menu-key', 'account')
      const cutShort = await page.locator(`${LEAVING} .site-header__dropgrid > *`).evaluateAll((nodes) =>
        nodes.every((node) => node.getAnimations().some((animation) => (animation as CSSAnimation).animationName === 'menu-item-in')))
      expect(cutShort).toBe(true)
      await page.evaluate(() => document.getAnimations().forEach((animation) => animation.play()))
      await trigger(page, ACCOUNT).click()
      await trigger(page, 'Today').click()
      await settle(page)
      await expect(page.locator(`${PANEL} [data-menu-layer]`)).toHaveCount(1)
      await expect(page.locator(CURRENT)).toHaveAttribute('data-menu-key', 'today')
      await expect(trigger(page, 'Today')).toHaveAttribute('aria-expanded', 'true')

      if (viewport.name === 'mobile') {
        // The panel scrolls inside itself on a short phone; the next menu arrives at its top.
        await page.setViewportSize({ width: viewport.width, height: 520 })
        await settle(page)
        await page.locator(PANEL).evaluate((node) => { node.scrollTop = 120 })
        expect(await page.locator(PANEL).evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
        await trigger(page, ACCOUNT).click()
        expect(await page.locator(PANEL).evaluate((node) => node.scrollTop)).toBe(0)
        await settle(page)
      }

      await page.keyboard.press('Escape')
      await expect(page.locator(PANEL)).toHaveAttribute('aria-hidden', 'true')
      expect(await page.evaluate(() => (window as unknown as { menuSignals: boolean[] }).menuSignals)).toEqual([false])
    })
  }

  test('from the keyboard, focus lands in the menu that came in', async ({ page }) => {
    await signedIn(page, 1440, 900)
    await trigger(page, 'Today').focus()
    await page.keyboard.press('Enter')
    await settle(page)
    await trigger(page, ACCOUNT).focus()
    await page.keyboard.press('Enter')
    const focused = page.locator(':focus')
    await expect(focused).toHaveText(/Manage account/)
    expect(await focused.evaluate((node) => node.closest('[data-menu-layer]')?.getAttribute('data-menu-layer'))).toBe('current')
  })

  test('reduced motion keeps the crossfade and drops the travel', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await signedIn(page, 1440, 900)
    await trigger(page, 'Today').click()
    await settle(page)
    await trigger(page, ACCOUNT).click()
    await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()))
    const transforms = await page.evaluate(() =>
      document.getAnimations()
        .filter((animation) => animation instanceof CSSAnimation && /^menu-/.test(animation.animationName))
        .flatMap((animation) => (animation.effect as KeyframeEffect).getKeyframes().map((frame) => String(frame.transform ?? 'none')))
    )
    expect(transforms.length).toBeGreaterThan(0)
    for (const transform of transforms) expect(transform).toMatch(/^(none|translateY\(0px\)|translateY\(calc\(0px \* -0\.6\)\))$/)
  })

  test('switch frames', async ({ page }) => {
    test.skip(!capture, 'Capture only.')
    let first = true
    for (const colorScheme of ['dark', 'light'] as const) {
      for (const viewport of [
        { name: 'desktop', width: 1440, height: 900 },
        { name: 'mobile', width: 390, height: 844 },
      ]) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'no-preference' })
        await signedIn(page, viewport.width, viewport.height, { signIn: first })
        first = false
        await page.evaluate(() => { document.documentElement.dataset.headerBackdrop = 'blur' })
        await trigger(page, 'Today').click()
        await settle(page)
        // Step only what the switch starts: the open menu's own entrance finished long ago.
        await page.evaluate(() => { (window as unknown as { before: Set<Animation> }).before = new Set(document.getAnimations()) })
        await trigger(page, ACCOUNT).click()
        await page.locator(LEAVING).waitFor()
        const step = (time: number | null) => page.evaluate((ms) => {
          const before = (window as unknown as { before: Set<Animation> }).before
          for (const animation of document.getAnimations()) {
            if (before.has(animation)) continue
            if (ms === null) animation.play()
            else { animation.pause(); animation.currentTime = ms }
          }
        }, time)
        mkdirSync(directory, { recursive: true })
        for (const ms of [0, 60, 120, 180, 260, 400]) {
          await step(ms)
          await page.screenshot({ path: join(directory, `${viewport.name}-${colorScheme}-${String(ms).padStart(3, '0')}ms.png`) })
        }
        await step(null)
        await settle(page)
        await page.screenshot({ path: join(directory, `${viewport.name}-${colorScheme}-account-menu.png`) })
        await page.keyboard.press('Escape')
        // Sign out's new home: the account page's title row.
        await page.goto('/account')
        await page.locator('[data-account-sign-out]').waitFor()
        await page.locator('section[aria-label="Signed in as"]:not([aria-busy])').waitFor()
        await page.locator('.cl-profileSection').first().waitFor({ timeout: 15_000 })
        await hideDevOverlay(page)
        await page.screenshot({ path: join(directory, `${viewport.name}-${colorScheme}-account-page.png`) })
      }
    }
  })
})
