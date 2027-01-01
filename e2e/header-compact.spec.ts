import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from './fixtures/test'
import { hydrated } from './fixtures/hydrated'

/* The compact (scrolled) header: where the reader is, a readable search with
   its shortcut, and result rows that show the ticker as listed. The index is
   synthetic: suffixed and numeric symbols, and legal names in capitals beside
   listing names, which is the shape the founder's capture showed. */
const INDEX = {
  version: 'header-compact',
  generatedAt: '2026-12-01T00:00:00Z',
  items: [
    { id: 'QAM', kind: 'company', name: 'Quality Assurance Micro Devices, Inc.', exchange: 'NMS', hasSignals: false },
    { id: 'QANV-B.CO', kind: 'company', name: 'Qa Nordic Pharma A/S', legal_name: 'QA NORDIC PHARMA A/S', entity_id: 'qa-e1', exchange: 'CPH', hasSignals: true },
    { id: '990858.SZ', kind: 'company', name: 'Qa Yibin Spirits Co.,Ltd.', exchange: 'SHZ', hasSignals: false },
    { id: 'QAMP', kind: 'company', name: 'QAMP', legal_name: 'Qa Meta Platforms, Inc.', entity_id: 'qa-e2', exchange: 'NMS', hasSignals: false },
    { id: 'QAZ.XX', kind: 'company', name: 'Qa Unknown Venue Ltd', exchange: 'ZZZ', hasSignals: false },
    { id: 'QAK', kind: 'company', name: 'Qa Korea Electronics Co., Ltd.', exchange: 'NMS', hasSignals: false },
    { id: 'QALG.L', kind: 'company', name: 'Qa International Consolidated Airlines Group, S.A.', exchange: 'LSE', hasSignals: false },
  ],
}

async function withIndex(page: Page, index: typeof INDEX = INDEX) {
  await page.route('**/api/tickers/index', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(index) }),
  )
}

/* Synthetic marks drawn for QA (e2e/fixtures/logos), served as if from our
   own /logos/ path; any request to another origin for an image is recorded. */
const LOGOS = path.join(process.cwd(), 'e2e', 'fixtures', 'logos')
async function withLogos(page: Page) {
  await page.route('**/logos/*.svg', (route) => {
    const file = path.join(LOGOS, path.basename(new URL(route.request().url()).pathname))
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: fs.readFileSync(file) })
  })
}

/* Lenis eases a wheel turn over several frames: wait until the page has moved
   from where it was and then stopped. */
async function wheelAndSettle(page: Page, deltaY: number) {
  const start = await page.evaluate(() => window.scrollY)
  await page.mouse.wheel(0, deltaY)
  let last = Number.NaN
  await expect
    .poll(
      async () => {
        const y = await page.evaluate(() => window.scrollY)
        const settled = y !== start && y === last
        last = y
        return settled
      },
      { intervals: [150], timeout: 10_000 },
    )
    .toBe(true)
}

async function scrollIntoCompact(page: Page) {
  await page.mouse.move(400, 400)
  await wheelAndSettle(page, 900)
  // Scrolling back up brings the header back from its scroll-down hiding.
  await wheelAndSettle(page, -200)
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('chrome-scrolled'))).toBe(true)
  await expect(page.locator('.site-header')).toBeInViewport()
}

test.describe('compact header', () => {
  test.skip(!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && !process.env.PLAYWRIGHT_BASE_URL,
    'Ticker browser QA needs the dedicated Development Clerk key to avoid keyless redirects.')

  test('names the company, its tab and goes back to the top', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    const place = page.locator('.site-header__context')
    await expect(place).toBeHidden()

    await scrollIntoCompact(page)
    await expect(place).toBeVisible()
    await expect(place).toHaveAttribute('aria-label', 'Quality Assurance Micro Devices, Inc., Overview, back to top')
    await expect(place.locator('.site-header__context-plate')).toHaveText('QAM')

    await place.click()
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeLessThan(5)
  })

  test('the place waits until the page heading has scrolled under the bar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    // At the top, after the page has replaced its heading while loading, the
    // place is not marked as scrolled away.
    await page.waitForTimeout(1200)
    await expect(page.locator('.site-header__context')).not.toHaveAttribute('data-away', '')
    await page.mouse.move(400, 400)
    await page.mouse.wheel(0, 60)
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('chrome-scrolled'))).toBe(true)
    // The company's own name is still on screen: the bar does not repeat it.
    await expect(page.locator('main h1')).toBeInViewport()
    await expect(page.locator('.site-header__context')).toBeHidden()
  })

  for (const [path, tab] of [['/stocks/QAFLC/holdings', 'Holdings'], ['/stocks/QAFLC', 'Overview'], ['/stocks/QAM/ownership', 'Ownership & Capital']] as const) {
    test(`the place names the tab the reader is on: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(path)
      await hydrated(page)
      await scrollIntoCompact(page)
      await expect(page.locator('.site-header__context-tab')).toHaveText(tab)
    })
  }

  test('keyboard: Tab reaches the place, Enter goes to the top and focus lands on the page heading', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    await scrollIntoCompact(page)
    const place = page.locator('.site-header__context')
    await expect(place).toBeVisible()
    await page.locator('.site-header__brand').focus()
    await page.keyboard.press('Tab')
    await expect(place).toBeFocused()
    // Focus on the place keeps the bar as it is: the place stays in view, and
    // the field still reads "Search" (its placeholder stays hidden under the label).
    await page.waitForTimeout(700)
    await expect(place).toBeVisible()
    await expect(place).toBeFocused()
    const placeholderOpacity = await page
      .locator('[data-header-search] input')
      .evaluate((input) => getComputedStyle(input, '::placeholder').opacity)
    expect(placeholderOpacity).toBe('0')
    // Tab into the field folds the place; Shift+Tab comes back to it and unfolds it.
    await page.keyboard.press('Tab')
    await expect(page.locator('[data-header-search] input')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(place).toBeFocused()
    await page.waitForTimeout(700)
    await expect(place).toBeVisible()
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeLessThan(5)
    await expect(page.locator('main h1')).toBeFocused()
    // The heading that took focus shows the ring (C5).
    await expect(page.locator('main h1')).toHaveCSS('outline-style', 'solid')
  })

  test('a company picked from the compact search opens at its top', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.keyboard.press('ControlOrMeta+k')
    await page.keyboard.type('qak')
    await expect(page.getByRole('option', { name: /QAK/ })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/stocks\/QAK$/)
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeLessThan(5)
  })

  test('the open search panel takes the header backdrop, and a press on it acts on nothing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible()
    await expect(page.locator('html')).toHaveClass(/has-header-menu/)
    const url = page.url()
    await page.mouse.click(720, 700)
    await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeHidden()
    await expect(page.locator('html')).not.toHaveClass(/has-header-menu/)
    expect(page.url()).toBe(url)
  })

  test('names a header destination with its menu name', async ({ page }) => {
    // Short enough for the ranking's title to scroll under the bar.
    await page.setViewportSize({ width: 1440, height: 480 })
    await withIndex(page)
    await page.goto('/picks/weekly')
    await hydrated(page)
    await scrollIntoCompact(page)
    await expect(page.locator('.site-header__context')).toHaveAttribute('aria-label', 'This week, back to top')
  })

  test('the compact field reads Search, and the shortcut opens it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    await scrollIntoCompact(page)
    await expect(page.locator('.site-header__search-hint')).toBeVisible()
    await expect(page.locator('.site-header__search-hint-word')).toHaveText('Search')

    // Scrolled down, the header hides; the shortcut still reaches the field.
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(400)
    await page.keyboard.press('ControlOrMeta+k')
    const field = page.locator('[data-header-search] input')
    await expect(field).toBeFocused()
    await expect(page.locator('.site-header')).toBeInViewport()
    await expect(page.locator('.site-header__context')).toBeHidden()
    await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeHidden()
  })

  test('results lead with the listing name, its ticker right after it, the venue below', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.keyboard.press('ControlOrMeta+k')
    await page.keyboard.type('qa')

    const nordic = page.getByRole('option', { name: /QANV-B\.CO/ })
    await expect(nordic.locator('.ticker-search__mark-code')).toHaveText('QANV-B')
    await expect(nordic.locator('.ticker-search__mark-suffix')).toHaveText('.CO')
    await expect(nordic.locator('.ticker-search__venue')).toHaveText('Copenhagen')
    // The listing's own name, not the register's capitals.
    await expect(nordic.locator('.ticker-search__name')).toHaveText('Qa Nordic Pharma A/S')

    const numeric = page.getByRole('option', { name: /990858\.SZ/ })
    await expect(numeric.locator('.ticker-search__mark-code')).toHaveText('990858')
    await expect(numeric.locator('.ticker-search__venue')).toHaveText('Shenzhen')

    // A listing named only by its symbol shows the legal name instead.
    await expect(page.getByRole('option', { name: /QAMP/ }).locator('.ticker-search__name')).toHaveText('Qa Meta Platforms, Inc.')

    // An unknown suffix is not guessed: the whole symbol, no venue.
    const unknown = page.getByRole('option', { name: /QAZ\.XX/ })
    await expect(unknown.locator('.ticker-search__mark-code')).toHaveText('QAZ.XX')
    await expect(unknown.locator('.ticker-search__venue')).toHaveCount(0)

    // Read as "Name, TICKER, Venue" (founder, 2026-12-02).
    await expect(nordic).toHaveAccessibleName('Qa Nordic Pharma A/S, QANV-B.CO, Copenhagen')
    await expect(unknown).toHaveAccessibleName('Qa Unknown Venue Ltd, QAZ.XX')

    // Names come first and line up; each ticker sits right after its name, on its line.
    const geometry = await page.getByRole('option').evaluateAll((rows) =>
      rows.map((row) => {
        const name = row.querySelector('.ticker-search__name')!.getBoundingClientRect()
        const plate = row.querySelector('.ticker-search__mark')!
        const box = plate.getBoundingClientRect()
        return {
          nameLeft: Math.round(name.left),
          gap: box.left - name.right,
          sameLine: Math.abs((box.top + box.bottom) / 2 - (name.top + name.bottom) / 2) < 3,
          plateWhole: plate.scrollWidth <= plate.clientWidth,
          height: Math.round(row.getBoundingClientRect().height),
        }
      }),
    )
    expect(new Set(geometry.map((row) => row.nameLeft)).size).toBe(1)
    for (const row of geometry) {
      expect(row.gap).toBeGreaterThanOrEqual(4)
      expect(row.gap).toBeLessThan(12)
      expect(row.sameLine).toBe(true)
      expect(row.plateWhole).toBe(true)
    }
    // A row without a venue keeps the height of the others.
    expect(new Set(geometry.map((row) => row.height)).size).toBe(1)
  })

  test('phone: a row says nothing about tracking, recent rows included', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.addInitScript(() => {
      try {
        localStorage.setItem('spy_recent_tickers_v1', JSON.stringify(['QANV-B.CO']))
        localStorage.setItem('spy_recent_tickers_saved_v1', String(Date.now()))
      } catch {}
    })
    await withIndex(page)
    await page.goto('/picks/weekly')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.locator('.site-header__search-trigger').click()
    const row = page.getByRole('option', { name: /QANV-B\.CO/ }).first()
    await expect(row).toBeVisible()
    // The index marks this row hasSignals: no "Tracked" word, glyph or chip (founder, 2026-12-02).
    await expect(row).not.toContainText('Tracked')
    await expect(row.locator('.ticker-search__status-chip')).toHaveCount(0)
  })

  test('logos: ours only, decorative, and an empty tile where a company has none', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const withMarks = {
      ...INDEX,
      items: INDEX.items.map((item) =>
        item.id === 'QAM' ? { ...item, logo: '/logos/qa-micro.svg' }
          : item.id === 'QANV-B.CO' ? { ...item, logo: '/logos/qa-nordic.svg' }
            : item.id === 'QAK' ? { ...item, logo: 'https://img.example.com/qak.png' }
              : item.id === 'QAMP' ? { ...item, logo: '/logos/missing.svg' }
                : item,
      ),
    }
    const foreign: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (request.resourceType() === 'image' && url.origin !== new URL(page.url() || 'http://localhost').origin) foreign.push(url.href)
    })
    await withIndex(page, withMarks)
    await withLogos(page)
    await page.goto('/picks/weekly')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.locator('[data-header-search] input').click()
    await page.keyboard.type('qa')
    const nordic = page.getByRole('option', { name: /QANV-B\.CO/ })
    await expect(nordic.locator('.ticker-search__logo img')).toHaveJSProperty('complete', true)
    expect(await nordic.locator('.ticker-search__logo img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    // Decorative: the option's name is the symbol and the name, read once.
    await expect(nordic.locator('.ticker-search__logo')).toHaveAttribute('aria-hidden', 'true')
    await expect(nordic.locator('.ticker-search__logo img')).toHaveAttribute('alt', '')
    // A third-party URL from the index is never loaded; a missing file falls back.
    await expect(page.getByRole('option', { name: /QAK/ }).locator('.ticker-search__logo[data-empty]')).toHaveCount(1)
    await expect(page.getByRole('option', { name: /QAMP/ }).locator('.ticker-search__logo[data-empty]')).toHaveCount(1)
    await expect(page.getByRole('option', { name: /QAZ\.XX/ }).locator('.ticker-search__logo[data-empty]')).toHaveCount(1)
    expect(foreign).toEqual([])
    // Names still line up after the logo column, with or without a logo.
    const lefts = await page.getByRole('option').locator('.ticker-search__name').evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().left)),
    )
    expect(new Set(lefts).size).toBe(1)
  })

  test('phone: no logo column, even when the index has logos; the name leads', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await withIndex(page, { ...INDEX, items: INDEX.items.map((item) => ({ ...item, logo: '/logos/qa-micro.svg' })) })
    await withLogos(page)
    await page.goto('/picks/weekly')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.locator('.site-header__search-trigger').click()
    await page.keyboard.type('qa')
    const row = page.getByRole('option', { name: /QANV-B\.CO/ })
    await expect(row).toBeVisible()
    await expect(row.locator('.ticker-search__logo')).toBeHidden()
    const { nameInset, plateGap } = await row.evaluate((node) => {
      const name = node.querySelector('.ticker-search__name')!.getBoundingClientRect()
      const plate = node.querySelector('.ticker-search__mark')!.getBoundingClientRect()
      return { nameInset: name.left - node.getBoundingClientRect().left, plateGap: plate.left - name.right }
    })
    expect(nameInset).toBeLessThan(16)
    expect(plateGap).toBeLessThan(12)
  })

  test('no logo on show: rows start with the name, with no empty tiles', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/picks/weekly')
    await hydrated(page)
    await scrollIntoCompact(page)
    await page.locator('[data-header-search] input').click()
    await page.keyboard.type('qa')
    await expect(page.getByRole('option').first()).toBeVisible()
    await expect(page.locator('.ticker-search__logo')).toHaveCount(0)
  })

  for (const width of [320, 360, 375, 390]) {
    test(`phone ${width}px: the bar fits; a long name truncates, its ticker stays whole`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 })
      await withIndex(page)
      await page.goto('/picks/weekly')
      await hydrated(page)
      await scrollIntoCompact(page)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
      await page.locator('.site-header__search-trigger').click()
      await page.keyboard.type('qa')
      const row = page.getByRole('option', { name: /QANV-B\.CO/ })
      await expect(row.locator('.ticker-search__mark-code')).toHaveText('QANV-B')
      const fits = await row.evaluate((node) => node.getBoundingClientRect().right <= window.innerWidth)
      expect(fits).toBe(true)
      const long = await page.getByRole('option', { name: /QALG\.L/ }).evaluate((node) => {
        const name = node.querySelector<HTMLElement>('.ticker-search__name')!
        const plate = node.querySelector<HTMLElement>('.ticker-search__mark')!
        const box = plate.getBoundingClientRect()
        const nameBox = name.getBoundingClientRect()
        return {
          truncated: name.scrollWidth > name.clientWidth,
          plateWhole: plate.scrollWidth <= plate.clientWidth && box.right <= node.getBoundingClientRect().right,
          sameLine: Math.abs((box.top + box.bottom) / 2 - (nameBox.top + nameBox.bottom) / 2) < 3,
        }
      })
      expect(long).toEqual({ truncated: true, plateWhole: true, sameLine: true })
      // The row without a venue is as tall as the others.
      const heights = await page.getByRole('option').evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)))
      expect(new Set(heights).size).toBe(1)
    })
  }

  test('reduced motion: the place appears without moving', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await withIndex(page)
    await page.goto('/stocks/QAM')
    await hydrated(page)
    await scrollIntoCompact(page)
    const transition = await page.locator('.site-header__context').evaluate((node) => getComputedStyle(node).transitionProperty)
    expect(transition).not.toContain('max-width')
  })
})
