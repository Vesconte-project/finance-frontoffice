import { expect, test, type Locator, type Page } from '@playwright/test'
import { THEME_BAR_COLOR, THEME_STORAGE_KEY, type Theme } from '../lib/theme'

/*
 * The reader's theme: System (the browser's, live), Light or Dark, kept in this
 * browser (lib/theme.ts). Nobody is signed in here. `tests/theme-choice.test.ts`
 * holds the two copies of the dark palette equal; this holds the page to it.
 */

const PAPER: Record<Theme, string> = { light: 'rgb(242, 243, 245)', dark: 'rgb(15, 22, 32)' }
const other = (theme: Theme): Theme => (theme === 'dark' ? 'light' : 'dark')

const footerControl = (page: Page): Locator => page.locator('.site-footer').getByRole('radiogroup', { name: 'Theme' })
const option = (page: Page, name: string): Locator => footerControl(page).getByRole('radio', { name, exact: true })

async function chosenBefore(page: Page, theme: Theme) {
  await page.addInitScript(([key, value]) => { if (!sessionStorage.getItem('qa-theme-set')) { sessionStorage.setItem('qa-theme-set', '1'); localStorage.setItem(key, value) } }, [THEME_STORAGE_KEY, theme] as const)
}

/** What the reader sees and what the browser's own bars are told. */
async function expectTheme(page: Page, theme: Theme, explicit: boolean) {
  if (explicit) await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  else await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/)
  await expect(page.locator('body')).toHaveCSS('background-color', PAPER[theme])
  await expect(page.locator('html')).toHaveCSS('color-scheme', theme)
  const first = (name: string) => page.evaluate((meta) => {
    const applies = [...document.querySelectorAll<HTMLMetaElement>(`meta[name="${meta}"]`)].find((element) => !element.media || matchMedia(element.media).matches)
    return applies?.content
  }, name)
  expect(await first('theme-color')).toBe(THEME_BAR_COLOR[theme])
  expect(await first('color-scheme')).toBe(explicit ? theme : 'light dark')
}

for (const theme of ['light', 'dark'] as const) {
  for (const route of ['/', '/faq', '/stocks/QAS', '/picks/long-term', '/sign-in']) {
    test(`${theme} chosen on a ${other(theme)} browser is there from the first paint: ${route}`, async ({ page }) => {
      const complaints: string[] = []
      page.on('console', (message) => { if (/hydrat|did not match|didn't match/i.test(message.text())) complaints.push(message.text()) })
      page.on('pageerror', (error) => { if (/hydrat/i.test(error.message)) complaints.push(error.message) })
      await page.emulateMedia({ colorScheme: other(theme), reducedMotion: 'reduce' })
      await chosenBefore(page, theme)
      await page.addInitScript(() => {
        const seen: string[] = []
        ;(window as unknown as { __paints: string[] }).__paints = seen
        new PerformanceObserver((list) => list.getEntries().forEach(() => seen.push(getComputedStyle(document.body).backgroundColor))).observe({ type: 'paint', buffered: true })
      })
      await page.goto(route, { waitUntil: 'load' })
      await expectTheme(page, theme, true)
      await expect.poll(() => page.evaluate(() => (window as unknown as { __paints: string[] }).__paints.length)).toBeGreaterThan(0)
      expect(new Set(await page.evaluate(() => (window as unknown as { __paints: string[] }).__paints))).toEqual(new Set([PAPER[theme]]))
      if (route === '/') await expect(page.locator('[data-theme-control]')).toHaveCount(0)
      else await expect(option(page, theme === 'dark' ? 'Dark' : 'Light')).toHaveAttribute('aria-checked', 'true')
      expect(complaints).toEqual([])
    })
  }
}

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} chosen on a ${other(theme)} browser is on a page the server could not draw before anything is drawn on it`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: other(theme), reducedMotion: 'reduce' })
    await chosenBefore(page, theme)
    // The theme at the moment the first element of the page itself is there. Until then the reader looks
    // at a blank window, in the colour the browser gives this theme.
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector('main, h1, h2, [role="alert"]')) return
        observer.disconnect()
        ;(window as unknown as { __atFirst: string | null }).__atFirst = (window as unknown as { __blank?: string | null }).__blank ?? null
      }).observe(document, { childList: true, subtree: true })
      const look = () => {
        if ((window as unknown as { __atFirst?: string | null }).__atFirst !== undefined) return
        ;(window as unknown as { __blank: string | null }).__blank = document.documentElement?.getAttribute('data-theme') ?? null
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    // It fails while the server draws it, so what arrives is Next's own shell, without the head script.
    const response = await page.goto('/qa/route-error', { waitUntil: 'load' })
    expect(await response?.text()).toContain('id="__next_error__"')
    await expect(page.getByText('This page didn’t load')).toBeVisible()
    await expectTheme(page, theme, true)
    expect(await page.evaluate(() => (window as unknown as { __atFirst?: string | null }).__atFirst)).toBe(theme)
  })
}

test('the homepage menu reads the same whoever chose dark', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const labels = async () => {
    await page.goto('/', { waitUntil: 'load' })
    await expect(async () => {
      const menu = page.getByRole('button', { name: 'Today', exact: true })
      if (await menu.getAttribute('aria-expanded') !== 'true') await menu.click()
      await expect(page.locator('.site-header__tile-label').first()).toBeVisible({ timeout: 1000 })
    }).toPass()
    // The colours, not one for each entry: the entries behind a feature arrive after the menu opens.
    return page.locator('.site-header__tile-label').evaluateAll((elements) => [...new Set(elements.map((element) => getComputedStyle(element).color))])
  }
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  const browser = await labels()
  expect(browser.length).toBeGreaterThan(0)
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.evaluate((key) => localStorage.setItem(key, 'dark'), THEME_STORAGE_KEY)
  expect(await labels()).toEqual(browser)
})

test('the footer control changes the page, keeps the choice and gives it back to the browser', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(option(page, 'System')).toHaveAttribute('aria-checked', 'true')
  await expectTheme(page, 'light', false)

  await option(page, 'Dark').click()
  await expect(option(page, 'Dark')).toHaveAttribute('aria-checked', 'true')
  await expectTheme(page, 'dark', true)
  // The fade ends and the page's own transitions come back.
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-switching', /.*/)

  await page.locator('.site-footer').getByRole('link', { name: 'Pricing' }).click()
  await expect(page).toHaveURL(/\/pricing$/)
  await expectTheme(page, 'dark', true)
  await page.reload({ waitUntil: 'load' })
  await expectTheme(page, 'dark', true)

  // After a reload the page carries the two metas it was served and the reader's own two; a change and a
  // navigation must leave React's alone.
  await option(page, 'Dark').press('ArrowLeft')
  await expect(option(page, 'Light')).toBeFocused()
  await expectTheme(page, 'light', true)
  await page.locator('.site-footer').getByRole('link', { name: 'FAQ' }).click()
  await expect(page).toHaveURL(/\/faq$/)
  await expectTheme(page, 'light', true)

  await option(page, 'System').click()
  await expectTheme(page, 'light', false)
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_STORAGE_KEY)).toBeNull()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectTheme(page, 'dark', false)
})

test('the control takes its place before it can be used, and fits a small phone', async ({ page, browser }, testInfo) => {
  const still = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 640 }, baseURL: testInfo.project.use.baseURL, storageState: testInfo.project.use.storageState })
  const served = await still.newPage()
  await served.goto('/faq')
  await expect(served.locator('.site-footer [data-theme-control="pending"]')).toBeVisible()
  await expect(served.locator('.site-footer [role="radio"]')).toHaveCount(0)
  const before = await served.locator('.site-footer [data-theme-control]').boundingBox()
  await still.close()

  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(footerControl(page)).toBeVisible()
  const after = await page.locator('.site-footer [data-theme-control="ready"]').boundingBox()
  expect({ width: after!.width, height: after!.height }).toEqual({ width: before!.width, height: before!.height })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('a second tab follows, and clearing the storage returns to System', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(footerControl(page)).toBeVisible()
  const second = await context.newPage()
  await second.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await second.goto('/pricing', { waitUntil: 'load' })
  await option(second, 'Dark').click()
  await expectTheme(page, 'dark', true)
  await expect(option(page, 'Dark')).toHaveAttribute('aria-checked', 'true')
  await second.evaluate(() => localStorage.clear())
  await expectTheme(page, 'light', false)
})

test('a browser that blocks storage still keeps the choice from page to page', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) Storage.prototype[method] = () => { throw new DOMException('blocked', 'SecurityError') }
  })
  await page.goto('/faq', { waitUntil: 'load' })
  await option(page, 'Dark').click()
  await expectTheme(page, 'dark', true)
  await page.locator('.site-footer').getByRole('link', { name: 'Pricing' }).click()
  await expect(page).toHaveURL(/\/pricing$/)
  await expectTheme(page, 'dark', true)
  await expect(option(page, 'Dark')).toHaveAttribute('aria-checked', 'true')
})

test("a still sky takes the new theme's colours", async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('/picks/long-term', { waitUntil: 'load' })
  const sky = page.locator('canvas[data-rankings-universe]')
  await expect(sky).toBeVisible()
  /** Red minus blue of the ink: the blue accent is below zero, the ochre above. */
  const warmth = () => sky.evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let sum = 0
    let weight = 0
    for (let i = 0; i < data.length; i += 4) { sum += (data[i] - data[i + 2]) * data[i + 3]; weight += data[i + 3] }
    return weight ? sum / weight : 0
  })
  await expect.poll(warmth).toBeLessThan(0)
  await option(page, 'Dark').click()
  await expect.poll(warmth).toBeGreaterThan(0)
})

test("the reader's own forced palette wins over the choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  await chosenBefore(page, 'dark')
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(option(page, 'Dark')).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/)
})

test('the page that replaces a broken layout keeps the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await chosenBefore(page, 'dark')
  // The layout's scroll runtime listens for `scroll`; breaking that breaks the layout itself.
  await page.addInitScript(() => {
    const listen = window.addEventListener.bind(window)
    window.addEventListener = ((type: string, ...rest: [EventListener, AddEventListenerOptions?]) => {
      if (type === 'scroll') throw new Error('QA: broken layout')
      listen(type, ...rest)
    }) as typeof window.addEventListener
  })
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(page.getByText('This page didn’t load')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('body')).toHaveCSS('background-color', PAPER.dark)
})

test('no control in the footer where the account page has its own', async ({ page }) => {
  await page.goto('/qa/account', { waitUntil: 'load' })
  await expect(page.locator('.site-footer')).toBeVisible()
  await expect(page.locator('.site-footer [data-theme-control]')).toHaveCount(0)
})

test('the footer is no taller for having the control: every page keeps its length', async ({ page }) => {
  await page.goto('/faq', { waitUntil: 'load' })
  await expect(footerControl(page)).toBeVisible()
  const control = page.locator('.site-footer [data-theme-control]')
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    const height = () => page.locator('.site-footer').evaluate((footer) => footer.getBoundingClientRect().height)
    await control.evaluate((node: HTMLElement) => { node.style.display = 'none' })
    const without = await height()
    await control.evaluate((node: HTMLElement) => { node.style.display = '' })
    expect(await height(), `${width} px`).toBeCloseTo(without, 0)
  }
})
