import { expect, test, type BrowserContext, type Page } from './fixtures/test'

/** Who holds a country's listed shares, and what shops charge for a commodity's goods and what they add to inflation (e2e/fixtures/instrument-study-lines.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const companies = (slug: string) => `/countries/${slug}/companies`, economy = (slug: string) => `/commodities/${slug}/economy`
const shops = (page: Page, name: string) => page.getByRole('region', { name: `${name} and consumer prices` })
const COUNTRIES = ['qa-holders', 'qa-recount', 'qa-shares', 'qa-sole'], GOODS = ['qa-vapour', 'qa-pods', 'qa-husk', 'qa-gravel', 'qa-rind'], WITHOUT = ['nosource', 'old', 'gone', 'down', 'bent']
const WIDTHS = [1440, 1024, 768, 390, 320]
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (context: BrowserContext) => context.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})
type Watch = { tops: Record<string, number[]>; waited: string[] }
/** The top of every chapter each time it changes, once the fonts are here, and which blocks were still on their way by then. In the one frame where the currencies stop waiting, what stands under them takes the place that their own room gives it (commodity-page.spec.ts): that is no move of these blocks, and a move before it stays seen. */
const watched = (context: BrowserContext) => context.addInitScript(() => {
  const kept = window as unknown as Watch
  kept.tops = {}
  kept.waited = []
  let currencies = false, placed = false
  const look = () => {
    const before = currencies
    currencies = Boolean(document.querySelector('[data-research-chapter="currencies"] [aria-busy="true"]'))
    // Kept until a frame is read: a font can be on its way in that one.
    placed ||= before && !currencies
    if (document.fonts.status === 'loaded') {
      for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter]')) {
        if (!node.offsetParent) continue
        const id = node.dataset.researchChapter!, top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[id] ??= [])
        if (placed && ['inflation', 'rules'].includes(id) && tops.length === 1) tops.pop()
        if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
      }
      for (const node of document.querySelectorAll<HTMLElement>('[aria-busy="true"]')) {
        const place = node.closest<HTMLElement>('[data-research-chapter]')?.dataset.researchChapter ?? 'lead'
        if (node.offsetParent && !kept.waited.includes(place)) kept.waited.push(place)
      }
      placed = false
    }
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})

test('no page is wider than the screen, and no word of these blocks leaves its place, at any width', async ({ page, context }) => {
  test.setTimeout(120_000)
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await wider(context)
  for (const path of [...COUNTRIES.map(companies), ...GOODS.map(economy)]) {
    expect((await page.goto(path))!.status(), path).toBe(200)
    await expect(chapter(page, path.startsWith('/countries') ? 'owners' : 'inflation'), path).toBeVisible()
    await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      // The charts are drawn again for the width they are given.
      await page.waitForTimeout(120)
      for (const colorScheme of ['light', 'dark'] as const) {
        const at = `${path}, ${width} wide, ${colorScheme}`
        await page.emulateMedia({ colorScheme })
        const { over, out, read } = await page.evaluate(() => {
          const blocks = [...document.querySelectorAll('[data-research-chapter="owners"], [data-research-chapter="inflation"], [aria-label$="and consumer prices"]')]
          const cells = blocks.flatMap((block) => [...block.querySelectorAll('li > * > span, header > *, p')]).filter((cell) => cell.getClientRects().length && getComputedStyle(cell).display !== 'inline')
          // A figure and its unit stay on one line.
          const broken = blocks.flatMap((block) => [...block.querySelectorAll('[data-chart-headline] strong')]).filter((figure) => figure.getClientRects().length > 1)
          return { over: document.documentElement.scrollWidth - window.innerWidth, read: cells.length, out: [...cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1), ...broken].map((cell) => cell.textContent) }
        })
        expect(over, at).toBeLessThanOrEqual(0)
        expect(read, at).toBeGreaterThan(2)
        expect(out, at).toEqual([])
      }
    }
  }
  expect(seen).toEqual([])
})

for (const width of WIDTHS) {
  test(`an answer that comes late moves no chapter, by itself or with the others, ${width} wide`, async ({ context }) => {
    test.setTimeout(120_000)
    await wider(context)
    await watched(context)
    const moved: Record<string, unknown> = {}
    // `-later`: the other answers of the page are late too, and the ones of these blocks come last.
    const late: readonly (readonly [path: string, waits: readonly string[]])[] = [
      ...['qa-holders-late', 'qa-holders-later', 'qa-shares-late'].map((slug) => [companies(slug), ['owners']] as const),
      ...['qa-vapour-late', 'qa-pods-late', 'qa-husk-late', 'qa-gravel-late', 'qa-rind-late', 'qa-pods-later'].map((slug) => [economy(slug), ['lead', 'inflation']] as const),
      [economy('qa-pods-late-shops'), ['lead']], [economy('qa-pods-late-part'), ['inflation']],
    ]
    // Nearly all the time is the wait for the answers, so every address waits at once.
    await Promise.all(late.map(async ([path, waits]) => {
      const page = await context.newPage()
      await page.setViewportSize({ width, height: 900 })
      // A page slower than the answer shows nothing of what a late one does: it is opened again.
      for (let load = 1; ; load++) {
        await page.goto(path, { waitUntil: 'commit' })
        await expect(chapter(page, waits.includes('owners') ? 'owners' : 'inflation'), path).toBeVisible({ timeout: 20_000 })
        await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
        await page.waitForTimeout(300)
        const { tops, waited } = await page.evaluate(() => { const { tops, waited } = window as unknown as Watch; return { tops, waited } })
        if (load < 4 && !waits.every((one) => waited.includes(one))) continue
        expect(waited, `${path} was never on the screen before its answer`).toEqual(expect.arrayContaining([...waits]))
        expect(Object.keys(tops).length, path).toBeGreaterThan(3)
        const away = Object.entries(tops).filter(([, seen]) => seen.length > 1)
        if (away.length) moved[path] = away
        return
      }
    }))
    expect(moved).toEqual({})
  })
}

test('ownership is read by year, by keyboard and as a table, and a range that crosses a new count has no change', async ({ page }) => {
  await page.goto(companies('qa-holders'))
  const block = chapter(page, 'owners'), years = block.getByRole('slider', { name: 'Holders of listed shares in Qa Holders, by year' })
  await expect(block.getByRole('listitem').first()).toContainText(/Holders abroad€1\.53T · \+\d+\.\d pts, 1995 to 202453\.2%/)
  await expect(years).toHaveAttribute('aria-valuetext', /^2025, provisional, counted in another way: Holders abroad 53\.2%, /)
  await years.focus()
  await page.keyboard.press('Home')
  await expect(years).toHaveAttribute('aria-valuetext', /^1995: Holders abroad 28\.9%, /)
  await block.getByRole('radio', { name: '5Y' }).or(block.getByRole('button', { name: '5Y' })).click()
  await expect(block.getByText(/^€\S+ · [+\u2212]\d+\.\d pts, 2019 to 2024$/)).toHaveCount(5)
  // Under an answer that came late lies the room it was given, unseen, with a mark of its own (components/instruments/InPlaceOf.tsx).
  await expect(block.locator('svg').filter({ visible: true }).locator('[data-apart]')).toHaveCount(1)
  await page.goto(companies('qa-recount'))
  await block.getByRole('radio', { name: '5Y' }).or(block.getByRole('button', { name: '5Y' })).click()
  await expect(block).toContainText('No change since the end of 2020: counted in another way since 2021.')
  await expect(block.getByRole('list')).not.toContainText('pts')
  await page.goto(companies('qa-shares'))
  await block.getByText('Table', { exact: true }).click()
  await expect(block.getByRole('row', { name: /^2018/ })).toContainText('Not complete')
})

test('two years of another count do not touch, and a finger reads the year under it', async ({ page }) => {
  await page.goto(companies('qa-holders'))
  const block = chapter(page, 'owners')
  await block.getByRole('slider').scrollIntoViewIfNeeded()
  const line = (await block.locator('svg').filter({ visible: true }).locator('[data-apart]').boundingBox())!
  const bars = await block.locator('svg').filter({ visible: true }).locator('rect[data-shade]').evaluateAll((all) => all.map((one) => { const { left, right } = one.getBoundingClientRect(); return [left, right] }))
  const middle = line.x + line.width / 2
  expect(bars.filter(([left, right]) => left < middle && right > middle)).toEqual([])
  const years = block.getByRole('slider'), plot = (await years.boundingBox())!, last = bars.filter(([left]) => left > middle)
  expect(last).toHaveLength(5)
  const before = Math.max(...bars.filter(([left]) => left < middle).map(([left]) => left))
  await page.mouse.move(before + 2, plot.y + plot.height / 2)
  await expect(years).toHaveAttribute('aria-valuetext', /^2024/)
  await page.mouse.move((last[0][0] + last[0][1]) / 2, plot.y + plot.height / 2)
  await expect(years).toHaveAttribute('aria-valuetext', /^2025/)
})

test('behind a new count in the middle of the years, a finger still reads the year under it', async ({ page }) => {
  await page.goto(companies('qa-recount'))
  const block = chapter(page, 'owners'), years = block.getByRole('slider')
  await years.scrollIntoViewIfNeeded()
  await expect(block.locator('svg').filter({ visible: true }).locator('rect[data-shade]')).toHaveCount(21 * 5)
  const plot = (await years.boundingBox())!, places = await block.locator('svg').filter({ visible: true }).locator('rect[data-shade]').evaluateAll((all) => [...new Set(all.map((one) => { const { left, right } = one.getBoundingClientRect(); return Math.round((left + right) / 2) }))].sort((a, b) => a - b))
  expect(places).toHaveLength(21)
  // Every column from the first year to the last, five of them behind the gap.
  for (const [at, x] of places.entries()) {
    await page.mouse.move(x, plot.y + plot.height / 2)
    await expect(years).toHaveAttribute('aria-valuetext', new RegExp(`^${2005 + at}\\b`))
  }
})

test('a country with one year has its holders, and why there is no change yet', async ({ page }) => {
  await page.goto(companies('qa-sole'))
  const block = chapter(page, 'owners')
  await expect(block.getByRole('listitem')).toHaveCount(3)
  await expect(block).toContainText('No change yet: 2025 is the only year with figures.')
  await expect(block).not.toContainText('Not reported')
})

test('the points and inflation follow one range and one month, on two scales', async ({ page }) => {
  await page.goto(economy('qa-husk'))
  const block = chapter(page, 'inflation'), part = block.getByRole('slider', { name: 'Points that Qa husk added to inflation' }), all = block.getByRole('slider', { name: 'Euro area inflation' })
  await expect(block).toContainText('No inflation figure for Nov 2026.')
  await expect(part).toHaveAttribute('aria-valuetext', /^Nov 2026: \u22120\.04 pts/)
  await expect(all).toHaveAttribute('aria-valuetext', /^Oct 2026: /)
  // The same month stands at the same place in both, though one ends a month before the other.
  const [one, two] = [(await part.locator('svg path').last().boundingBox())!, (await all.locator('svg path').last().boundingBox())!]
  expect(Math.abs(one.x - two.x)).toBeLessThan(2)
  expect(one.x + one.width).toBeGreaterThan(two.x + two.width)
  await part.focus()
  await page.keyboard.press('Home')
  const month = (await part.getAttribute('aria-valuetext'))!.split(':')[0]
  await expect(all).toHaveAttribute('aria-valuetext', new RegExp(`^${month}: `))
  await block.getByRole('radio', { name: '1Y' }).or(block.getByRole('button', { name: '1Y' })).click()
  for (const chart of [part, all]) { await chart.focus(); await page.keyboard.press('Home'); await expect(chart).toHaveAttribute('aria-valuetext', /^Nov 2025: /) }
})

test('a part published as zero is a figure, and the shops stand beside the market', async ({ page }) => {
  await page.goto(economy('qa-pods'))
  await expect(chapter(page, 'inflation')).toContainText('about 0 pts')
  const block = shops(page, 'Qa pods')
  await expect(block).toContainText('Shops: Pods, husks of pods and what is used in their place')
  await expect(block).toContainText('Market: Pods, mild sorts of the southern hills, by the average of a month')
  await expect(block.getByRole('slider')).toHaveAttribute('aria-valuetext', /^Nov 2026: Shops: .*%, Market: .*%$/)
  await expect(page.getByText('Source: Qa Statistics, prices.')).toHaveCount(1)
  await page.goto(economy('qa-gravel'))
  await expect(shops(page, 'Qa gravel')).toContainText('Gravel, Qa exchange is not drawn: it has no exchange rate.')
})

test('without the figures, whatever the reason, the blocks are as they were', async ({ page }) => {
  test.setTimeout(90_000)
  for (const way of WITHOUT) {
    await page.goto(companies(`qa-holders-${way}`))
    await expect(chapter(page, 'owners').locator('[data-being-built]'), way).toHaveCount(1)
    await page.goto(economy(`qa-pods-${way}`))
    await expect(page.locator('[data-being-built]').filter({ hasText: 'What shops in the euro area charge' }), way).toHaveCount(1)
    await expect(chapter(page, 'inflation').locator('[data-being-built]'), way).toHaveCount(1)
    await expect(page.getByText(/Qa Statistics|didn’t load/), way).toHaveCount(0)
  }
})
