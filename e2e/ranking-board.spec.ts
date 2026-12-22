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
      longTerm: { status: 'ranked', position: 2, universeSize: 1482, score: 94 },
      income: { status: 'absent', reason: 'Pays no dividend' },
      shortTerm: { status: 'ranked', position: 402, universeSize: 1530, score: 66 },
    },
    marketCap: '$48.2B',
    trailingPe: null,
    dividend: { none: true },
  }
}

async function openBoard(page: Page, { reader = 'pro', recent = [] as string[], outside = {} as Record<string, unknown> } = {}) {
  const cards: string[] = []
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: [
    { symbol: 'QAH', name: 'Tamar Shipping' }, { symbol: 'QZFAR', name: 'Far Company' },
  ] } }))
  await page.route('**/api/stocks/*/card', (route) => {
    const symbol = decodeURIComponent(route.request().url().split('/').at(-2)!)
    cards.push(symbol)
    return route.fulfill({ json: { ...company(symbol), ...(symbol === 'QZFAR' ? outside : {}) } })
  })
  await page.addInitScript((symbols) => {
    if (symbols.length) window.localStorage.setItem('spy_recent_tickers_v1', JSON.stringify(symbols))
  }, recent)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/qa/rankings?reader=${reader}`)
  await expect(page.locator('[data-ranking-dots] circle').first()).toBeAttached()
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
  await openBoard(page, { outside: { standings: { ...company('QZFAR').standings, longTerm: { status: 'ranked', position: 358, universeSize: 1482, score: 61 } } } })
  await page.getByRole('button', { name: /search/i }).first().click()
  await page.getByRole('combobox').fill('QZFAR')
  await page.getByRole('option', { name: /QZFAR/ }).click()
  const far = row(page, 'QZFAR')
  await expect(far).toContainText('358')
  await expect(far).toContainText('of 1482')
  await expect(far.locator('[data-measure]')).toHaveCount(0)
  await expect(far.locator('[data-ranking-company="QZFAR"]')).toBeVisible()
  await expect(far.getByRole('button').first()).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('[data-ranking-row]')).toHaveCount(26)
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
  })
}
