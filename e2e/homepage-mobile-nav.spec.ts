import { expect, test } from '@playwright/test'

const mobileContext = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
} as const

async function stubBackends(page: import('@playwright/test').Page) {
  await page.route('**/api/tickers/index', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          { id: 'AAPL', kind: 'company', name: 'Apple Inc.' },
          { id: 'MSFT', kind: 'company', name: 'Microsoft Corporation' },
          { id: 'GOOGL', kind: 'company', name: 'Alphabet Inc.' },
        ],
      }),
    })
  )
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  // Nothing behind a feature is released: Today keeps its own length under the taps below it.
  await page.route('**/api/navigation', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"links":[]}' }))
}

test.use(mobileContext)

test('mobile hero sits within the visible viewport, not pushed far below the fold', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  // Regression guard: this used to land at ~300px on an 844px-tall viewport
  // (top: clamp(210px, 44vh, 370px) minus the dock offset), eating most of a
  // real device's visible height once browser chrome is accounted for.
  await expect.poll(() => page.locator('.dock-search').evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(260)
  const dockTop = await page.locator('.dock-search').evaluate((el) => el.getBoundingClientRect().top)
  expect(dockTop).toBeGreaterThan(0)
})

test('mobile search is reachable from the header bar after scrolling the homepage', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)

  // At the top the hero's own search is the search; the bar's icon stands down.
  const trigger = page.getByRole('button', { name: 'Search by name or code' })
  await expect(trigger).toHaveCSS('opacity', '0')

  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('chrome-scrolled'))).toBe(true)
  await expect(trigger).toHaveCSS('opacity', '1')

  await trigger.click()
  const input = page.locator('#site-header-search input')
  await expect(input).toBeFocused()
  await expect(input).toBeVisible()
  const box = await input.boundingBox()
  expect(box?.width ?? 0).toBeGreaterThan(200)
})

test('mobile header is one bar with search folded into it', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const header = await page.locator('.site-header').boundingBox()
  expect(header?.height ?? 0).toBeLessThanOrEqual(57)
  const row = await page.locator('.site-header__row').boundingBox()
  expect(row?.x ?? -1).toBe(0)
  expect(row?.width ?? 0).toBe(390)

  const trigger = page.getByRole('button', { name: 'Search by name or code' })
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const input = page.locator('#site-header-search input')
  await expect(input).toBeFocused()
  await input.fill('a')
  await expect(page.locator('#site-header-search .ticker-search__scroll')).toBeVisible()

  // Suggestions span the screen under the bar.
  const panel = await page.locator('#site-header-search [role="listbox"]').boundingBox()
  expect(panel?.x ?? -1).toBe(0)
  expect(panel?.width ?? 0).toBe(390)

  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(input).not.toBeFocused()
  await expect(page.locator('.site-header__brand')).toHaveCSS('opacity', '1')
})

test('Escape closes the mobile search and returns focus to its icon', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const trigger = page.getByRole('button', { name: 'Search by name or code' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#site-header-search input')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(trigger).toBeFocused()
})

test('the search opened the moment the page is ready keeps the cursor', async ({ page }) => {
  await stubBackends(page)
  // The page's first render is on screen and its effects have not run yet: a tap can land there.
  // React tells its developer tools about each render, which is the only sign of that moment.
  await page.addInitScript(() => {
    let tapped = false
    const onCommitFiberRoot = () => {
      const trigger = document.querySelector<HTMLButtonElement>('button[aria-controls="site-header-search"]')
      if (tapped || !trigger || !Object.keys(trigger).some((key) => key.startsWith('__reactProps'))) return
      tapped = true
      queueMicrotask(() => trigger.click())
    }
    Object.assign(window, { __REACT_DEVTOOLS_GLOBAL_HOOK__: { supportsFiber: true, inject: () => 1, checkDCE() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onCommitFiberRoot } })
  })
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(page.getByRole('button', { name: 'Search by name or code' })).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#site-header-search input')).toBeFocused()
})

test('mobile header exposes the same Today menu and Correlation link as desktop, no toggle/menu icon', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  // Same controls as desktop (not a separate mobile-only element): Today opens
  // the shared menu panel, Correlation goes straight to its one page.
  await expect(page.locator('.site-header__bar nav button')).toHaveText(['Today'])
  await expect(page.locator('.site-header__bar nav a')).toHaveText(['Correlation'])
})

test('mobile Correlation is a link straight to the network', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const link = page.locator('.site-header').getByRole('link', { name: 'Correlation', exact: true })
  await expect(link).toHaveAttribute('href', '/markets/network')
  const box = await link.boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(40)
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390)

  await link.click()
  // The first visit compiles the route under `next dev`.
  await expect(page).toHaveURL(/\/markets\/network$/, { timeout: 30_000 })
})

test('mobile menu panel closes on an outside tap and on Escape', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const today = page.getByRole('button', { name: 'Today', exact: true })
  await today.click()
  await expect(today).toHaveAttribute('aria-expanded', 'true')
  await page.touchscreen.tap(195, 800)
  await expect(today).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toMatch(/^(hidden|clip)$/)

  await today.click()
  await expect(today).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(today).toHaveAttribute('aria-expanded', 'false')
})

test('a tap outside the open menu only closes it and never reaches the page underneath', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  // A page control that sits below the open panel on a 390x844 screen.
  const toggles = page.locator('main button[aria-expanded]')
  const index = await toggles.evaluateAll((nodes) =>
    nodes.findIndex((node) => {
      const rect = node.getBoundingClientRect()
      return rect.top > 560 && rect.bottom < 820
    })
  )
  expect(index).toBeGreaterThanOrEqual(0)
  const target = toggles.nth(index)
  const before = await target.getAttribute('aria-expanded')
  const box = await target.boundingBox()

  const today = page.getByRole('button', { name: 'Today', exact: true })
  await today.click()
  await expect(today).toHaveAttribute('aria-expanded', 'true')
  await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2)

  await expect(today).toHaveAttribute('aria-expanded', 'false')
  await expect(target).toHaveAttribute('aria-expanded', before ?? 'false')
})

test('keyboard opening moves focus into the menu and Escape returns it', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const today = page.getByRole('button', { name: 'Today', exact: true })
  await today.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#site-header-menu').getByRole('link', { name: 'View' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(today).toBeFocused()
})

test('opening hero search results on mobile clears the title and leaves room for suggestions', async ({ page }, testInfo) => {
  await stubBackends(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)

  const field = page.locator('[data-dock-search] input')
  const before = await field.boundingBox()
  expect(before?.y ?? 0).toBeGreaterThan(150)

  await page.locator('[data-dock-search] .dock-search__field').click()
  await field.fill('a')
  await expect(page.locator('[data-dock-search] .ticker-search__root')).toHaveAttribute('data-open', 'true')
  await expect.poll(() => field.boundingBox().then((box) => box?.y ?? 9999)).toBeLessThan(130)
  await expect(page.locator('.dock-search__intro')).toHaveCSS('opacity', '0')
  await expect(page.locator('[data-dock-search] .ticker-search__scroll')).toBeVisible()

  await page.screenshot({ path: testInfo.outputPath('homepage-mobile-search-open.png') })
})

test('hero search sleeps until tapped, then focuses in the same tap', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)

  const input = page.locator('[data-dock-search] input')
  await expect.poll(() => input.evaluate((el) => !!el.closest('[inert]'))).toBe(true)

  await page.locator('[data-dock-search] .dock-search__field').tap()
  await expect(input).toBeFocused()
  await expect.poll(() => input.evaluate((el) => !!el.closest('[inert]'))).toBe(false)

  await input.evaluate((el) => el.blur())
  await expect.poll(() => input.evaluate((el) => !!el.closest('[inert]'))).toBe(true)
})

test('homepage suggestions fit above a simulated mobile keyboard', async ({ page }, testInfo) => {
  await stubBackends(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const field = page.locator('[data-dock-search] input')
  await page.locator('[data-dock-search] .dock-search__field').click()
  await field.fill('a')
  await expect(page.locator('[data-dock-search] .ticker-search__scroll')).toBeVisible()
  await expect(page.locator('.dock-search__intro')).toHaveCSS('opacity', '0')

  await page.evaluate(() => {
    const viewport = window.visualViewport
    if (!viewport) throw new Error('visualViewport is unavailable')
    Object.defineProperty(viewport, 'height', { configurable: true, value: 480 })
    viewport.dispatchEvent(new Event('resize'))
  })

  await expect.poll(async () => {
    const bounds = await page.locator('[data-dock-search] .ticker-search__scroll').boundingBox()
    return bounds ? bounds.y + bounds.height : Number.POSITIVE_INFINITY
  }).toBeLessThanOrEqual(480)

  await page.screenshot({ path: testInfo.outputPath('homepage-mobile-search-keyboard-simulated.png') })
})

test('suggestion panel shrinks to fit the visible viewport instead of overflowing it', async ({ page }) => {
  await stubBackends(page)
  await page.goto('/faq', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  await page.getByRole('button', { name: 'Search by name or code' }).click()
  const input = page.locator('#site-header-search input')
  await input.fill('a')
  await expect.poll(() => page.locator('#site-header-search .ticker-search__scroll').isVisible()).toBe(true)

  // Simulate the on-screen keyboard: visualViewport shrinks, window.innerHeight does not.
  await page.evaluate(() => {
    const vv = window.visualViewport
    if (!vv) return
    Object.defineProperty(vv, 'height', { configurable: true, value: 300 })
    vv.dispatchEvent(new Event('resize'))
  })
  await page.waitForTimeout(150)

  const panelHeight = await page.locator('#site-header-search .ticker-search__scroll').evaluate((el) => el.getBoundingClientRect().height)
  expect(panelHeight).toBeLessThan(300)
})
