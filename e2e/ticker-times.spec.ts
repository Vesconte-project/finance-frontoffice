import { expect, test, type Page } from './fixtures/test'
import { streamed } from './fixtures/streaming'

/**
 * The falls of shares and the returns by period on the Events tab of a company (made-up answers of the stub):
 * QAS has both, QAK is young and of another country, QAL's come seconds late and QAM has none.
 * QAFILED is a fund whose figures come late; the page of a fund has both blocks on its Overview.
 */

const falls = (page: Page) => page.locator('#falls'), returns = (page: Page) => page.locator('#returns')
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const width of [1440, 390, 320]) {
  test(`a share stands beside each fall of its home market, with its returns under it (${width}px)`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/stocks/QAS/events')
    await expect(page.locator('#falls, #returns, #reported-against-estimate, #documents')).toHaveCount(4)
    expect(await page.locator('[data-events-research] [data-research-chapter]').evaluateAll((all) => all.map(({ id }) => id))).toEqual(['timeline', 'reported-against-estimate', 'falls', 'returns', 'documents'])
    await expect(falls(page)).toContainText('Prices in 5 of 7 falls since 1970')
    await expect(falls(page)).toContainText('No price before Jun 1988: not through 1973–74 or 1987')
    await expect(returns(page).getByRole('row', { name: /^10 years/ })).toContainText('+13.1%')
    await expect(returns(page)).toContainText('To Nov 2026')
    await expect(page.locator('[data-events-research]')).toContainText('Source: Qa Exchange')
    expect(await overflow(page)).toBeLessThanOrEqual(1)
    expect(errors).toEqual([])
  })
}

test('a young company of another country says since when it has prices, and each money by its name', async ({ page }) => {
  await page.goto('/stocks/QAK/events?currency=USD')
  await expect(falls(page)).toContainText(/Qa Paid, in euros, high to low, and QAK, with dividends, in South Korean won/)
  await expect(falls(page)).toContainText('No price before Mar 2021')
  await expect(returns(page).getByRole('row', { name: /^10 years/ })).toContainText('History too short')
  await expect(returns(page)).toContainText('in South Korean won')
})

for (const [ticker, path] of [['QAL', '/stocks/QAL/events'], ['QAFILED', '/funds/QAFILED']] as const) test(`late figures come into the room that was kept for them, at any width, in letters a little narrower or wider (${ticker})`, async ({ page }) => {
  test.setTimeout(60_000)
  const widths = [320, 344, 360, 375, 380, 390, 412, 430, 640, 680, 744, 768, 860, 868, 900, 960, 1024, 1440], ids = ['falls', 'returns'], kept: number[][] = []
  const at = async (width: number) => { await page.setViewportSize({ width, height: 900 }); await page.waitForFunction((wide) => innerWidth === wide, width) }
  const tall = (waits: boolean) => page.waitForFunction(({ ids, waits }) => {
    const blocks = ids.map((id) => [...document.querySelectorAll<HTMLElement>(`[data-research-chapter="${id}"]`)].find((one) => one.getClientRects().length > 0))
    return document.fonts.status === 'loaded' && blocks.every((one) => one && (one.querySelector('[aria-busy="true"]') !== null) === waits) && blocks.map((one) => one!.getBoundingClientRect().height)
  }, { ids, waits }, { timeout: 15_000 }).then((seen) => seen.jsonValue() as Promise<number[]>)
  await at(widths[0]!)
  await page.goto(path, { waitUntil: 'commit' })
  await tall(true)
  for (const width of widths) { await at(width); kept.push(await tall(true)) }
  await tall(false)
  await streamed(page)
  const off: string[] = []
  // Two browsers do not draw a line of text as wide as each other: no height may hang on one that only just fits.
  for (const spacing of [-0.4, -0.2, 0, 0.2, 0.4]) {
    await page.addStyleTag({ content: `[data-research-chapter] * { letter-spacing: ${spacing}px !important; }` })
    for (const [index, width] of widths.entries()) {
      await at(width)
      for (const [which, height] of (await tall(false)).entries()) if (height - kept[index]![which]! > 2) off.push(`${ids[which]}, ${width} wide, letters ${spacing}px apart: ${Math.round(height - kept[index]![which]!)}px`)
    }
  }
  expect(off).toEqual([])
})

// The same figures late and in hand: of a company and of a fund. The room is that of six falls with every line that a font may break, and these have five.
for (const [width, falling] of [[1440, 72], [768, 116], [390, 156]] as const) test(`late figures leave no hole under them (${width}px)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  for (const [late, soon] of [['/stocks/QAL/events', '/stocks/QAS/events'], ['/funds/QAFILED', '/funds/QAFNL']] as const) {
    const tall: number[][] = []
    for (const path of [late, soon]) {
      await page.goto(path)
      await expect(falls(page).getByRole('table')).toBeVisible({ timeout: 15_000 })
      await expect(returns(page).getByRole('table')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      tall.push(await page.evaluate(() => ['falls', 'returns'].map((id) => document.getElementById(id)!.getBoundingClientRect().height)))
    }
    expect(tall[0]![0]! - tall[1]![0]!, `${late} under its falls`).toBeLessThanOrEqual(falling)
    expect(tall[0]![1]! - tall[1]![1]!, `${late} under its returns`).toBeLessThanOrEqual(16)
  }
})

test('a place without figures is being built, and keeps its heading', async ({ page }) => {
  await page.goto('/stocks/QAM/events')
  for (const block of [falls(page), returns(page)]) {
    await expect(block.getByRole('heading', { level: 2 })).toBeVisible()
    await expect(block).toContainText('Being built')
  }
})

test('a fund opens its own page from the address of a company’s events, and its falls are asked for once', async ({ page }) => {
  // No other test opens the overview or the events of this fund.
  const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`, asked = async () => (await (await fetch(`${stub}/__qa/calls?instrument=QAFEO`)).json() as string[]).filter((read) => read.includes('/times'))
  await asked()
  await page.goto('/stocks/QAFEO/events')
  await expect(page).toHaveURL(/\/funds\/QAFEO$/)
  await expect(falls(page)).toBeVisible()
  await streamed(page)
  expect(await asked()).toHaveLength(1)
})
