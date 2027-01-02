import { expect, test, type Page } from './fixtures/test'
import { streamed } from './fixtures/streaming'

/**
 * PRD-84 (founder decision 2026-11-23): on a phone the ticker page has one band
 * at the top instead of the site header plus the ticker header. The band holds
 * the brand mark, the identity with the watchlist star, search and the menu,
 * with the tabs beneath; it stays at the top while the page scrolls and the
 * company name folds away. The ticker's other actions live in the menu.
 */

const band = '[data-ticker-chrome="ready"]'

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('one band replaces the site header and stays at the top', async ({ page }) => {
    await page.goto('/stocks/QAS')
    await expect(page.locator(`${band} [data-ticker-price]`)).toBeVisible()

    await expect(page.locator('.site-header')).toBeHidden()
    const chrome = page.locator(band)
    await expect(chrome.locator('[data-ticker-brand]')).toBeVisible()
    await expect(chrome.getByRole('button', { name: 'Add to watchlist' })).toBeVisible()
    await expect(chrome.getByRole('button', { name: 'Search by name or code' })).toBeVisible()
    await expect(chrome.getByRole('button', { name: 'Menu' })).toBeVisible()
    // Currency and export are not in the band on a phone.
    await expect(chrome.getByRole('button', { name: /^Listings and currency/ })).toBeHidden()
    await expect(chrome.getByRole('button', { name: 'Export QAS data as CSV' })).toBeHidden()

    const atRest = await chrome.boundingBox()
    expect(atRest?.y ?? -1).toBeLessThanOrEqual(1)
    await expect(chrome.locator('[data-ticker-name]')).toBeVisible()

    await page.mouse.wheel(0, 900)
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('chrome-scrolled'))).toBe(true)
    await expect.poll(async () => (await chrome.boundingBox())?.y ?? -1).toBeLessThanOrEqual(1)
    await expect(chrome.locator('[data-ticker-navigation]')).toBeInViewport()
    // The name folds away; the ticker and price stay.
    await expect.poll(async () => (await chrome.locator('[data-ticker-name]').boundingBox())?.height ?? 0).toBeLessThan(2)
    await expect(chrome.locator('[data-ticker-price]')).toBeInViewport()

    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })

  for (const [path, section] of [['/stocks/QAS', '[data-research-chapter]'], ['/countries/qa-north/companies', '[data-research-chapter="earned"]']] as const) {
    test(`the page stays where it is as the band folds and opens, ${path}`, async ({ page }) => {
      await page.goto(path)
      await streamed(page)
      // A company without figures gives back the room they had, once the browser has asked for them: not what is looked at here.
      await expect(page.locator('[data-company-figures="loading"]')).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      const html = page.locator('html'), nav = page.locator('[data-ticker-navigation]').filter({ visible: true })
      // Not every browser holds the page still, so none does it here. Every frame is looked at.
      const watch = (to: number) => page.evaluate(async ([selector, y]) => {
        document.documentElement.style.overflowAnchor = document.body.style.overflowAnchor = 'none'
        const node = [...document.querySelectorAll(selector as string)].find((one) => one.getClientRects().length)!
        const at = () => Math.round(node.getBoundingClientRect().top + window.scrollY), seen = new Set([at()])
        window.scrollTo({ top: y as number, behavior: 'instant' })
        const until = performance.now() + 900
        while (performance.now() < until) { await new Promise((next) => requestAnimationFrame(next)); seen.add(at()) }
        return Math.max(...seen) - Math.min(...seen)
      }, [section, to] as const)
      const open = await nav.evaluate((node) => node.getBoundingClientRect().bottom)
      expect(await watch(200), 'folding').toBeLessThanOrEqual(1)
      await expect(html).toHaveClass(/chrome-scrolled/)
      const folded = await nav.evaluate((node) => node.getBoundingClientRect().bottom)
      expect(folded).toBeLessThan(open - 10)
      // What the band no longer covers belongs to the page.
      expect(await page.evaluate((y) => Boolean(document.elementFromPoint(100, y)?.closest('[data-ticker-hero]')), folded + 6)).toBe(false)
      expect(await page.evaluate((y) => Boolean(document.elementFromPoint(100, y)?.closest('[data-ticker-hero]')), folded - 6)).toBe(true)
      expect(await watch(0), 'opening').toBeLessThanOrEqual(1)
      await expect(html).not.toHaveClass(/chrome-scrolled/)
      expect(await nav.evaluate((node) => node.getBoundingClientRect().bottom)).toBeCloseTo(open, 0)
    })
  }

  /** The first line of the tab, from the top of the page, and what the page keeps for the band. */
  const placesOf = (page: Page) => page.evaluate(() => {
    const drawn = (selector: string) => [...document.querySelectorAll(selector)].find((one) => one.getClientRects().length)!.getBoundingClientRect()
    return { first: Math.round(drawn('[data-research-chapter]').top + window.scrollY), band: Math.round(drawn('[data-ticker-hero]').height) }
  })
  /** Nothing in the band moves any more. */
  const still = (page: Page) => expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-ticker-hero]')].flatMap((one) => one.getAnimations({ subtree: true })).filter(({ playState }) => playState === 'running').length)).toBe(0)
  const folded = async (page: Page) => {
    await expect(page.locator('html')).toHaveClass(/chrome-scrolled/)
    await still(page)
  }
  const scrollTo = (page: Page, y: number) => page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)

  for (const [path, tab, there] of [['/commodities/qa-oil', 'Economy', /\/economy$/], ['/countries/qa-north', 'Companies', /\/companies$/]] as const) {
    test(`Back finds the page where it was left, ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 844 })
      await page.goto(path)
      await streamed(page)
      await page.evaluate(() => { document.documentElement.style.overflowAnchor = document.body.style.overflowAnchor = 'none' })
      const open = await placesOf(page)
      await scrollTo(page, 400)
      await folded(page)
      expect(await placesOf(page)).toEqual(open)
      await page.locator('[data-ticker-navigation]').getByRole('link', { name: tab }).filter({ visible: true }).click()
      await expect(page).toHaveURL(there)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
      await streamed(page)
      await still(page)
      // The band of this tab is lower, and it is the one the page before must not get.
      const other = await placesOf(page)
      expect(other.band).toBeLessThan(open.band)
      await scrollTo(page, 700)
      await folded(page)
      expect(await placesOf(page)).toEqual(other)
      await page.goBack()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(400)
      await expect.poll(() => placesOf(page)).toEqual(open)
      await scrollTo(page, 0)
      await expect(page.locator('html')).not.toHaveClass(/chrome-scrolled/)
      await expect.poll(() => placesOf(page)).toEqual(open)
    })
  }

  test('every way back to a tab has the band of that tab: Forward, a second press, two tabs at once, a reload, another page', async ({ page }) => {
    const path = '/commodities/qa-oil', overview = new RegExp(`${path}$`), economy = new RegExp(`${path}/economy$`)
    const press = (name: string) => page.locator('[data-ticker-navigation]').getByRole('link', { name, exact: true }).filter({ visible: true }).click()
    const scrolled = (y: number) => expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(y)
    /** Once the tab's first block is there. */
    const stands = (what: string, places: Awaited<ReturnType<typeof placesOf>>) => expect(async () => { expect(await placesOf(page), what).toEqual(places) }).toPass({ timeout: 5_000 })
    await page.setViewportSize({ width: 360, height: 844 })
    await page.goto(path)
    await page.evaluate(() => { document.documentElement.style.overflowAnchor = document.body.style.overflowAnchor = 'none' })
    const open = await placesOf(page)
    await press('Economy')
    await expect(page).toHaveURL(economy)
    await scrolled(0)
    await expect(page.locator('[data-research-chapter]').filter({ visible: true }).first()).toBeVisible()
    await streamed(page)
    await still(page)
    const other = await placesOf(page)
    expect(other.band).toBeLessThan(open.band)
    await scrollTo(page, 400)
    await folded(page)
    await page.goBack()
    await expect(page).toHaveURL(overview)
    await stands('Back', open)
    await page.goForward()
    await expect(page).toHaveURL(economy)
    await scrolled(400)
    await stands('Forward, down the page', other)
    await press('Overview')
    await expect(page).toHaveURL(overview)
    await stands('a tab that was open before', open)
    await press('Economy')
    await press('Overview')
    await press('Economy')
    await expect(page).toHaveURL(economy)
    await stands('the last of three', other)
    await press('Overview')
    await expect(page).toHaveURL(overview)
    await stands('the other again', open)
    await scrollTo(page, 400)
    await folded(page)
    await stands('down the page', open)
    await page.reload()
    await stands('a reload', open)
    await page.goto('/faq')
    await page.goBack()
    await stands('from another page', open)
  })

  test('a phone that is turned keeps the room of the band it then has', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/commodities/qa-oil')
    await streamed(page)
    const upright = await placesOf(page)
    await page.setViewportSize({ width: 740, height: 360 })
    const wide = await placesOf(page)
    expect(wide.band).toBeLessThan(upright.band)
    await scrollTo(page, 400)
    await folded(page)
    await page.setViewportSize({ width: 360, height: 740 })
    await expect.poll(() => placesOf(page)).toEqual(upright)
    await scrollTo(page, 0)
    await expect(page.locator('html')).not.toHaveClass(/chrome-scrolled/)
    await expect.poll(() => placesOf(page)).toEqual(upright)
  })

  for (const path of ['/countries/qa-north', '/commodities/qa-oil']) {
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      test(`a phone that is turned and turned back is where it was, ${path}, motion ${reducedMotion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion })
        await page.setViewportSize({ width: 360, height: 740 })
        await page.goto(path)
        await streamed(page)
        const upright = await placesOf(page)
        await scrollTo(page, 400)
        await folded(page)
        /** Where the page is, once two frames have passed: the browser corrects its place as it draws. */
        const place = () => page.evaluate(async () => { for (let frame = 0; frame < 2; frame++) await new Promise((next) => requestAnimationFrame(next)); return Math.round(window.scrollY) })
        for (let turn = 0; turn < 2; turn++) {
          await page.setViewportSize({ width: 740, height: 360 })
          await folded(page)
          await expect.poll(async () => (await placesOf(page)).band).toBeLessThan(upright.band)
          await place()
          await page.setViewportSize({ width: 360, height: 740 })
          await folded(page)
          await expect.poll(() => placesOf(page)).toEqual(upright)
          expect(await place()).toBe(400)
        }
      })
    }
  }

  for (const [path, tab, there] of [['/commodities/qa-oil', 'Economy', /\/economy$/], ['/stocks/QAQ', 'Fundamentals', /\/fundamentals$/]] as const) {
    test(`a folded band stays folded in every frame, on Back and as the phone turns, ${path}`, async ({ page }) => {
      /** Where the tabs end, in every frame from here on. */
      const watch = () => page.evaluate(() => {
        const seen: number[] = []
        Object.assign(window, { seen })
        const frame = () => {
          if (Reflect.get(window, 'seen') !== seen) return
          const tabs = [...document.querySelectorAll('[data-ticker-navigation]')].find((one) => one.getClientRects().length)
          if (tabs) seen.push(Math.round(tabs.getBoundingClientRect().bottom))
          requestAnimationFrame(frame)
        }
        frame()
      })
      const seen = async () => {
        // Longer than the fold lasts.
        await page.waitForTimeout(500)
        return page.evaluate(() => [...new Set(Reflect.get(window, 'seen') as number[])])
      }
      const edge = () => page.evaluate(() => Math.round([...document.querySelectorAll('[data-ticker-navigation]')].find((one) => one.getClientRects().length)!.getBoundingClientRect().bottom))
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(path)
      await streamed(page)
      await scrollTo(page, 400)
      await folded(page)
      const place = await edge()

      await page.locator('[data-ticker-navigation]').getByRole('link', { name: tab }).filter({ visible: true }).click()
      await expect(page).toHaveURL(there)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
      await streamed(page)
      await still(page)
      await scrollTo(page, 700)
      await folded(page)
      await watch()
      await page.goBack()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(400)
      expect(await seen()).toEqual([place])

      await page.setViewportSize({ width: 740, height: 360 })
      await folded(page)
      const wide = await edge()
      await page.setViewportSize({ width: 360, height: 740 })
      await folded(page)
      await watch()
      await page.setViewportSize({ width: 740, height: 360 })
      await seen()
      await page.setViewportSize({ width: 360, height: 740 })
      expect((await seen()).filter((bottom) => bottom !== place && bottom !== wide)).toEqual([])
    })
  }

  for (const path of ['/stocks/QAQ', '/countries/qa-north']) {
    test(`a band opens at its own height after a page without one, ${path}`, async ({ page }) => {
      const go = (to: string) => page.evaluate((href) => { Reflect.get(window, 'next').router.push(href) }, to)
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(path)
      await streamed(page)
      const own = (await placesOf(page)).band
      await page.goto('/commodities/qa-oil')
      await streamed(page)
      expect((await placesOf(page)).band).toBeGreaterThan(own)
      await scrollTo(page, 400)
      await folded(page)
      await go('/pricing')
      await expect(page).toHaveURL(/\/pricing$/)
      await expect(page.locator('[data-ticker-hero]')).toHaveCount(0)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
      await scrollTo(page, 400)
      await expect(page.locator('html')).toHaveClass(/chrome-scrolled/)
      await page.evaluate(() => {
        const seen: number[] = []
        Object.assign(window, { seen })
        const frame = () => {
          const band = [...document.querySelectorAll('[data-ticker-hero]')].find((one) => one.getClientRects().length)
          if (band) seen.push(Math.round(band.getBoundingClientRect().height))
          requestAnimationFrame(frame)
        }
        frame()
      })
      await go(path)
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await expect(page.locator('[data-research-chapter]').filter({ visible: true }).first()).toBeVisible()
      await streamed(page)
      await still(page)
      expect((await placesOf(page)).band).toBe(own)
      // What stands in for the band while it loads may be lower, never higher.
      expect(await page.evaluate(() => Math.max(...Reflect.get(window, 'seen') as number[]))).toBe(own)
    })
  }

  test('the band keeps its margins and one centre line at every phone width', async ({ page }) => {
    await page.goto('/stocks/QAS')
    await expect(page.locator(`${band} [data-ticker-price]`)).toBeVisible()
    const measure = () => page.evaluate((root) => {
      const box = (selector: string) => {
        const rect = document.querySelector(`${root} ${selector}`)!.getBoundingClientRect()
        return { left: rect.left, right: rect.right, top: rect.top, centre: rect.top + rect.height / 2, width: rect.width }
      }
      const star = box('[data-ticker-actions] > div > button')
      const search = box('[data-ticker-search-opener]')
      const menu = box('[data-ticker-mobile-menu-trigger]')
      const symbol = box('[data-selected-ticker-anchor]')
      return {
        centres: [symbol, star, search, menu].map((item) => item.centre),
        widths: [star, search, menu].map((item) => item.width),
        quote: box('[data-ticker-quote]').centre,
        top: box('[data-ticker-name]').top,
        left: symbol.left,
        right: innerWidth - box('[data-ticker-mobile-menu-trigger] svg').right,
        tabs: box('[data-ticker-navigation]').left,
      }
    }, band)
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values)

    for (const width of [320, 360, 390, 430, 560, 767]) {
      await page.setViewportSize({ width, height: 844 })
      const at = await measure()
      const margin = width < 340 ? 14 : 20
      expect(spread(at.centres), `${width}px centre line`).toBeLessThanOrEqual(1)
      expect(spread(at.widths), `${width}px control widths`).toBeLessThanOrEqual(0.5)
      expect(at.top, `${width}px top`).toBeGreaterThanOrEqual(12)
      for (const edge of [at.left, at.right, at.tabs]) expect(Math.abs(edge - margin), `${width}px margin`).toBeLessThanOrEqual(1)
    }

    // Scrolled, with the name folded away, the line still holds.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.mouse.wheel(0, 900)
    await expect(page.locator('html')).toHaveClass(/chrome-scrolled/)
    await expect.poll(async () => {
      const at = await measure()
      return spread([...at.centres, at.quote])
    }).toBeLessThanOrEqual(1.5)
  })

  test('the menu opens with the ticker actions, then the site and joining', async ({ page }) => {
    await page.goto('/stocks/QAS')
    const trigger = page.locator(band).getByRole('button', { name: 'Menu' })
    await trigger.click()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await expect(menu).toBeVisible()

    const actions = menu.locator('[data-ticker-mobile-menu-actions]')
    await expect(actions).toContainText('QAS')
    await expect(actions.getByRole('button', { name: /^Listings and currency/ })).toBeVisible()
    await expect(actions.getByRole('button', { name: 'Export QAS data as CSV' })).toBeVisible()
    for (const row of await actions.locator('button[data-appearance="row"]').all()) {
      expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
    }

    const site = menu.getByRole('navigation', { name: 'Site' })
    await expect(site.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('href', '/picks/weekly')
    await expect(site.getByRole('link', { name: 'Correlation', exact: true })).toHaveAttribute('href', '/markets/network')
    await expect(menu.getByRole('link', { name: 'Join' })).toHaveAttribute('href', '/sign-up')

    const box = await menu.boundingBox()
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0)
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390)

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('search opens over the page with the field ready', async ({ page }) => {
    await page.goto('/stocks/QAS')
    await page.locator(band).getByRole('button', { name: 'Search by name or code' }).click()
    const search = page.getByRole('dialog', { name: 'Search' })
    await expect(search).toBeVisible()
    await expect(search.locator('input')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(search).toBeHidden()
  })
})

test('from tablet width up the site header stays and the band has no phone controls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/stocks/QAS')
  await expect(page.locator(`${band} [data-ticker-price]`)).toBeVisible()
  await expect(page.locator('.site-header')).toBeVisible()
  await expect(page.locator(`${band} [data-ticker-brand]`)).toBeHidden()
  await expect(page.locator(`${band} [data-ticker-mobile-controls]`)).toBeHidden()
  await expect(page.locator(band).getByRole('button', { name: /^Listings and currency/ })).toBeVisible()
  await expect(page.locator(band).getByRole('button', { name: 'Export QAS data as CSV' })).toBeVisible()
})
