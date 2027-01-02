import { expect, test, type BrowserContext, type Page } from './fixtures/test'

/** What the world makes, uses, stores and trades of a commodity (e2e/fixtures/instrument-commodity-supply.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const stocks = (page: Page) => page.getByRole('region', { name: 'Stocks at year end' })
const supplyTab = (slug: string) => `/commodities/${slug}/supply-demand`, economyTab = (slug: string) => `/commodities/${slug}/economy`
const CROPS = ['qa-maize', 'qa-berries', 'qa-fibre', 'qa-tubers', 'qa-husks', 'qa-chaff', 'qa-canes'], METALS = ['qa-nuggets', 'qa-flakes', 'qa-ingots'], ENERGY = ['qa-crude', 'qa-methane'], WITHOUT = ['qa-weeds', 'qa-seeds', 'qa-roots', 'qa-stalks', 'qa-stems']
const WIDTHS = [1440, 1024, 768, 390, 320]
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (context: BrowserContext) => context.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})
type Watch = { tops: Record<string, number[]>; waited: boolean }
/** The top of every chapter each time it changes, once the fonts are here, and whether the net exports were still on their way by then. */
const watched = (context: BrowserContext) => context.addInitScript(() => {
  const kept = window as unknown as Watch
  kept.tops = {}
  kept.waited = false
  let currencies = false
  const look = () => {
    const before = currencies
    currencies = Boolean(document.querySelector('[data-research-chapter="currencies"] [aria-busy="true"]'))
    if (document.fonts.status === 'loaded') for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter]')) {
      if (!node.offsetParent) continue
      const id = node.dataset.researchChapter!, top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[id] ??= [])
      // In the one frame where the currencies stop waiting, what stands under them takes the place that their own room gives it (commodity-page.spec.ts). A move before that one stays seen.
      if (before && !currencies && ['inflation', 'rules'].includes(id) && tops.length === 1) tops.pop()
      if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
      if (id === 'net-exports' && node.querySelector('[aria-busy="true"]')) kept.waited = true
    }
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})

for (const [tab, addressOf] of [['supply', supplyTab], ['economy', economyTab]] as const) {
  test(`the tab of the ${tab} is at no width wider than the screen, and no word leaves its row`, async ({ page, context }) => {
    test.setTimeout(120_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await wider(context)
    for (const path of [...CROPS, ...METALS, ...ENERGY].map(addressOf)) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      // The longer names and amounts are those of the reserves.
      const reserves = page.getByRole('radio', { name: /reserves$/i })
      if (await reserves.count()) await reserves.click()
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        // The charts are drawn again for the width they are given.
        await page.waitForTimeout(120)
        for (const colorScheme of ['light', 'dark'] as const) {
          const at = `${path}, ${width} wide, ${colorScheme}`
          await page.emulateMedia({ colorScheme })
          const { over, out } = await page.evaluate(() => ({
            over: document.documentElement.scrollWidth - window.innerWidth,
            out: [...document.querySelectorAll('[data-ranked-bars] li > * > span, dl dd, dl dt')].filter((cell) => cell.getClientRects().length && !cell.querySelector('[data-missing-value]') && cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent),
          }))
          expect(over, at).toBeLessThanOrEqual(0)
          expect(out, at).toEqual([])
        }
      }
    }
    expect(seen).toEqual([])
  })
}

const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`

test.describe('late answers', () => {
// One width after the other: they ask for the same answers, and letting one go lets it go for all.
test.describe.configure({ mode: 'default' })
for (const width of [1440, 768, 390, 320]) {
  test(`an answer that comes late moves no chapter, whatever it says, ${width} wide`, async ({ context, request }) => {
    test.setTimeout(120_000)
    await wider(context)
    await watched(context)
    const moved: Record<string, unknown> = {}
    const watch = (page: Page) => page.evaluate(() => { const { tops, waited } = window as unknown as Watch; return { tops, waited } })
    // Its supply late, and its currencies later still: with figures, without, and failing.
    const economy = async (page: Page, slug: string) => {
      const path = economyTab(slug)
      // The answer is held back until its place has been seen. A machine slower than the site waits for an answer opens the page again.
      for (let load = 1; ; load++) {
        await page.goto(path, { waitUntil: 'commit' })
        await expect(chapter(page, 'net-exports'), path).toBeVisible({ timeout: 20_000 })
        await page.waitForFunction(() => (window as unknown as Watch).waited || !document.querySelector('[aria-busy="true"]'), null, { timeout: 20_000 })
        await request.post(`${stub}/__qa/held?instrument=commodity:${slug}`)
        await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
        await page.waitForTimeout(300)
        const { tops, waited } = await watch(page)
        if (!waited && load < 4) continue
        expect(waited, `${path} was never on the screen before its answer`).toBe(true)
        expect(Object.keys(tops), path).toEqual(expect.arrayContaining(['net-exports', 'currencies', 'inflation', 'rules']))
        const away = Object.entries(tops).filter(([, seen]) => seen.length > 1)
        if (away.length) moved[path] = away
        return
      }
    }
    // The tab that one answer decides comes whole.
    const supply = async (page: Page, slug: string) => {
      const path = supplyTab(slug)
      await page.goto(path, { waitUntil: 'commit' })
      await expect(chapter(page, 'balance'), path).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(300)
      const away = Object.entries((await watch(page)).tops).filter(([, seen]) => seen.length > 1)
      if (away.length) moved[path] = away
    }
    const waiting = [
      ...['qa-maize-later', 'qa-fibre-later', 'qa-weeds-later', 'qa-maize-late', 'qa-berries-late', 'qa-fibre-late', 'qa-husks-late', 'qa-weeds-late', 'qa-stalks-late', 'qa-nuggets-late'].map((slug) => (page: Page) => economy(page, slug)),
      ...['qa-husks-later', 'qa-seeds-late', 'qa-flakes-late'].map((slug) => (page: Page) => supply(page, slug)),
    ]
    // A few at once: the more there are, the longer each takes to show its place.
    await Promise.all(Array.from({ length: 4 }, async () => {
      const page = await context.newPage()
      await page.setViewportSize({ width, height: 900 })
      for (let one = waiting.shift(); one; one = waiting.shift()) await one(page)
      await page.close()
    }))
    expect(moved).toEqual({})
  })
}
})

test('the four blocks have the figures of one crop year, and the rest of both tabs waits', async ({ page }) => {
  await page.goto(supplyTab('qa-maize'))
  await expect(stocks(page)).toContainText('World20.3%usual 24.1%')
  await expect(stocks(page)).toContainText('World without China10.9%')
  await expect(page.locator('[data-being-built]')).toHaveCount(1)
  for (const block of [stocks(page), chapter(page, 'producers'), chapter(page, 'balance')]) await expect(block).toContainText('rop year 2026/27, projection')
  const list = chapter(page, 'producers').getByRole('list', { name: 'Countries that produce the most Qa maize' })
  await expect(list.getByRole('listitem')).toHaveCount(8)
  await expect(list.getByRole('listitem').last()).toContainText('Rest of the world')
  await expect(list.getByRole('link', { name: /China/ })).toHaveAttribute('href', '/countries/china')
  await expect(list.getByRole('link', { name: /US/ })).toHaveCount(0)
  await expect(page.getByText('Source: Qa Farm Office')).toHaveCount(1)
  await page.goto(economyTab('qa-maize'))
  const trade = chapter(page, 'net-exports')
  await expect(trade).toContainText('Million tonnes, crop year 2026/27, projection')
  await expect(trade.getByRole('listitem')).toHaveCount(9)
  await expect(trade.getByRole('listitem').first()).toContainText('US39.3% of world trade+81.0')
  await expect(page.getByText('Source: Qa Farm Office')).toHaveCount(1)
})

test('the weeks of the US are read by keyboard beside their usual range, and a week without a figure says so', async ({ page }) => {
  await page.goto(supplyTab('qa-crude'))
  const storage = page.getByRole('region', { name: 'Qa crude in storage' }), line = storage.getByRole('slider', { name: 'Qa crude in storage, US', exact: true }), weeks = storage.getByRole('slider', { name: /change by week/ })
  await expect(storage).toContainText('US, million barrels, end of each week')
  await expect(page.locator('[data-being-built]')).toHaveCount(2)
  await line.focus()
  await page.keyboard.press('End')
  await expect(line).toHaveAttribute('aria-valuetext', /^Dec 25, 2026: .*Usual range \d+\.\d to \d+\.\d/)
  await weeks.focus()
  await page.keyboard.press('End')
  await expect(weeks).toHaveAttribute('aria-valuetext', /^Week to Dec 25, 2026: /)
  // Each press is read before the next one.
  for (const day of ['Dec 18', 'Dec 11', 'Dec 4', 'Nov 27', 'Nov 20', 'Nov 13']) {
    await page.keyboard.press('ArrowLeft')
    await expect(weeks).toHaveAttribute('aria-valuetext', new RegExp(`^Week to ${day}, 2026: `))
  }
  await expect(weeks).toHaveAttribute('aria-valuetext', /^Week to Nov 13, 2026: .*Not known/)
  await storage.getByRole('radio', { name: 'Strategic reserve' }).first().click()
  await expect(storage).toContainText('Qa crude in the strategic reserve of the United States, end of the week.')
  await expect(chapter(page, 'balance')).toContainText('US, million barrels a day, average of each week')
})

for (const width of [1440, 390, 320]) test(`the long lines come after the page and move nothing, and one that fails is asked for again, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  let go = () => {}, turn = 0
  const held = new Promise<void>((done) => { go = done })
  await page.route('**/national?part=stocks', async (route) => { turn += 1; await held; if (turn === 1) await route.fulfill({ status: 502, json: { error: 'backend_unavailable' } }); else await route.continue() })
  await page.route('**/national?part=flows', async (route) => { await held; await route.continue() })
  await page.goto(supplyTab('qa-crude'))
  const storage = page.getByRole('region', { name: 'Qa crude in storage' }), heights = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-series-chart], [data-research-chapter]')].filter((one) => one.offsetParent).map((one) => Math.round(one.getBoundingClientRect().height)))
  await expect(storage.getByRole('status', { name: 'Loading the weeks and months' })).toBeVisible()
  await expect(storage).toContainText('410.2')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const before = await heights()
  go()
  await expect(storage.getByText('This chart didn’t load')).toBeVisible()
  await expect(chapter(page, 'balance').getByRole('slider')).toBeVisible()
  expect(await heights()).toEqual(before)
  await storage.getByRole('button', { name: 'Try again' }).click()
  await expect(storage.getByRole('slider', { name: 'Qa crude in storage, US', exact: true })).toBeVisible()
  await page.waitForTimeout(300)
  expect(await heights()).toEqual(before)
})

test('a phone shows every row of both lists without a press', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [path, id, rows] of [[supplyTab('qa-maize'), 'producers', 8], [economyTab('qa-maize'), 'net-exports', 9]] as const) {
    await page.goto(path)
    const items = chapter(page, id).getByRole('listitem')
    await expect(items).toHaveCount(rows)
    for (const item of await items.all()) await expect(item).toBeVisible()
  }
})

test('the charts are read by keyboard, and say which years are not over', async ({ page }) => {
  await page.goto(supplyTab('qa-maize'))
  const said = (name: string | RegExp) => page.getByRole('slider', { name })
  await expect(said('Qa maize, stocks as a part of a year’s use')).toHaveAttribute('aria-valuetext', '2026/27, projection: World 20.3%, World without China 10.9%')
  const lines = said('Qa maize produced and used by the world')
  await expect(lines).toHaveAttribute('aria-valuetext', '2026/27, projection: Produced, 1,270.0; Used, 1,308.0')
  await lines.focus()
  await page.keyboard.press('Home')
  await expect(lines).toHaveAttribute('aria-valuetext', /^2002\/03: Produced, /)
  await expect(said('Qa maize, change in stocks')).toHaveAttribute('aria-valuetext', /^2026\/27, projection: Change in stocks \u2212/)
  await expect(said('Qa maize output by country, on a map')).toHaveAttribute('aria-valuetext', 'US: Output 410.0 million tonnes')
  // The last two years are an estimate and a projection: each line comes to both dashed.
  await expect(chapter(page, 'balance').locator('path[data-dashed]')).toHaveCount(4)
  await expect(stocks(page).locator('path[data-dashed]')).toHaveCount(2)
  await expect(chapter(page, 'balance')).toContainText('Change in stocksIn 2026/27\u221265.8million tonnes')
})

test('the usual level stands at its own height, and the end of the line is seen on the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(supplyTab('qa-maize'))
  const chart = stocks(page).getByRole('slider'), top = (text: string) => chart.locator('svg text', { hasText: new RegExp(`^${text}$`) }).evaluate((node) => Number(node.getAttribute('y')) - 4)
  const line = Number(await chart.locator('line[class*="reference"]').getAttribute('y1')), none = await top('0%'), twenty = await top('20%')
  expect(Math.abs(none + ((twenty - none) * 24.1) / 20 - line)).toBeLessThan(0.5)
  // A ring on each year that is not over.
  await expect(chart.locator('circle[data-open]')).toHaveCount(2)
  await expect(stocks(page).getByRole('listitem').filter({ hasText: /^World$/ })).toHaveCount(1)
})

for (const [size, viewport] of [['wide', { width: 1440, height: 900 }], ['a phone', { width: 390, height: 844 }]] as const) {
  test(`a metal shows who mines it and who has reserves, one at a time and by keyboard, ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto(supplyTab('qa-nuggets'))
    const block = chapter(page, 'producers'), production = block.getByRole('radio', { name: 'Production' }), reserves = block.getByRole('radio', { name: 'Reserves' })
    await expect(block).toContainText('Share of world mine production, 2025, estimate')
    await expect(block).toContainText('World total: 4,200 tonnes, rounded by the source.')
    const made = block.getByRole('list', { name: 'Countries that produce the most Qa nuggets' }).getByRole('listitem')
    // A phone opens on five rows and the rest, as every long list does.
    if (viewport.width < 768) await block.getByRole('button', { name: 'Show all 8' }).click()
    await expect(made).toHaveCount(9)
    for (const row of await made.all()) await expect(row).toBeVisible()
    await expect(made.nth(7)).toContainText('USWithheld')
    await expect(made.last()).toContainText('Rest of the worldabout 1,010 tonnesabout 24%')
    await expect(block.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Australia: Mine production 900 tonnes')
    // The choice stays under the finger that made it.
    await production.focus()
    const top = (await production.boundingBox())!.y
    await page.keyboard.press('ArrowRight')
    await expect(reserves).toBeFocused()
    await expect(reserves).toBeChecked()
    await expect(block).toContainText('Share of world reserves, latest')
    await expect(block.getByRole('list', { name: 'Countries with the largest Qa nuggets reserves' }).getByRole('listitem').first()).toContainText('Australia21,000 tonnes29.6%')
    await expect(block.getByRole('slider', { name: 'Qa nuggets reserves by country, on a map' })).toHaveAttribute('aria-valuetext', 'Australia: Reserves 21,000 tonnes')
    expect(Math.abs((await reserves.boundingBox())!.y - top)).toBeLessThanOrEqual(1)
    // What the source does not have waits as before.
    await expect(page.locator('[data-being-built]')).toHaveCount(3)
    await expect(page.getByText('Not known')).toHaveCount(0)
    await expect(page.getByText('Shares and the rest of the world: our calculation.')).toBeVisible()
  })

  test(`reserves of a group of metals say so over the figures, ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto(supplyTab('qa-flakes'))
    const block = chapter(page, 'producers')
    await expect(block.getByRole('listitem').last()).toContainText('Rest of the worldToo small to tell')
    const choice = block.getByRole('radio', { name: 'Group reserves' }), top = (await choice.boundingBox())!.y
    await choice.click()
    await expect(block).toContainText('Qa-group metals together, kilograms, latest')
    const rows = block.getByRole('list', { name: 'Countries with the largest reserves, qa-group metals together' }).getByRole('listitem')
    await expect(rows.first()).toContainText('South Africa63,000,000')
    await expect(rows.nth(1)).toContainText('RussiaEstimate12,000,000')
    await expect(rows.nth(4)).toContainText('USOnly a lower limit')
    await expect(block).toContainText('World total: only a lower limit.')
    expect(Math.abs((await choice.boundingBox())!.y - top)).toBeLessThanOrEqual(1)
  })
}

test('a year with stocks under zero has no column, stops the line and says why', async ({ page }) => {
  await page.goto(supplyTab('qa-canes'))
  // Twenty years, a hole, two years, and two that are not over.
  await expect(stocks(page).locator('svg path[class*="over"]')).toHaveCount(4)
  await stocks(page).getByText('Table', { exact: true }).click()
  await expect(stocks(page).getByRole('row', { name: /^2022\/23/ })).toContainText(/Under zero.*Under zero/)
  await expect(page.getByRole('slider', { name: 'Qa canes, change in stocks' })).toBeVisible()
  await expect(page.getByText('Last change in these figures read on Dec 27, 2026.')).toBeVisible()
})

test('without supply, whatever the reason, both tabs are as they were', async ({ page }) => {
  for (const slug of WITHOUT) {
    await page.goto(supplyTab(slug))
    await expect(page.locator('[data-being-built]'), slug).toHaveCount(4)
    await expect(page.getByText(/Farm Office|didn’t load/), slug).toHaveCount(0)
    await page.goto(economyTab(slug))
    await expect(chapter(page, 'net-exports').locator('[data-being-built]'), slug).toHaveCount(1)
  }
})
