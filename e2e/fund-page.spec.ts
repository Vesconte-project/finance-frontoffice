import { expect, test, type Page } from '@playwright/test'

/** A fund's page as a reader meets it, from the stub's invented funds (`e2e/fixtures/instrument-funds.mjs`). */

function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}
/** What the reader sees. While a page arrives, React keeps a hidden copy of its parts after it. */
const main = (page: Page) => page.getByRole('main')
const heads = (page: Page) => page.locator('main h2')
const chapter = (page: Page, name: string) => heads(page).filter({ hasText: name })
/** Types a name that is not among the largest, again if the page's script had not arrived. */
const find = (page: Page, name: string) => expect(async () => {
  const search = page.getByRole('searchbox', { name: 'Find a holding' })
  await search.fill('')
  await search.fill(name)
  await expect(main(page).getByText('No holding matches among the largest.')).toBeVisible({ timeout: 500 })
}).toPass()

for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
  for (const path of ['/stocks/QAFLC', '/stocks/QAFLC/holdings', '/stocks/QAFLB', '/stocks/QAFLB/holdings']) {
    test(`${path} opens and fits ${width} px`, async ({ page }) => {
      const seen = troubles(page)
      await page.setViewportSize({ width, height })
      expect((await page.goto(path))!.status()).toBe(200)
      await expect(chapter(page, path.endsWith('holdings') ? 'Fund overlap' : 'Growth')).toBeVisible()
      await expect(main(page).getByText('from the fund’s filing').first()).toBeAttached()
      await expect(page.locator('[data-example]')).toHaveCount(0)
      // Only the tabs that have figures.
      await expect(page.getByRole('navigation').getByRole('link', { name: /^(Exposure|Returns|Income|Cost)$/ })).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      expect(seen).toEqual([])
    })
  }
}

test('a fund reads the same with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stocks/QAFLC')
  await expect(chapter(page, 'Growth')).toBeVisible()
  await expect(chapter(page, 'Holdings')).toBeVisible()
  await page.goto('/stocks/QAFLB/holdings')
  await expect(chapter(page, 'Bond maturities')).toBeVisible()
  // 2044 has no bond: its year stands there without a figure.
  await expect(page.locator('svg text', { hasText: /^2044$/ })).toBeVisible()
  await expect(page.locator('svg text', { hasText: /^0\.0%$/ })).toHaveCount(0)
  await expect(main(page).getByText('None of the 60 other funds compared shares 5% or more with QAFLB.')).toBeVisible()
})

for (const touch of [false, true]) {
  test.describe(touch ? 'by touch' : 'by mouse and keyboard', () => {
    test.use({ hasTouch: touch, viewport: { width: 1024, height: 900 } })
    test('a strip too thin for a name says what it is', async ({ page }) => {
      await page.goto('/stocks/QAFLB')
      const map = page.getByRole('group', { name: 'Bonds by kind' }), strip = map.getByRole('img', { name: /^Qa Cash Fund, Cash funds, 1\.2%$/ })
      await strip.scrollIntoViewIfNeeded()
      const box = (await strip.boundingBox())!, said = map.getByText('Qa Cash Fund', { exact: true })
      expect(box.width).toBeLessThan(14)
      await expect(said).toHaveCount(0)
      // Beside it, in the gap.
      const at = [box.x - 3, box.y + box.height / 2] as const
      if (touch) await page.touchscreen.tap(...at)
      else await page.mouse.move(...at)
      await expect(said).toBeVisible()
      if (touch) return
      await page.mouse.move(0, 0)
      await expect(said).toHaveCount(0)
      await map.getByRole('img').first().focus()
      await page.keyboard.press('End')
      await expect(strip).toBeFocused()
      await expect(said).toBeVisible()
    })
  })
}

test('the holdings past the first ones come when asked for, and the total never changes', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { if (request.url().includes('/api/instruments/')) asked.push(new URL(request.url()).search) })
  await page.goto('/stocks/QAFLC/holdings')
  await expect(main(page).getByText('1,230 in all · 99.6% of the weight')).toBeVisible()
  await find(page, 'Qa Company 1230')
  expect(asked).toEqual([])
  await page.getByRole('button', { name: 'Search all 1,230' }).click()
  await expect(page.getByRole('table', { name: 'All holdings' }).getByText('Qa Company 1230')).toBeVisible()
  expect(asked).toEqual(['?date=2026-09-30&page=0', '?date=2026-09-30&page=1'])
  // Every row is here now, and still no more than a hundred are drawn at a time.
  await page.getByRole('searchbox', { name: 'Find a holding' }).fill('')
  await expect(main(page).getByText('1,230 in all · 99.6% of the weight')).toBeVisible()
  const rows = page.getByRole('table', { name: 'All holdings' }).locator('tbody tr')
  await expect(rows).toHaveCount(101)
  await expect(rows.last()).toContainText('1,130 others')
  await page.getByRole('button', { name: 'Show 100', exact: true }).click()
  await page.getByRole('button', { name: 'Show 100 more' }).click()
  await expect(rows).toHaveCount(201)
  expect(asked).toHaveLength(2)
})

test('with a filter, more rows are rows it keeps, and the button keeps its focus', async ({ page }) => {
  await page.goto('/stocks/QAFLC/holdings')
  const rows = page.getByRole('table', { name: 'All holdings' }).locator('tbody tr')
  await expect(async () => {
    await page.getByRole('combobox', { name: 'Sector' }).selectOption('')
    await page.getByRole('combobox', { name: 'Sector' }).selectOption('Energy')
    await expect(main(page).getByText(/^246 in all · /)).toBeVisible({ timeout: 500 })
  }).toPass()
  await expect(rows).toHaveCount(21)
  await page.getByRole('button', { name: 'Show 20', exact: true }).click()
  await page.getByRole('button', { name: 'Show 100 more' }).focus()
  await page.keyboard.press('Enter')
  await expect(rows).toHaveCount(121)
  await expect(rows.last()).toContainText('126 others')
  await expect(page.getByRole('button', { name: 'Show 100 more' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(rows).toHaveCount(221)
  // The last of them came: the button goes, and the reader is at the count, not at the top of the page.
  await expect(page.getByRole('button', { name: 'Show 26 more' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(rows).toHaveCount(246)
  await expect(main(page).getByText(/^246 in all · /)).toBeFocused()
})

test('rows of a newer list never stand under this one', async ({ page }) => {
  await page.route('**/api/instruments/**', async (route) => {
    const answer = await route.fetch(), body = await answer.json()
    await route.fulfill({ response: answer, json: { ...body, reference: 'qa-newer', rows: body.rows.map((row: { name: string }) => ({ ...row, name: `Newer ${row.name}` })) } })
  })
  await page.goto('/stocks/QAFLC/holdings')
  await find(page, 'Qa Company 1230')
  const asked = page.waitForResponse('**/api/instruments/**')
  await page.getByRole('button', { name: 'Search all 1,230' }).click()
  await asked
  await page.getByRole('searchbox', { name: 'Find a holding' }).fill('')
  await expect(main(page).getByText('1,230 in all · 99.6% of the weight')).toBeVisible()
  await expect(page.getByRole('table', { name: 'All holdings' }).getByText('Qa Company 1', { exact: true })).toBeVisible()
  await expect(main(page).getByText(/^Newer /)).toHaveCount(0)
})

for (const width of [390, 1440]) {
  test(`what a fund owes hides none of what it holds at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/stocks/QAFOW')
    const map = page.getByLabel('Holdings by country in the filing').filter({ visible: true })
    for (const words of ['Japan', '40.0%', '90.0%', '5.0%']) await expect(map.getByText(words).filter({ visible: true }).first()).toBeVisible()
    await expect(map.getByText(/[-−]\d/)).toHaveCount(0)
    await expect(main(page).getByText('Not drawn: what the fund owes, 75.0% of its size.')).toBeVisible()
    await expect(main(page).getByText('Countries are those in the filing, not always where a company does business.')).toBeVisible()
  })
}

for (const width of [390, 1440]) {
  test(`bonds of many issuers have a tile for each at ${width} px`, async ({ page }) => {
    const seen = troubles(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/stocks/QAFIS')
    const map = page.getByLabel('Issuers by kind of bond').filter({ visible: true })
    for (const words of ['Qa Treasury', 'Qa Homes', 'Mortgage bonds']) await expect(map.getByText(words, { exact: true }).filter({ visible: true }).first()).toBeVisible()
    await expect(main(page).getByText(/ smaller issuers are drawn with the others\./)).toBeVisible()
    expect(seen).toEqual([])
  })
}

test('a map whose issuers are still being added up is drawn, then drawn by issuer', async ({ page }) => {
  await page.goto('/stocks/QAFIP', { waitUntil: 'commit' })
  await expect(page.getByRole('group', { name: 'Bonds by kind' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Issuers by kind of bond' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Bonds by kind' })).toHaveCount(0)
})

test('a fund whose holdings do not come keeps its own page and title', async ({ page }) => {
  await page.goto('/stocks/QAFUN/holdings')
  await expect(page).toHaveURL(/\/stocks\/QAFUN\/holdings$/)
  await expect(page).toHaveTitle(/^QAFUN Holdings/)
  await expect(main(page).getByText('All holdings didn’t load')).toBeVisible()
  await page.goto('/stocks/QAFUN')
  await expect(main(page).getByText('Holdings didn’t load')).toBeVisible()
})

test('a currency the prices are not known in is not said to be shown', async ({ page }) => {
  await page.goto('/stocks/QAFOW?currency=EUR')
  await expect(main(page).getByText(/with payouts, in US dollars/).first()).toBeVisible()
  await expect(main(page).getByText(/in euros/)).toHaveCount(0)
  await expect(chapter(page, 'Related funds')).toBeVisible()
  await expect(main(page).getByText('Related funds didn’t load')).toHaveCount(0)
})

test('a fund without prices says so', async ({ page }) => {
  await page.goto('/stocks/QAFMI')
  await expect(main(page).getByText('No prices for QAFMI')).toBeVisible()
})

test('a filter counts the holdings that are not listed yet', async ({ page }) => {
  await page.goto('/stocks/QAFLC/holdings')
  // The table is drawn before its script arrives: what is chosen before that is chosen again.
  await expect(async () => {
    await page.getByRole('combobox', { name: 'Sector' }).selectOption('')
    await page.getByRole('combobox', { name: 'Sector' }).selectOption('Energy')
    await expect(main(page).getByText(/^246 in all · /)).toBeVisible({ timeout: 500 })
  }).toPass()
})

test('rows that do not come say so, and can be asked for again', async ({ page }) => {
  let broken = true
  await page.route('**/api/instruments/**', (route) => (broken ? route.fulfill({ status: 502, json: { error: 'backend_unavailable' } }) : route.continue()))
  await page.goto('/stocks/QAFLC/holdings')
  await find(page, 'Qa Company 1230')
  await page.getByRole('button', { name: 'Search all 1,230' }).click()
  await expect(main(page).getByText('The next rows didn’t load')).toBeVisible()
  broken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('table', { name: 'All holdings' }).getByText('Qa Company 1230')).toBeVisible()
})

test('the price study reads in the reader’s currency, the holdings do not change', async ({ page }) => {
  await page.goto('/stocks/QAFLC?currency=EUR')
  await expect(main(page).getByText(/with payouts, in euros/).first()).toBeVisible()
  await expect(page.getByRole('list', { name: 'Key readings' }).getByText(/€/).first()).toBeVisible()
  await expect(main(page).getByText('As of Sep 30, 2026').first()).toBeVisible()
})

test('a fund whose prices are being checked still shows its holdings', async ({ page }) => {
  await page.goto('/stocks/QAFNP')
  await expect(main(page).getByText('QAFNP prices didn’t load')).toBeVisible()
  await expect(main(page).getByText('Qa Company 1', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1)
})

test('a reader over the limit is told once', async ({ page }) => {
  await page.goto('/stocks/QAFLM/holdings')
  await expect(main(page).getByText(/in about 4 minutes/)).toHaveCount(1)
})

test('a fund without a list of holdings keeps the company page', async ({ page }) => {
  await page.goto('/stocks/QAFNL')
  await expect(main(page).getByText('from the fund’s filing')).toHaveCount(0)
  await expect(chapter(page, 'Growth')).toHaveCount(0)
})

test("a company's tab asked of a fund opens the fund", async ({ page }) => {
  await page.goto('/stocks/QAFLC/valuation')
  await expect(page).toHaveURL(/\/stocks\/QAFLC$/)
})

test('the search opens the tab a fund has', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox').first().fill('QAFLC holdings')
  await expect(page.getByRole('option').first()).toContainText('Qa Large Companies ETF')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/stocks\/QAFLC\/holdings$/)
})

test('a fund is drawn and styled before any script file arrives', async ({ page }) => {
  await page.goto('/stocks/QAFLB')
  const styled = () => heads(page).evaluateAll((all) => all.map((head) => `${head.textContent} ${getComputedStyle(head).fontSize}`))
  await expect(chapter(page, 'Holdings')).toBeVisible()
  const whole = await styled()
  // What draws a fund is fetched on its own (components/instruments/pages/fund-lazy.tsx): its styles must come with the page.
  await page.route('**/*.js', (route) => route.abort())
  await page.goto('/stocks/QAFLB', { waitUntil: 'domcontentloaded' })
  await expect(chapter(page, 'Holdings')).toBeVisible()
  expect(await styled()).toEqual(whole)
})
