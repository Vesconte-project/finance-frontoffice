import { expect, test } from '@playwright/test'

test('home and internal pages align the header brand at rest', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('hero-reveal-ready'))).toBe(true)
  await page.waitForTimeout(1500)
  const homeY = await page.locator('.site-header__brand').evaluate((brand) => {
    const rect = brand.getBoundingClientRect()
    return rect.top + rect.height / 2
  })

  await page.goto('/faq')
  const internalY = await page.locator('.site-header__brand').evaluate((brand) => {
    const rect = brand.getBoundingClientRect()
    return rect.top + rect.height / 2
  })
  expect(Math.abs(homeY - internalY)).toBeLessThanOrEqual(1)
})

for (const route of ['/', '/stocks/NFLX/financials', '/markets/network']) {
  test(`shared header menu on ${route}`, async ({ page }) => {
    test.skip(route.startsWith('/stocks/') && !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      'Ticker browser QA needs the dedicated Development Clerk key to avoid keyless redirects.')
    await page.goto(route)
    const header = page.locator('.site-header')
    await expect(header).toHaveCount(1)
    await expect(header).toHaveAttribute('data-active-href', route)

    const today = header.getByRole('button', { name: 'Today' })
    await today.click()
    await expect(today).toHaveAttribute('aria-expanded', 'true')
    await expect(header.locator('.site-header__tile--text')).toContainText('Today')

  })
}

for (const width of [820, 1920]) {
  test(`shared header menu fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.locator('.site-header').getByRole('button', { name: 'Today' }).click()
    const grid = page.locator('.site-header__dropgrid')
    await expect(grid).toBeVisible()
    const fits = await grid.evaluate((node) => {
      const rect = node.getBoundingClientRect()
      return rect.left >= 0 && rect.right <= window.innerWidth
    })
    expect(fits).toBe(true)
  })
}

test('the header sits on the edges of the page content at every width', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // What marks the content's left and right edge on each page.
  const pages = {
    '/': ['[data-home-directory] h2', null],
    '/stocks/QAS': ['[data-ticker-chrome="ready"] [data-ticker-navigation]', '[data-ticker-chrome="ready"] [data-ticker-actions]'],
    '/picks/weekly': ['main h1', null],
    '/calendar': ['[data-calendar-stage] h1', null],
  } as const
  const problems: string[] = []
  for (const [route, [start, end]] of Object.entries(pages)) {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(route)
    await expect(page.locator(start).first()).toBeVisible()
    await expect(page.locator('.site-header__join')).toBeVisible()
    for (const width of [768, 820, 1024, 1135, 1280, 1440, 1536, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      const gaps = await page.evaluate(([from, to]) => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
        return {
          left: box('.site-header__brand [data-vesconte-mark]').left - box(from!).left,
          right: to ? box('.site-header__join').right - box(to).right : 0,
        }
      }, [start, end])
      if (Math.abs(gaps.left) > 2 || Math.abs(gaps.right) > 2) problems.push(`${route} ${width}px: ${JSON.stringify(gaps)}`)
    }
  }
  expect(problems).toEqual([])
})

test('the company name is larger than the wordmark and starts under it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/stocks/QAS')
  const name = page.locator('[data-ticker-chrome="ready"] [data-ticker-name]')
  await expect(name).toBeVisible()
  const mark = (await page.locator('.site-header__brand [data-vesconte-mark]').boundingBox())!
  // In the artwork the name starts 342 units into 1280.5, and its capital is 150 of 264 units high.
  expect(Math.abs((await name.boundingBox())!.x - (mark.x + mark.width * 342 / 1280.5))).toBeLessThanOrEqual(2)
  const size = await name.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
  expect(size).toBeGreaterThan(mark.height * 150 / 264)
})
