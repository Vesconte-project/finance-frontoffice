import { expect, test, type Page } from '@playwright/test'

/** The funds that hold a coin, the first block of its tab "Funds and companies" (e2e/fixtures/instrument-coin-funds.mjs). */

const at = (coin: string, asked = '') => `/crypto/${coin}/funds-companies${asked}`
const HELD = at('qa-funds'), WIDTHS = [1440, 1024, 768, 480, 360, 320]
/** The panel of the funds, where it is seen: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const block = (page: Page, name = 'Qa Funds') => page.getByRole('region', { name: `${name} funds`, exact: true }).filter({ visible: true })
const rows = (page: Page, name?: string) => block(page, name).getByRole('listitem')
const waits = (page: Page, title: string) => page.locator('[data-being-built]').filter({ visible: true, has: page.getByRole('heading', { name: title, exact: true }) })
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})

for (const width of WIDTHS) for (const colorScheme of ['light', 'dark'] as const) {
  test(`the funds of a coin fit the screen, and no figure leaves its place, ${width} wide, ${colorScheme}`, async ({ page }) => {
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await wider(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const [path, name, count] of [[HELD, 'Qa Funds', 7], [at('qa-funds', '?currency=KRW'), 'Qa Funds', 7], [at('qa-funds-one', '?currency=EUR'), 'Qa Funds One', 1]] as const) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(rows(page, name), path).toHaveCount(count)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      const out = await block(page, name).locator('li > div > div').evaluateAll((all) => all.filter((cell) => !cell.querySelector('[data-missing-value]') && cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent))
      expect(out, path).toEqual([])
    }
    expect(seen).toEqual([])
  })
}

for (const width of WIDTHS) {
  test(`funds that come late move nothing under them, whatever is said, ${width} wide`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height: 900 })
    await wider(page)
    // The top of every chapter each time it changes, once the fonts are here.
    await page.addInitScript(() => {
      const kept = window as unknown as { tops: Record<string, number[]> }
      kept.tops = {}
      const look = () => {
        if (document.fonts.status === 'loaded') for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter]')) {
          if (!node.offsetParent) continue
          const top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[node.dataset.researchChapter!] ??= [])
          if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
        }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    for (const [coin, said] of [['qa-funds-late', 'Qa Bit Trust'], ['qa-funds-late-none', 'Being built'], ['qa-funds-late-down', 'didn’t load']]) {
      await page.goto(at(coin), { waitUntil: 'commit' })
      // The name and the band are there before the tab is.
      await expect(page.getByRole('heading', { level: 1 }), coin).toBeVisible()
      await expect(page.locator('[data-research-chapter]').filter({ visible: true }), coin).toHaveCount(0)
      await expect(page.getByRole('main').getByText(said).filter({ visible: true }).first(), coin).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(300)
      const tops = await page.evaluate(() => (window as unknown as { tops: Record<string, number[]> }).tops)
      expect(Object.keys(tops), coin).toContain('paid')
      expect(Object.entries(tops).filter(([, seen]) => seen.length > 1), coin).toEqual([])
    }
  })
}

test('each bar is as long as its size beside the largest, and the smallest still has one', async ({ page }) => {
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(HELD)
    // The whole width of the page, and not the column of a chapter that has another beside it.
    const [panel, main] = [await block(page).boundingBox(), await page.getByRole('main').boundingBox()]
    expect(panel!.width / main!.width).toBeGreaterThan(0.85)
    const wide = async (name: string) => (await rows(page).filter({ hasText: name }).locator('[data-size-bar]').boundingBox())!.width
    const largest = await wide('Qa Bit Genuine')
    expect(Math.abs(await wide('Qa Bit Trust') / largest - 12.64 / 33.8)).toBeLessThan(0.01)
    expect(await wide('Qa Small Bit ETF')).toBeGreaterThanOrEqual(3)
    await expect(rows(page).filter({ hasText: 'Without a Size' }).locator('[data-size-bar]')).toHaveCount(0)
  }
})

test('each figure is read out with its name, one with a page is a link, and a missing one says why', async ({ page }) => {
  await page.goto(HELD)
  await expect(rows(page).filter({ hasText: 'Qa Bit Trust' })).toMatchAriaSnapshot(`
    - listitem:
      - link "Qa Bit Trust":
        - /url: /stocks/QCWAI
      - text: /Size \\$12\\.64B Yahoo, Dec 22, 2026 Yearly cost 0\\.25% after waiver 1 year, with payouts/
      - strong: −12.1%
  `)
  await expect(block(page).getByRole('link')).toHaveCount(4)
  await block(page).getByRole('button', { name: /^1 year of Qa New Bit ETF: Not known/ }).click()
  await expect(page.getByRole('tooltip')).toContainText('Its prices do not cover the whole year.')
})

test('sizes that could not be read are not available now, and those of filings stay', async ({ page }) => {
  await page.goto(at('qa-funds-unread'))
  await expect(rows(page, 'Qa Funds Unread')).toHaveCount(7, { timeout: 20_000 })
  await expect(rows(page, 'Qa Funds Unread').filter({ hasText: 'Qa Bit Trust' }).getByRole('button', { name: 'Size of Qa Bit Trust: Not available now' })).toBeVisible()
  await expect(rows(page, 'Qa Funds Unread').filter({ hasText: 'Qa First Bit Trust ETF' })).toContainText('$11.02B')
  await expect(block(page, 'Qa Funds Unread').getByRole('button', { name: /^Size of .*Not known/ })).toHaveCount(0)
})

test('the funds are counted in the reader’s money, which the tab keeps', async ({ page }) => {
  await page.goto(at('qa-funds', '?currency=EUR'))
  await expect(block(page)).toContainText('In euros')
  await expect(rows(page).first()).toContainText('€')
  await page.goto(at('qa-funds', '?currency=KRW'))
  await expect(block(page).getByRole('button', { name: 'Size of Qa Bit Trust: Not known. There is no exchange rate for it.' })).toBeVisible()
  await expect(block(page).locator('[data-size-bar]')).toHaveCount(0)
})

test('without funds the two places wait side by side, and a limit or a failure is said in the place of the block', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [coin, name] of [['qa-bit', 'Qa Bit'], ['qa-ether', 'Qa Ether']]) {
    await page.goto(at(coin))
    const funds = (await waits(page, `${name} funds`).boundingBox())!, companies = (await waits(page, `${name} companies`).boundingBox())!
    expect([Math.round(companies.y), companies.x > funds.x + funds.width], coin).toEqual([Math.round(funds.y), true])
  }
  // The companies come in the same answer: where it fails whole they say so too, in a place as tall as the one that waits.
  const { height } = (await waits(page, 'Qa Ether companies').boundingBox())!
  for (const [coin, said] of [['qa-funds-down', ['Qa Funds Down funds didn’t load', 'Qa Funds Down companies didn’t load']], ['qa-funds-limit', ['in about 4 minutes']]] as const) {
    await page.goto(at(coin))
    const notices = page.locator('[data-instrument-panel="notice"]').filter({ visible: true })
    await expect(notices, coin).toHaveCount(2)
    for (const words of said) await expect(notices.filter({ hasText: words }).first(), coin).toBeVisible()
    const [one, other] = [(await notices.nth(0).boundingBox())!, (await notices.nth(1).boundingBox())!]
    expect([Math.round(other.y), Math.abs(other.height - height) <= 1], coin).toEqual([Math.round(one.y), true])
  }
  await page.goto(at('qa-funds-broken'))
  await expect(page.getByRole('main').getByText('Qa Funds Broken funds didn’t load').filter({ visible: true }).first()).toBeVisible()
  expect(Math.abs((await waits(page, 'Qa Funds Broken companies').boundingBox())!.height - height)).toBeLessThanOrEqual(1)
})
