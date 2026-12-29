import { expect, test, type Page } from '@playwright/test'

/**
 * An address with a chapter's id (`/stocks/QAS/valuation#price-assumes`) opens on that chapter, both
 * loaded and reached inside the app, and stays there while the rest of the page comes in.
 * QAWAIT's summary and QASLOW's full history are late (scripts/e2e-backend-stub.mjs); QAFUND is a fund.
 */
const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
} as const

/** The company's header on screen: the server's copy stands beside it, hidden, until the page takes it in. */
const HEADER = '[data-ticker-chrome="ready"]:visible'

/** Inside the app, as a link does: Next's own router, once the page in front is ready, without a page load. */
async function openInApp(page: Page, href: string) {
  await page.waitForLoadState('networkidle')
  await page.evaluate((to) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(to), href)
  await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 15_000 })
}

/** The chapter rests under the header: a phone's header folds by up to 24px as the page scrolls. */
async function expectAt(page: Page, id: string) {
  const offBy = () => page.evaluate((target) => {
    const element = document.querySelector(`[data-stock-ticker-layout] [data-arrival-part="content"] #${target}`)
    return element ? Math.abs(element.getBoundingClientRect().top - parseFloat(getComputedStyle(element).scrollMarginTop)) : null
  }, id)
  await expect.poll(offBy, { timeout: 15_000 }).not.toBeNull()
  await expect.poll(offBy, { timeout: 15_000 }).toBeLessThanOrEqual(24)
  expect(await page.evaluate((target) => {
    const heading = document.getElementById(`${target}-label`)!.getBoundingClientRect()
    const shown = document.elementFromPoint(heading.left + 4, heading.top + heading.height / 2)
    return Boolean(shown?.closest(`#${target}`))
  }, id), 'nothing covers the heading').toBe(true)
}

for (const [size, use] of Object.entries(SIZES)) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test.describe(`${size}, motion ${reducedMotion}`, () => {
      test.use({ ...use, contextOptions: { reducedMotion } })

      test('a loaded address opens on its chapter', async ({ page }) => {
        await page.goto('/stocks/QAS/valuation#price-assumes')
        await expectAt(page, 'price-assumes')
        // The summary is late: the chapter does not exist when the page first shows.
        await page.goto('/stocks/QAWAIT/ownership#shares-outstanding')
        await expectAt(page, 'shares-outstanding')
        await page.goto('/stocks/QAFUND/business#exposure')
        await expectAt(page, 'exposure')
      })

      test('an address opened inside the app reaches its chapter', async ({ page }) => {
        await page.goto('/stocks/QAFUND/fundamentals')
        await expect(page.locator(HEADER)).toBeVisible()
        // The tab left behind has a chapter with the same id.
        await openInApp(page, '/stocks/QAFUND/business#exposure')
        await expect(page.locator('#what-it-holds')).toBeAttached()
        await expectAt(page, 'exposure')
        await openInApp(page, '/stocks/QAWAIT/valuation#price-assumes')
        await expectAt(page, 'price-assumes')
      })
    })
  }
}

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY))

/** The reader leaves the chapter for this height, one that the page has even while it loads. */
async function readOnAt(page: Page, top: number) {
  await page.keyboard.press('Escape')
  await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), top)
  await page.waitForTimeout(300)
  return scrollY(page)
}

/** The page has had time to move to its chapter, and has not. A phone's folding header may give a few pixels. */
async function expectKept(page: Page, top: number) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  expect(Math.abs(await scrollY(page) - top)).toBeLessThanOrEqual(24)
}

for (const [size, use] of Object.entries(SIZES)) {
  test.describe(`${size}, a page the browser restores`, () => {
    test.use(use)

    test('a reload and Back keep the reader where they were', async ({ page }) => {
      await page.goto('/stocks/QAS/valuation#price-assumes')
      await expectAt(page, 'price-assumes')
      const read = await readOnAt(page, 200)
      await page.reload()
      await expectKept(page, read)

      const tab = page.locator(HEADER).getByRole('link', { name: 'Ownership & Capital', exact: true })
      await tab.evaluate((link: HTMLElement) => link.click())
      await expect(page).toHaveURL(/\/ownership$/)
      await expect(page.locator('#who-owns')).toBeAttached()
      await page.waitForTimeout(500)
      await page.goBack()
      await expect(page).toHaveURL(/\/valuation#price-assumes$/)
      await expectKept(page, read)
    })

    test('a reload keeps a height that the page has only once it is drawn', async ({ page }) => {
      for (const [path, id] of [['/stocks/QAS/fundamentals#cash-and-debt', 'cash-and-debt'], ['/stocks/QAS/ownership#buybacks', 'buybacks']]) {
        await page.goto(path)
        await expectAt(page, id)
        await page.waitForLoadState('networkidle')
        const arrived = await scrollY(page)
        expect(arrived).toBeGreaterThan(600)
        await page.reload()
        await expectKept(page, arrived)
        // Where the reader went on to, not the place of the address.
        const read = await readOnAt(page, arrived - 300)
        await page.reload()
        await expectKept(page, read)
        // Once back, the page is the reader's.
        await page.mouse.wheel(0, -200)
        await page.waitForTimeout(500)
        expect(await scrollY(page)).toBeLessThan(read)
      }
    })

    test('Forward keeps the reader where they were', async ({ page }) => {
      await page.goto('/stocks/QAS')
      await expect(page.locator(HEADER)).toBeVisible()
      await openInApp(page, '/stocks/QAS/ownership#price-pays-for')
      await expectAt(page, 'price-pays-for')
      const later = await readOnAt(page, 200)
      await page.goBack()
      await expect(page).toHaveURL(/\/QAS$/)
      await page.waitForTimeout(500)
      await page.goForward()
      await expect(page).toHaveURL(/#price-pays-for$/)
      await expectKept(page, later)
    })

    test('a link pressed after a reload or Back still opens on its chapter', async ({ page }) => {
      await page.goto('/stocks/QAS')
      await expect(page.locator(HEADER)).toBeVisible()
      await openInApp(page, '/stocks/QAS/valuation#price-assumes')
      await expectAt(page, 'price-assumes')
      await page.goBack()
      await expect(page).toHaveURL(/\/QAS$/)
      await page.reload()
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => {
        const link = document.createElement('a')
        link.addEventListener('click', () => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push('/stocks/QAS/valuation#price-assumes'))
        document.body.append(link)
        link.click()
      })
      await expect(page).toHaveURL(/#price-assumes$/)
      await expectAt(page, 'price-assumes')
    })
  })
}

test('a chapter stays in place while a late block above it comes in', async ({ page }) => {
  await page.goto('/stocks/QASLOW?currency=EUR#signals')
  await expectAt(page, 'signals')
  await page.waitForTimeout(7000)
  await expectAt(page, 'signals')
})

/** A block that comes in at the top of the page, where the browser does not hold the scroll itself. */
const addBlockAbove = (page: Page) => page.evaluate(() => {
  document.documentElement.style.overflowAnchor = 'none'
  const block = document.createElement('div')
  block.style.height = '300px'
  document.querySelector('[data-stock-ticker-layout] [data-arrival-part="content"]')!.prepend(block)
})

test('a block that comes in above moves the page with the chapter, until the reader scrolls or presses Esc', async ({ page }) => {
  // Without the smooth scroll, which would hold the page where the wheel left it.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const reader of ['waits', 'scrolls', 'presses Esc']) {
    await page.goto('/stocks/QAS')
    await expect(page.locator(HEADER)).toBeVisible()
    await openInApp(page, '/stocks/QAS/ownership#price-pays-for')
    await expectAt(page, 'price-pays-for')
    if (reader === 'presses Esc') await page.keyboard.press('Escape')
    if (reader === 'scrolls') {
      await page.mouse.move(700, 500)
      await page.mouse.wheel(0, -4)
    }
    await addBlockAbove(page)
    await page.waitForTimeout(1500)
    const top = await page.locator('#price-pays-for').evaluate((element) => element.getBoundingClientRect().top)
    if (reader === 'waits') expect(Math.abs(top - 88)).toBeLessThanOrEqual(2)
    else expect(top, reader).toBeGreaterThan(350)
  }
})

test('a paused listing has its price at the same address', async ({ page }) => {
  await page.setViewportSize(SIZES.phone.viewport)
  await page.goto('/stocks/QAPAUSE#price')
  await expect.poll(() => page.locator('#price').evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThanOrEqual(112)
})

test('every chapter of the page map is on its tab', async ({ page, request }) => {
  test.setTimeout(120_000)
  const { default: map } = await import('../lib/page-map.json', { with: { type: 'json' } })
  const tabs = new Map<string, string[]>()
  for (const { tab, chapter, kinds, id } of map.destinations) {
    for (const kind of kinds) {
      if (id === 'events.documents' && kind === 'fund') continue // Only a listing with filings has it, and QAFUND has none.
      const path = `/stocks/${kind === 'fund' ? 'QAFUND' : 'QAS'}${tab === 'overview' ? '' : `/${tab}`}`
      tabs.set(path, [...(tabs.get(path) ?? []), chapter])
    }
  }
  for (const [path, chapters] of tabs) {
    await page.setContent(await (await request.get(path)).text(), { waitUntil: 'commit' })
    for (const chapter of chapters) await expect.soft(page.locator(`[id="${chapter}"]`), `${path}#${chapter}`).toBeAttached()
  }
})
