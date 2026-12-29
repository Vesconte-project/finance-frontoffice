import { expect, test, type Page } from '@playwright/test'

/*
 * The open ranking board as a Pro reader sees it, on made-up companies (/qa/rankings): browser
 * QA has no signed-in reader. The locked and failed states on the real routes are in
 * picks-gate.spec.ts.
 */

const VIEWPORTS = [[320, 640], [390, 844], [844, 390], [820, 1180], [1180, 820], [1440, 900]] as const

function company(symbol: string) {
  return {
    symbol,
    name: `${symbol} Holdings`,
    price: '$182.40',
    line: Array.from({ length: 53 }, (_, index) => 120 + index + 9 * Math.sin(index / 3)),
    change: { percent: 24, span: '1Y' },
    standings: {
      longTerm: { status: 'ranked', position: 2, universeSize: 575 },
      income: { status: 'absent', reason: 'Pays no dividend' },
      shortTerm: { status: 'ranked', position: 402, universeSize: 571 },
    },
    marketCap: '$48.2B',
    trailingPe: null,
    dividend: 'No dividend in the last year',
  }
}

async function openBoard(page: Page, { reader = 'pro', recent = [] as string[], counts = true, outside = {} as Record<string, unknown> } = {}) {
  const cards: string[] = []
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: [
    { id: 'QAH', kind: 'company', name: 'Tamar Shipping' }, { id: 'QZFAR', kind: 'company', name: 'Far Company' },
  ] } }))
  await page.route('**/api/stocks/*/card', (route) => {
    const symbol = decodeURIComponent(route.request().url().split('/').at(-2)!)
    cards.push(symbol)
    return route.fulfill({ json: { ...company(symbol), ...(symbol === 'QZFAR' ? outside : {}) } })
  })
  await page.addInitScript((symbols) => {
    if (!symbols.length) return
    window.localStorage.setItem('spy_recent_tickers_v1', JSON.stringify(symbols))
    window.localStorage.setItem('spy_recent_tickers_saved_v1', String(Date.now()))
  }, recent)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/qa/rankings?reader=${reader}${counts ? '' : '&counts=none'}`)
  await expect(counts ? page.locator('[data-ranking-dots] circle').first() : page.locator('[data-ranking-row]').first()).toBeAttached()
  return cards
}

const row = (page: Page, symbol: string) => page.locator(`[data-ranking-row="${symbol}"]`)
const symbols = (page: Page) => page.locator('[data-ranking-row]').evaluateAll((rows) => rows.map((item) => item.getAttribute('data-ranking-row')))

test('the switch changes the rows in place, by pointer and by keyboard', async ({ page }) => {
  await openBoard(page)
  await expect(page.locator('[data-ranking-row]')).toHaveCount(25)
  const longTerm = await symbols(page)
  const address = page.url()
  await page.getByRole('radio', { name: 'Income' }).click()
  await expect(page.getByRole('list', { name: 'Income ranking' })).toBeVisible()
  expect(await symbols(page)).not.toEqual(longTerm)
  await expect(page.getByRole('radio', { name: 'Income' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('list', { name: 'Short term ranking' })).toBeVisible()
  // Outside the three routes the address is not the board's to change.
  expect(page.url()).toBe(address)
})

test('the switch on a ranking’s own address moves the address, the tab name and Back with it', async ({ page }) => {
  await page.goto('/picks/long-term')
  await page.getByRole('radio', { name: 'Income' }).click()
  await expect(page).toHaveURL(/\/picks\/income$/)
  await expect(page).toHaveTitle('Income ranking · Vesconte')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Income ranking')
  await page.goBack()
  await expect(page).toHaveURL(/\/picks\/long-term$/)
  await expect(page.getByRole('radio', { name: 'Long term' })).toBeChecked()
  await expect(page).toHaveTitle('Long term ranking · Vesconte')
})

test('Back from another page to a switched ranking shows the ranking the address names', async ({ page }) => {
  await page.goto('/picks/long-term')
  await page.getByRole('radio', { name: 'Income' }).click()
  await expect(page).toHaveURL(/\/picks\/income$/)
  // Choosing the ranking already shown adds nothing to the history.
  await page.getByRole('radio', { name: 'Income' }).click()
  await page.locator('header a[href="/"]').first().click()
  await expect(page).toHaveURL(/\/$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/picks\/income$/)
  await expect(page.getByRole('radio', { name: 'Income' })).toBeChecked()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Income ranking')
  await page.goBack()
  await expect(page).toHaveURL(/\/picks\/long-term$/)
  await expect(page.getByRole('radio', { name: 'Long term' })).toBeChecked()
})

test('without the counts there are no dots, and a row still opens its company', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openBoard(page, { counts: false })
  await expect(page.locator('[data-ranking-dots]')).toHaveCount(0)
  await row(page, 'QAH').getByRole('button').first().click()
  await expect(page.locator('[data-ranking-company="QAH"]').getByRole('link', { name: 'Open QAH' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'open after the list' })).toHaveCount(1)
})

test('on a low laptop screen the way into the company stays on screen while the list scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 })
  await openBoard(page, { recent: ['QAH'] })
  await expect(page.locator('[data-ranking-company="QAH"]')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 400))
  await expect(page.getByRole('link', { name: 'Open QAH' })).toBeInViewport({ ratio: 1 })
})

test('a row opens its company beside the list, asked for once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const cards = await openBoard(page)
  await expect(page.locator('[data-ranking-company]')).toHaveCount(0)
  const [first, second] = await symbols(page)
  await row(page, second!).getByRole('button').first().click()
  const card = page.locator(`[data-ranking-company="${second}"]`)
  await expect(card.getByRole('link', { name: `Open ${second}` })).toHaveAttribute('href', `/stocks/${second}`)
  await expect(row(page, second!).getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-ranking-mark="2"]')).toBeAttached()
  await row(page, first!).getByRole('button').first().click()
  await row(page, second!).getByRole('button').first().click()
  await expect(card).toBeVisible()
  expect(cards).toEqual([second, first])
})

test('at rest the rail shows the company last looked up, never the first of the list', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openBoard(page, { recent: ['QAH'] })
  await expect(page.locator('[data-ranking-company="QAH"]')).toBeVisible()
})

test('the site search finds a company in the list and hands its row the focus', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  await openBoard(page)
  const search = page.locator('header').getByRole('combobox')
  await search.fill('QAH')
  await page.getByRole('option', { name: /QAH/ }).click()
  await expect(row(page, 'QAH').getByRole('button').first()).toBeFocused()
  await expect(row(page, 'QAH')).toBeInViewport({ ratio: 1 })
  await expect(page).toHaveURL(/\/qa\/rankings/)
})

test('a company below the named places gets a row of its own with its place, and no part score', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openBoard(page, { outside: { standings: { ...company('QZFAR').standings, longTerm: { status: 'ranked', position: 358, universeSize: 575 } } } })
  await page.getByRole('button', { name: /search/i }).first().click()
  await page.getByRole('combobox').fill('QZFAR')
  await page.getByRole('option', { name: /QZFAR/ }).click()
  const far = row(page, 'QZFAR')
  // The row's own words, outside the card open under it, which names the same place.
  const own = far.locator(':scope > div').first()
  await expect(own).toContainText('358')
  await expect(own).toContainText('of 575')
  await expect(far.getByRole('button').first()).toBeFocused()
  await expect(far.locator('[data-measure]')).toHaveCount(0)
  await expect(far.locator('[data-ranking-company="QZFAR"]')).toBeVisible()
  await expect(far.getByRole('button').first()).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('[data-ranking-row]')).toHaveCount(26)
})

test('a paused company says so in the place of its price, with no box for a year', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openBoard(page, { recent: ['QZFAR'], outside: { price: null, line: [], change: null, listingMark: { kind: 'paused', since: '2026-09-23' } } })
  const card = page.locator('[data-ranking-company="QZFAR"]')
  await expect(card).toContainText('Paused since Sep 23')
  await expect(card).toContainText('$48.2B')
  await expect(card).not.toContainText('Price history')

  await page.setViewportSize({ width: 390, height: 844 })
  const words = card.getByText('Paused since')
  await expect(words).toBeVisible()
  const [above, below] = await words.evaluate((element) => {
    const [text, band] = [element.getBoundingClientRect(), element.closest('p')!.parentElement!.getBoundingClientRect()]
    return [text.top - band.top, band.bottom - text.bottom]
  })
  expect(Math.abs(above! - below!), 'on a phone, the same air above and below').toBeLessThanOrEqual(1)
})

test('on a locked ranking the site search opens the company page and nothing asks for a card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const cards = await openBoard(page, { reader: 'free', recent: ['QAH'] })
  await expect(page.locator('[data-picks-pro-only]').getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  await page.route('**/stocks/QZFAR**', (route) => route.abort())
  const asked = page.waitForRequest((request) => new URL(request.url()).pathname === '/stocks/QZFAR')
  await page.locator('header').getByRole('combobox').fill('QZFAR')
  await page.getByRole('option', { name: /QZFAR/ }).click()
  await asked
  expect(cards).toEqual([])
})

for (const [width, height] of VIEWPORTS) {
  test(`${width}x${height}: nothing scrolls sideways, locked, open or with a card open`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    await openBoard(page, { reader: 'signed-out' })
    expect(await sideways()).toBeLessThanOrEqual(0)
    const panel = await page.locator('[data-prompt-panel]').boundingBox()
    expect(panel!.x).toBeGreaterThanOrEqual(0)
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(width)
    // The dots stand over the pop-up on a phone and beside it everywhere else (FV-98).
    const dots = await page.locator('[data-ranking-dots]').boundingBox()
    if (width < 600) expect(dots!.y + dots!.height).toBeLessThan(panel!.y)
    else expect(dots!.x).toBeGreaterThan(panel!.x + panel!.width)
    await page.goto('/qa/rankings')
    await row(page, (await symbols(page))[2]!).getByRole('button').first().click()
    await expect(page.locator('[data-ranking-company] a')).toBeVisible()
    expect(await sideways()).toBeLessThanOrEqual(0)
    // A dividend of zero is words, and they stay in the card.
    const dividend = page.locator('[data-ranking-company] dd').filter({ hasText: 'No dividend in the last year' })
    expect(await dividend.evaluate((fact) => {
      const words = document.createRange()
      words.selectNodeContents(fact)
      return words.getBoundingClientRect().right - fact.closest('dl')!.getBoundingClientRect().right
    })).toBeLessThanOrEqual(0)
  })
}
