import { expect, test, type Locator } from '@playwright/test'

async function expectMark(link: Locator, format: 'logo' | 'simbolo', theme: 'light' | 'dark') {
  await expect(link).toHaveAccessibleName(/^Vesconte( home)?$/)
  await expect(link).toHaveAttribute('href', '/')
  const mark = link.locator('[data-vesconte-mark]')
  await expect(mark).toBeVisible()
  await expect(mark).toHaveCSS('background-image', new RegExp(`vesconte-${format}-${theme}\\.svg`))
  await mark.evaluate(async (element) => {
    const image = new Image()
    image.src = getComputedStyle(element).backgroundImage.split('"')[1]
    await image.decode()
  })
}

test('the header keeps the name when it fits and follows a manual theme change', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/faq')
  await page.evaluate(() => document.fonts.ready)
  const brand = page.locator('.site-header__brand')
  const footer = page.locator('.site-footer').getByRole('link', { name: 'Vesconte' })
  await expectMark(footer, 'logo', 'dark')
  await expectMark(brand, 'logo', 'dark')

  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await expectMark(footer, 'logo', 'light')
  for (const width of [1440, 820, 768, 480, 390, 320, 280]) {
    await page.setViewportSize({ width, height: 844 })
    await expectMark(brand, width >= 480 ? 'logo' : 'simbolo', 'light')
    const bounds = await brand.evaluate((link) => {
      const next = document.querySelector<HTMLElement>('[data-header-search]')!
      const cluster = document.querySelector<HTMLElement>('.site-header__cluster')!
      const left = (next.offsetWidth ? next : cluster).getBoundingClientRect().left
      return { gap: left - link.getBoundingClientRect().right, edge: innerWidth - cluster.getBoundingClientRect().right }
    })
    expect(bounds.gap).toBeGreaterThanOrEqual(0)
    expect(bounds.edge).toBeGreaterThanOrEqual(0)
  }
})

test('the phone homepage gives the idle search space to the name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const brand = page.locator('.site-header__brand')
  await expectMark(brand, 'logo', 'light')
  await expect(page.locator('html')).toHaveClass(/hero-reveal-ready/)
  await page.mouse.wheel(0, 500)
  await expect(page.locator('html')).toHaveClass(/chrome-scrolled/)
  await expectMark(brand, 'simbolo', 'light')
  await expect(page.getByRole('button', { name: 'Search tickers or companies' })).toHaveCSS('opacity', '1')
})

test('account pages and landscape ticker bars show the name, narrow ticker bars use the symbol', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/sign-in')
  await expectMark(page.locator('.auth-page__brand'), 'logo', 'dark')
  await page.goto('/stocks/QAS')
  const brand = page.locator('[data-ticker-chrome="ready"] [data-ticker-brand]')
  await expectMark(brand, 'simbolo', 'dark')
  for (const width of [480, 640, 767]) {
    await page.setViewportSize({ width, height: 360 })
    await expectMark(brand, 'logo', 'dark')
    await expect(page.locator('[data-ticker-price]')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeInViewport()
  }
})
