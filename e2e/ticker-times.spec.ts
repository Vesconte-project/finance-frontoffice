import { expect, test, type Page } from '@playwright/test'

/**
 * The falls of shares and the returns by period on the Events tab of a company (made-up answers of the stub):
 * QAS has both, QAK is young and of another country, QAL's come seconds late and QAM has none.
 * QAFNL and QAFILED are funds without a page of their own, the second one late.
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

test('late figures come into the room that was kept for them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAL/events', { waitUntil: 'commit' })
  await expect(returns(page)).toBeVisible()
  const top = () => returns(page).evaluate((node) => Math.round(node.getBoundingClientRect().top + window.scrollY)), before = await top()
  await expect(falls(page).getByRole('table')).toBeVisible({ timeout: 15_000 })
  expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1)
})

// The same figures late and in hand: a company, and a fund that has no page of its own. The room is that of six falls, and these have five.
for (const [width, falling] of [[1440, 72], [768, 96], [390, 96]] as const) test(`late figures leave no hole under them (${width}px)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  for (const [late, soon] of [['QAL', 'QAS'], ['QAFILED', 'QAFNL']] as const) {
    const tall: number[][] = []
    for (const ticker of [late, soon]) {
      await page.goto(`/stocks/${ticker}/events`)
      await expect(falls(page).getByRole('table')).toBeVisible({ timeout: 15_000 })
      await expect(returns(page).getByRole('table')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      tall.push(await page.evaluate(() => ['falls', 'returns'].map((id) => document.getElementById(id)!.getBoundingClientRect().height)))
    }
    expect(tall[0]![0]! - tall[1]![0]!, `${late} under its falls`).toBeLessThanOrEqual(falling)
    expect(tall[0]![1]! - tall[1]![1]!, `${late} under its returns`).toBeLessThanOrEqual(8)
  }
})

test('a place without figures is being built, and keeps its heading', async ({ page }) => {
  await page.goto('/stocks/QAM/events')
  for (const block of [falls(page), returns(page)]) {
    await expect(block.getByRole('heading', { level: 2 })).toBeVisible()
    await expect(block).toContainText('Being built')
  }
})
