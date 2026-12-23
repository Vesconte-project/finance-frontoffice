import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'

/*
 * The header's account menu, the Correlation link, the search placeholder, the
 * removed Community route and the site 404.
 *
 * The signed-in part runs through a real Clerk Development session: the user is
 * created for this file and deleted after it, and those tests skip without the
 * Development key pair, as the rest of the signed-in browser QA does.
 *
 * PLAYWRIGHT_CAPTURE=1 also writes screenshots and the visible word count of
 * each first viewport to test-results/header-account-menu/<NAV_CAPTURE_PHASE>.
 * NAV_CAPTURE_PHASE=before captures main without asserting the new behaviour.
 */
const secretKey = process.env.CLERK_SECRET_KEY
// Opt-in, as in e2e/account-page.spec.ts: signed-in runs create a Clerk user, which CI does not want.
const signedInAvailable = process.env.E2E_ACCOUNT_SIGNED_IN === '1' && Boolean(secretKey?.startsWith('sk_test_'))
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const phase = process.env.NAV_CAPTURE_PHASE || 'after'
const after = phase === 'after'
const email = `vesconte-nav-${Date.now()}+clerk_test@example.com`
let userId: string | null = null

// One worker, in order: the capture appends to one words.json.
test.describe.configure({ mode: 'default' })

test.beforeAll(async () => {
  if (!signedInAvailable) return
  await clerkSetup()
  const user = await createClerkClient({ secretKey }).users.createUser({ emailAddress: [email], skipPasswordRequirement: true })
  userId = user.id
})

test.afterAll(async () => {
  if (userId) await createClerkClient({ secretKey }).users.deleteUser(userId)
})

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const
const SCHEMES = ['light', 'dark'] as const

const directory = join(process.cwd(), 'test-results', 'header-account-menu', phase)

/** Words a reader can see in the first viewport: rendered text only, clipped to the screen. */
function visibleWords(page: Page) {
  return page.evaluate(() => {
    let count = 0
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      const text = node.textContent?.trim()
      if (!parent || !text) continue
      if (parent.closest('script, style, noscript, nextjs-portal, [inert]')) continue
      if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const onScreen = [...range.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0
        && rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth)
      if (!onScreen) continue
      count += text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
    }
    return count
  })
}

async function shot(page: Page, name: string) {
  if (!capture) return
  mkdirSync(directory, { recursive: true })
  await page.screenshot({ path: join(directory, `${name}.png`) })
  const file = join(directory, 'words.json')
  const words = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, number> : {}
  words[name] = await visibleWords(page)
  writeFileSync(file, JSON.stringify(words, null, 2))
}

async function prepare(page: Page, viewport: (typeof VIEWPORTS)[number], colorScheme: (typeof SCHEMES)[number]) {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
}

async function signIn(page: Page) {
  await page.goto('/faq')
  await clerk.signIn({ page, emailAddress: email })
}

async function openMenu(page: Page, name: RegExp | string) {
  const trigger = page.locator('.site-header').getByRole('button', { name })
  await expect(trigger).toBeVisible()
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const panel = page.locator('#site-header-menu')
  await expect(panel).toHaveAttribute('aria-hidden', 'false')
  // The panel opens with a height transition; reduced motion still runs it.
  await page.waitForTimeout(600)
  return panel
}

/** Clerk resolves after hydration; until then the header holds an empty slot. */
async function signedOutHeader(page: Page) {
  const join = page.locator('.site-header').getByRole('link', { name: 'Join' })
  if (after) await expect(join).toBeVisible({ timeout: 15_000 })
  else await join.waitFor({ timeout: 8_000 }).catch(() => undefined) // main's 404 has no header
}

const hideDevOverlay = (page: Page) => page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })

function noConsoleErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  return () => errors.filter((text) => !/Clerk has been loaded with development keys|status of 404/.test(text))
}

test.describe('signed in', () => {
  test.skip(!signedInAvailable, 'Opt-in: E2E_ACCOUNT_SIGNED_IN=1 with the Development Clerk key pair')

  for (const viewport of VIEWPORTS) {
    for (const colorScheme of SCHEMES) {
      test(`account menu ${viewport.name} ${colorScheme}`, async ({ page }) => {
        const errors = noConsoleErrors(page)
        await prepare(page, viewport, colorScheme)
        await signIn(page)
        await page.goto('/picks/weekly')
        await hideDevOverlay(page)

        const panel = await openMenu(page, /^Account menu for /)
        await shot(page, `account-${viewport.name}-${colorScheme}`)

        if (after) {
          await expect(panel.locator('[data-account-tile]')).toHaveCount(4)
          for (const [label, href] of [
            ['Watchlist', '/dashboard/watchlist'],
            ['Research', '/dashboard/research'],
            ['Alerts', '/alerts'],
            ['Model Lab', '/lab'],
          ]) {
            const tile = panel.getByRole('link', { name: label, exact: true })
            await expect(tile).toHaveAttribute('href', href)
            await expect(tile.locator('[data-tile-description]')).not.toBeEmpty()
            await expect(tile.locator('.site-header__tile-glyph svg')).toBeVisible()
          }
          await expect(panel.getByText('Community')).toHaveCount(0)
          await expect(panel.locator('[data-account-identity]')).toHaveText(email)
          // Manage account opens the account page (the account unit), no longer Clerk's modal.
          await expect(panel.getByRole('link', { name: 'Manage account' })).toHaveAttribute('href', '/account')
          // Signing out lives on the account page: no press in the menu ends the session (2026-12-06).
          await expect(panel.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
          if (viewport.name === 'mobile') {
            // Phones draw the account card as a row like the destinations under it.
            await expect(panel.locator('[data-account-row]')).toBeVisible()
            await expect(panel.locator('[data-account-intro] .site-header__tile-eyebrow')).toBeHidden()
          } else {
            await expect(panel.locator('[data-account-row]')).toBeHidden()
          }
          if (viewport.name === 'desktop') {
            // Compact destinations: two rows of tiles as tall as the account card, no empty art area.
            const card = await panel.locator('.site-header__tile--text').boundingBox()
            const tiles = await panel.locator('[data-account-tile]').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height))
            for (const height of tiles) expect(height).toBeLessThanOrEqual(card!.height / 2)
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
        }

        await page.keyboard.press('Escape')
        await expect(panel).toHaveAttribute('aria-hidden', 'true')
        expect(errors()).toEqual([])
      })
    }
  }

  for (const colorScheme of SCHEMES) {
    test(`the account trigger shows keyboard focus, ${colorScheme}`, async ({ page }) => {
      await prepare(page, VIEWPORTS[0], colorScheme)
      await signIn(page)
      await page.goto('/picks/weekly')
      await hideDevOverlay(page)
      const trigger = page.locator('.site-header').getByRole('button', { name: /^Account menu for / })
      await expect(trigger).toBeVisible()
      // Tab onto the trigger from the control before it, so :focus-visible applies.
      // On main Correlation is a menu button; it is a link now.
      await page.locator('.site-header').getByRole(after ? 'link' : 'button', { name: 'Correlation', exact: true }).focus()
      await page.keyboard.press('Tab')
      await expect(trigger).toBeFocused()
      if (capture) {
        mkdirSync(directory, { recursive: true })
        await page.locator('.site-header__bar').screenshot({ path: join(directory, `account-focus-${colorScheme}.png`) })
      }
      if (after) {
        const ring = await trigger.locator('.site-header__account-avatar').evaluate((node) => getComputedStyle(node).outlineStyle)
        expect(ring).toBe('solid')
      }
    })
  }

  for (const width of [320, 820, 1024]) {
    test(`the signed-in header and account menu fit at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 900 })
      await signIn(page)
      await page.goto('/picks/weekly')
      await hideDevOverlay(page)
      const trigger = page.locator('.site-header').getByRole('button', { name: /^Account menu for / })
      await expect(trigger).toBeVisible()
      const header = await trigger.evaluate((node) => node.getBoundingClientRect().right <= window.innerWidth)
      await shot(page, `header-${width}-light`)
      if (!after && !header) return // On main the trigger can sit past the right edge.
      expect(header).toBe(true)
      const panel = await openMenu(page, /^Account menu for /)
      await shot(page, `account-${width}-light`)
      if (after) {
        await expect(panel.locator('[data-account-tile]')).toHaveCount(4)
        const fits = await panel.evaluate((node) => {
          const grid = node.firstElementChild!.getBoundingClientRect()
          return grid.left >= 0 && grid.right <= window.innerWidth
        })
        expect(fits).toBe(true)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
        if (width < 768) {
          // Phones: the address is the account row's line, one line, cut with an
          // ellipsis when long, the full address in its title.
          const line = panel.locator('[data-account-row] .site-header__account-row-identity')
          await expect(line).toHaveText(email)
          await expect(line).toHaveAttribute('title', email)
          const box = await line.evaluate((node) => ({
            lines: Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)),
            right: node.getBoundingClientRect().right,
          }))
          expect(box.lines).toBe(1)
          expect(box.right).toBeLessThanOrEqual(width)
          return
        }
        // The email breaks before its @ or ends in an ellipsis, never inside a word,
        // and the full address stays readable.
        const identity = panel.locator('[data-account-identity]')
        await expect(identity).toHaveText(email)
        await expect(identity).toHaveAttribute('title', email)
        const parts = await identity.locator('.site-header__tile-identity-part').evaluateAll((nodes) => nodes.map((node) => {
          const style = getComputedStyle(node)
          return { lines: Math.round(node.getBoundingClientRect().height / parseFloat(style.lineHeight)), right: node.getBoundingClientRect().right }
        }))
        const card = await panel.locator('.site-header__tile--text').boundingBox()
        for (const part of parts) {
          expect(part.lines).toBe(1)
          expect(part.right).toBeLessThanOrEqual(card!.x + card!.width)
        }
      }
    })
  }

  test('the ticker menu lists the same account destinations', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page)
    await page.goto('/stocks/QAS')
    await page.getByRole('button', { name: /menu/i }).first().click()
    const account = page.getByRole('navigation', { name: 'Account' })
    await shot(page, 'ticker-menu-mobile-light')
    if (after) {
      await expect(account.getByRole('list').getByRole('link')).toHaveText(['Watchlist', 'Research', 'Alerts', 'Model Lab'])
      await expect(account.getByRole('link', { name: 'Manage account' })).toHaveAttribute('href', '/account')
      await expect(account.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
    }
  })
})

test.describe('signed out', () => {
  // Nothing behind a feature is released, so Today holds the site's own destinations (e2e/feature-pages.spec.ts has the other case).
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url: baseURL! }])
  })

  for (const viewport of VIEWPORTS) {
    for (const colorScheme of SCHEMES) {
      test(`Correlation ${viewport.name} ${colorScheme}`, async ({ page }) => {
        await prepare(page, viewport, colorScheme)
        await page.goto('/picks/weekly')
        await hideDevOverlay(page)
        const header = page.locator('.site-header')
        if (!after) {
          // Main: Correlation opens a menu.
          await openMenu(page, 'Correlation')
          await shot(page, `correlation-${viewport.name}-${colorScheme}`)
          return
        }
        // One place behind it, so a link: no menu, no tiles. Today, a menu, keeps its chevron at every width.
        await expect(header.getByRole('button', { name: 'Correlation' })).toHaveCount(0)
        await expect(header.getByRole('button', { name: 'Today' }).locator('.site-nav__chev')).toBeVisible()
        await expect(header.getByRole('link', { name: 'Correlation', exact: true }).locator('svg')).toHaveCount(0)
        const link = header.getByRole('link', { name: 'Correlation', exact: true })
        await expect(link).toHaveAttribute('href', '/markets/network')
        await shot(page, `correlation-${viewport.name}-${colorScheme}`)
        await link.click()
        // The first visit compiles the route under `next dev`.
        await expect(page).toHaveURL(/\/markets\/network$/, { timeout: 30_000 })
        await expect(page.locator('#site-header-menu')).toHaveAttribute('aria-hidden', 'true')
      })

      test(`Community is gone and unknown pages get the 404, ${viewport.name} ${colorScheme}`, async ({ page }) => {
        await prepare(page, viewport, colorScheme)
        const community = await page.goto('/community')
        await hideDevOverlay(page)
        await signedOutHeader(page)
        await shot(page, `community-${viewport.name}-${colorScheme}`)
        if (after) expect(community?.status()).toBe(404)

        const missing = await page.goto('/no-such-page')
        await hideDevOverlay(page)
        await signedOutHeader(page)
        await shot(page, `not-found-${viewport.name}-${colorScheme}`)
        if (after) {
          expect(missing?.status()).toBe(404)
          const prompt = page.locator('[data-prompt-panel]')
          await expect(prompt).toHaveAttribute('data-surface', 'page')
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page doesn’t exist')
          await expect(prompt.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/')
          // The site header is there, so search and the menus still work from a dead link.
          await expect(page.locator('.site-header').getByRole('button', { name: 'Today' })).toBeVisible()
        }
      })
    }
  }

  for (const viewport of VIEWPORTS) {
    test(`Today's destinations are compact rows with a mark and a line, ${viewport.name}`, async ({ page }) => {
      test.skip(!after, 'Compact Today tiles are new.')
      await prepare(page, viewport, 'light')
      await page.goto('/picks/weekly')
      await hideDevOverlay(page)
      await signedOutHeader(page)
      const panel = await openMenu(page, 'Today')
      const tiles = panel.locator('[data-menu-tile]')
      await expect(tiles).toHaveCount(5)
      for (const label of ['Long term', 'Income', 'Short term', 'This week', 'Calendar']) {
        const tile = panel.getByRole('link', { name: label, exact: true })
        await expect(tile.locator('.site-header__tile-glyph svg')).toBeVisible()
        const line = await tile.locator('[data-tile-description]').innerText()
        expect(line.trim().split(/\s+/).length).toBeLessThanOrEqual(4)
      }
      // No empty art box: every row is short, and on desktop they pair beside the intro.
      const heights = await tiles.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height))
      for (const height of heights) expect(height).toBeLessThanOrEqual(96)
      if (viewport.name === 'desktop') {
        const card = await panel.locator('.site-header__tile--text').boundingBox()
        const last = await tiles.last().boundingBox()
        expect(Math.abs(last!.y + last!.height - (card!.y + card!.height))).toBeLessThanOrEqual(2)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    })
  }

  test('tabbing past the last destination closes the menu', async ({ page }) => {
    test.skip(!after, 'Closing on focus leaving the header is new.')
    await prepare(page, VIEWPORTS[0], 'light')
    await page.goto('/picks/weekly')
    await hideDevOverlay(page)
    await signedOutHeader(page)
    const trigger = page.locator('.site-header').getByRole('button', { name: 'Today' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const panel = page.locator('#site-header-menu')
    // A keyboard opening lands on the first destination (View).
    await expect(panel.getByRole('link', { name: 'View' })).toBeFocused()
    const stops = await panel.locator('a[href], button:not([disabled])').count()
    // Shift+Tab back to the trigger stays inside the header: still open.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    for (let index = 1; index < stops; index += 1) await page.keyboard.press('Tab')
    await expect(panel.getByRole('link', { name: 'Calendar', exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(panel).toHaveAttribute('aria-hidden', 'true')
    expect(await page.evaluate(() => !document.activeElement?.closest('[data-site-header-row]'))).toBe(true)
  })

  // The search column narrows below 1100px; the long placeholder was cut off there.
  for (const [width, placeholder] of [[820, 'Search'], [1024, 'Search'], [1440, 'Search by name or code']] as const) {
    test(`the header search placeholder fits at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/picks/weekly')
      await hideDevOverlay(page)
      await signedOutHeader(page)
      const input = page.locator('[data-header-search] input')
      await expect(input).toBeVisible()
      if (after) await expect(input).toHaveAttribute('placeholder', placeholder)
      await shot(page, `header-signed-out-${width}-light`)
      if (after) {
        const fits = await input.evaluate((node) => {
          const field = node as HTMLInputElement
          const probe = document.createElement('canvas').getContext('2d')!
          const style = getComputedStyle(field)
          probe.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
          const room = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
          return probe.measureText(field.placeholder).width <= room
        })
        expect(fits).toBe(true)
      }
    })
  }
})
