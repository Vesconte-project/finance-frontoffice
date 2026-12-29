import { expect, test, type Page } from '@playwright/test'

const tickerItems = [
  { id: 'AAPL', kind: 'company', name: 'Alpha One', exchange: 'NASDAQ', hasSignals: true },
  { id: 'AMZN', kind: 'company', name: 'Alpha Two', exchange: 'NASDAQ', hasSignals: true },
  { id: 'AMD', kind: 'company', name: 'Alpha Three', exchange: 'NASDAQ', hasSignals: true },
  { id: 'ABNB', kind: 'company', name: 'Alpha Four', exchange: 'NASDAQ', hasSignals: false },
  { id: 'ADBE', kind: 'company', name: 'Alpha Five', exchange: 'NASDAQ', hasSignals: false },
  { id: 'ARM', kind: 'company', name: 'Alpha Six', exchange: 'NASDAQ', hasSignals: false },
]

async function openHomepage(page: Page, viewport = { width: 1440, height: 900 }, items: object[] = tickerItems) {
  await page.route('**/api/tickers/index', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items }),
    })
  )
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.setViewportSize(viewport)
  const tickerIndexLoaded = page.waitForResponse((response) => response.url().includes('/api/tickers/index'))
  await page.goto('/', { waitUntil: 'load' })
  await tickerIndexLoaded
  await page.evaluate(() => document.fonts.ready)
}

function searchInput(page: Page) {
  return page.locator('[data-dock-search] input[role="combobox"]')
}

// The hero field sleeps until asked for (TapToActivateField), as a reader's
// tap or Tab would wake it.
async function activateSearch(page: Page) {
  await page.locator('[data-dock-search] .dock-search__field').click()
  const input = searchInput(page)
  await expect(input).toBeFocused()
  return input
}

async function openResults(page: Page) {
  const input = await activateSearch(page)
  await input.fill('alpha')
  await expect(input).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('option')).toHaveCount(4)
  return input
}

function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement
    return {
      clientWidth: root.clientWidth,
      scrollWidth: root.scrollWidth,
    }
  })
}

test('homepage search exposes four stable options and complete combobox semantics', async ({ page }) => {
  await openHomepage(page)
  const input = await openResults(page)
  const listboxId = await input.getAttribute('aria-controls')

  expect(listboxId).toBeTruthy()
  await expect(page.locator(`#${listboxId}`)).toHaveRole('listbox')
  await expect(page.getByRole('option')).toHaveCount(4)

  const retainedOption = await page.getByRole('option', { name: /Alpha One/ }).elementHandle()
  expect(retainedOption).toBeTruthy()
  await input.fill('alpha one')
  await expect(page.getByRole('option')).toHaveCount(1)
  expect(await retainedOption!.evaluate((element) => element.isConnected)).toBe(true)
  await input.fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(4)

  await input.press('ArrowDown')
  const firstActiveId = await input.getAttribute('aria-activedescendant')
  expect(firstActiveId).toBeTruthy()
  await expect(page.locator(`#${firstActiveId}`)).toHaveAttribute('aria-selected', 'true')

  await input.press('ArrowDown')
  const secondActiveId = await input.getAttribute('aria-activedescendant')
  expect(secondActiveId).toBeTruthy()
  expect(secondActiveId).not.toBe(firstActiveId)

  await input.press('ArrowUp')
  await expect(input).toHaveAttribute('aria-activedescendant', firstActiveId!)
  await input.press('Escape')
  await expect(input).toHaveAttribute('aria-expanded', 'false')
  await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/)

  await input.press('ArrowDown')
  await expect(input).toHaveAttribute('aria-expanded', 'true')
  await page.route('**/stocks/AAPL*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><html><body><main>Selected AAPL</main></body></html>',
    })
  )
  await Promise.all([
    page.waitForURL(/\/stocks\/AAPL$/),
    input.press('Enter'),
  ])
})

for (const viewport of [
  { name: 'small-mobile', width: 320, height: 568 },
  { name: 'desktop', width: 1440, height: 900 },
]) {
  test(`open homepage search has no horizontal overflow at ${viewport.name}`, async ({ page }) => {
    await openHomepage(page, viewport)
    await openResults(page)

    expect(await horizontalOverflow(page)).toEqual({
      clientWidth: viewport.width,
      scrollWidth: viewport.width,
    })
  })
}

test('a list saved by the previous version of the site is not taken for the current one', async ({ page }) => {
  // What a page opened before the rows changed leaves behind: the current tag, and no listing.
  await page.addInitScript(() => sessionStorage.setItem('spy_ticker_index_v1', JSON.stringify({ items: [], etag: '"current"' })))
  await page.route('**/api/tickers/index', (route) =>
    route.request().headers()['if-none-match'] === '"current"'
      ? route.fulfill({ status: 304 })
      : route.fulfill({ status: 200, contentType: 'application/json', headers: { etag: '"current"' }, body: JSON.stringify({ items: tickerItems }) }))
  await page.goto('/', { waitUntil: 'load' })
  await openResults(page)
})

test('homepage search removes transitions and row animation for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openHomepage(page)
  await openResults(page)

  const motion = await page.evaluate(() => {
    const dock = document.querySelector<HTMLElement>('.dock-search')
    const panel = document.querySelector<HTMLElement>('.dock-search .ticker-search__panel')
    const option = document.querySelector<HTMLElement>('.dock-search [role="option"]')
    return {
      dockTransition: dock ? getComputedStyle(dock).transitionDuration : null,
      panelTransition: panel ? getComputedStyle(panel).transitionDuration : null,
      optionAnimation: option ? getComputedStyle(option).animationName : null,
    }
  })

  expect(motion).toEqual({
    dockTransition: '0s',
    panelTransition: '0s',
    optionAnimation: 'none',
  })
})

test('on a wide screen the field keeps its place while its results are open', async ({ page }) => {
  await openHomepage(page, { width: 1440, height: 900 })
  const top = () => page.locator('[data-dock-search]').evaluate((element) => element.getBoundingClientRect().top)
  const closed = await top()
  await openResults(page)
  await page.waitForTimeout(400)
  expect(Math.abs((await top()) - closed)).toBeLessThanOrEqual(1)
})

test('the homepage search keeps the plate even when the index carries logos (FV-25)', async ({ page }) => {
  await page.route('**/logos/*.svg', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>' }),
  )
  await openHomepage(page, { width: 1440, height: 900 }, tickerItems.map((item) => ({ ...item, logo: '/logos/qa-mark.svg' })))
  await openResults(page)
  await expect(page.locator('.ticker-search__logo')).toHaveCount(0)
})
