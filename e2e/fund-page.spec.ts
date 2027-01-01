import { expect, test, type Page } from './fixtures/test'
import { hydrated } from './fixtures/hydrated'
import { streamed } from './fixtures/streaming'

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
  for (const path of ['/funds/QAFLC', '/funds/QAFLC/holdings', '/funds/QAFLB', '/funds/QAFLB/holdings', '/funds/QAFLC/exposure', '/funds/QAFLC/income', '/funds/QAFLB/exposure', '/funds/QAFLB/income', '/funds/QAFLC/returns', '/funds/QAFNL', '/funds/QAFNL/holdings', '/funds/QAFNL/exposure']) {
    test(`${path} opens and fits ${width} px`, async ({ page }) => {
      const seen = troubles(page)
      await page.setViewportSize({ width, height })
      expect((await page.goto(path))!.status()).toBe(200)
      await expect(chapter(page, { holdings: 'Fund overlap', exposure: path.includes('QAFNL') ? 'Exposure figures' : 'Currency effect', income: 'Value and payouts', returns: 'Risk' }[path.split('/')[3]] ?? 'Growth')).toBeVisible()
      // The bonds are all of one country: nothing on their Exposure comes from the list.
      if (!/income|returns|QAFNL|QAFLB\/exposure/.test(path)) await expect(main(page).getByText('from the fund’s filing').first()).toBeAttached()
      await expect(page.locator('[data-example]')).toHaveCount(0)
      // Only the tabs that have figures.
      await expect(page.getByRole('navigation').getByRole('link', { name: /^Cost/ })).toHaveCount(0)
      await expect(page.getByRole('navigation').getByRole('link', { name: /^(Exposure|Returns|Income)$/ })).toHaveCount(3)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      expect(seen).toEqual([])
    })
  }
}

/** Letters are wider or narrower on some machines, so the lines do not end at the same words. */
for (const spacing of [0, -0.4, 0.2, 0.4, 0.8]) test(`the price of a fund that comes after its page moves nothing under it, letters ${spacing}px apart`, async ({ page }) => {
  await page.addInitScript((apart) => {
    const add = () => (document.documentElement ? document.documentElement.append(Object.assign(document.createElement('style'), { textContent: `main section * { letter-spacing: ${apart}px !important }` })) : requestAnimationFrame(add))
    if (apart) add()
  }, spacing)
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [360, 780], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/funds/QAFEO/income', { waitUntil: 'commit' })
    const band = page.locator('main section').filter({ has: page.getByRole('navigation', { name: 'Qa Eight Others ETF pages' }) }).first(), content = page.locator('[data-arrival-part="content"]').first()
    await expect(band.getByText('Qa Eight Others ETF').first()).toBeVisible()
    await expect(content).toBeVisible()
    await expect(band.getByText('Close', { exact: false })).toHaveCount(0)
    const before = (await content.boundingBox())!.y
    await expect(band.getByText(/^\$\d+\.\d\d$/)).toBeVisible()
    expect((await content.boundingBox())!.y, `${width} wide`).toBe(before)
  }
})

test('a fund reads the same with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/funds/QAFLC')
  await expect(chapter(page, 'Growth')).toBeVisible()
  await expect(chapter(page, 'Holdings')).toBeVisible()
  await page.goto('/funds/QAFLB/holdings')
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
      await page.goto('/funds/QAFLB')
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
  await page.goto('/funds/QAFLC/holdings')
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
  await page.goto('/funds/QAFLC/holdings')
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
  await page.goto('/funds/QAFLC/holdings')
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
    await page.goto('/funds/QAFOW')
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
    await page.goto('/funds/QAFIS')
    const map = page.getByLabel('Issuers by kind of bond').filter({ visible: true })
    for (const words of ['Qa Treasury', 'Qa Homes', 'Mortgage bonds']) await expect(map.getByText(words, { exact: true }).filter({ visible: true }).first()).toBeVisible()
    await expect(main(page).getByText(/ smaller issuers are drawn with the others\./)).toBeVisible()
    expect(seen).toEqual([])
  })
}

test('a map whose issuers are still being added up is drawn, then drawn by issuer', async ({ page }) => {
  await page.goto('/funds/QAFIP', { waitUntil: 'commit' })
  await expect(page.getByRole('group', { name: 'Bonds by kind' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Issuers by kind of bond' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Bonds by kind' })).toHaveCount(0)
})

test('a fund whose holdings do not come keeps its own page and title', async ({ page }) => {
  await page.goto('/funds/QAFUN/holdings')
  await expect(page).toHaveURL(/\/funds\/QAFUN\/holdings$/)
  await expect(page).toHaveTitle(/^QAFUN Holdings/)
  await expect(main(page).getByText('All holdings didn’t load')).toBeVisible()
  await page.goto('/funds/QAFUN')
  await expect(main(page).getByText('Holdings didn’t load')).toBeVisible()
})

test('a currency the prices are not known in is not said to be shown', async ({ page }) => {
  await page.goto('/funds/QAFOW?currency=EUR')
  await expect(main(page).getByText(/with payouts, in US dollars/).first()).toBeVisible()
  await expect(main(page).getByText(/in euros/)).toHaveCount(0)
  await expect(chapter(page, 'Related funds')).toBeVisible()
  await expect(main(page).getByText('Related funds didn’t load')).toHaveCount(0)
})

test('a fund without prices says so', async ({ page }) => {
  await page.goto('/funds/QAFMI')
  await expect(main(page).getByText('No prices for QAFMI')).toBeVisible()
})

test('a filter counts the holdings that are not listed yet', async ({ page }) => {
  await page.goto('/funds/QAFLC/holdings')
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
  await page.goto('/funds/QAFLC/holdings')
  await find(page, 'Qa Company 1230')
  await page.getByRole('button', { name: 'Search all 1,230' }).click()
  await expect(main(page).getByText('The next rows didn’t load')).toBeVisible()
  broken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('table', { name: 'All holdings' }).getByText('Qa Company 1230')).toBeVisible()
})

test('the price study reads in the reader’s currency, the holdings do not change', async ({ page }) => {
  await page.goto('/funds/QAFLC?currency=EUR')
  await expect(main(page).getByText(/with payouts, in euros/).first()).toBeVisible()
  await expect(page.getByRole('list', { name: 'Key readings' }).getByText(/€/).first()).toBeVisible()
  // The invented list keeps its day, so in time the page calls it old: either word stands before the same day.
  await expect(main(page).getByText(/^(As of|No newer list than) Sep 30, 2026/).first()).toBeVisible()
})

test('a fund whose prices are being checked still shows its holdings', async ({ page }) => {
  await page.goto('/funds/QAFNP')
  await expect(main(page).getByText('QAFNP prices didn’t load')).toBeVisible()
  await expect(main(page).getByText('Qa Company 1', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1)
})

test('a reader over the limit is told once', async ({ page }) => {
  await page.goto('/funds/QAFLM/holdings')
  await expect(main(page).getByText(/in about 4 minutes/)).toHaveCount(1)
})

test('a fund without a list of holdings has the page of a fund, and what its source says of it', async ({ page }) => {
  await page.goto('/funds/QAFNL')
  await expect(chapter(page, 'Growth')).toBeVisible()
  await expect(chapter(page, 'About the fund')).toBeVisible()
  const tabs = page.locator('[data-stock-research-nav]').getByRole('link')
  await expect(tabs).toHaveText(['Overview', 'Holdings', 'Exposure', 'Returns', 'Income'])
  await expect(main(page).getByText('from the fund’s filing')).toHaveCount(0)
  await expect(main(page).getByText(/didn’t load/)).toHaveCount(0)
  await page.goto('/funds/QAFNL/holdings')
  for (const id of ['concentration', 'all', 'overlap']) await expect(page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })).toContainText('Being built')
  await expect(main(page).getByText(/didn’t load/)).toHaveCount(0)
})

test("a company's tab asked of a fund opens the fund", async ({ page }) => {
  await page.goto('/stocks/QAFLC/valuation?currency=EUR')
  await expect(page).toHaveURL(/\/funds\/QAFLC\?currency=EUR$/)
})

test('the search opens the tab a fund has', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox').first().fill('QAFLC holdings')
  await expect(page.getByRole('option').first()).toContainText('Qa Large Companies ETF')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/funds\/QAFLC\/holdings$/)
  await page.goto('/')
  await page.getByRole('combobox').first().fill('QAFLC dividends')
  await expect(page.getByRole('option').first()).toContainText('Qa Large Companies ETF')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/funds\/QAFLC\/income$/)
})

test('a fund that never paid has no Income, and its address opens the fund', async ({ page }) => {
  await page.goto('/funds/QAFOW')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Exposure', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Income', exact: true })).toHaveCount(0)
  await page.goto('/funds/QAFOW/income')
  await expect(page).toHaveURL(/\/funds\/QAFOW$/)
})

test('the row of tabs only ever grows at its end', async ({ page }) => {
  await page.addInitScript(() => {
    const rows: string[] = []
    Object.assign(window, { rows })
    new MutationObserver(() => {
      const now = [...document.querySelectorAll('main nav a, nav a')].map((link) => link.getAttribute('href') ?? '').filter((href) => /^\/funds\/QAF/.test(href)).join(' ')
      if (now && now !== rows.at(-1)) rows.push(now)
    }).observe(document, { childList: true, subtree: true })
  })
  for (const [code, last] of [['QAFNB', 'Income'], ['QAFIS', 'Income'], ['QAFOW', 'Exposure']]) {
    await page.goto(`/funds/${code}`)
    await expect(page.getByRole('navigation').getByRole('link', { name: last, exact: true })).toBeVisible()
    await page.waitForLoadState('load')
    const rows = await page.evaluate(() => (window as unknown as { rows: string[] }).rows)
    expect(rows.length).toBeGreaterThan(0)
    for (const [index, row] of rows.entries()) expect(rows[index + 1] ?? row).toMatch(new RegExp(`^${row}`))
  }
})

test('the line under the reader’s tab follows it when another joins before it', async ({ page }) => {
  await page.goto('/funds/QAFNB/income')
  const row = page.locator('[data-stock-research-nav]'), here = row.locator('[data-active="true"]'), line = row.locator('[data-ready="true"]')
  await expect(row.getByRole('link', { name: 'Exposure', exact: true })).toBeVisible()
  await expect(here).toHaveText('Income')
  await expect(async () => expect(Math.abs((await line.boundingBox())!.x - (await here.boundingBox())!.x)).toBeLessThan(2)).toPass({ timeout: 5_000 })
})

test('figures that end before a payout still to come say so', async ({ page }) => {
  await page.goto('/funds/QAFIS/income')
  await expect(main(page).getByText(/These figures end on Dec 16, 2026, before a payout that is not confirmed yet\./)).toHaveCount(1)
})

for (const [touch, width] of [[false, 1440], [true, 390]] as const) {
  test.describe(touch ? 'the fund’s money by touch' : 'the fund’s money by keyboard', () => {
    test.use({ hasTouch: touch, viewport: { width, height: 900 } })
    /** Chosen by a finger, or by the keyboard alone. */
    const choose = async (page: Page, name: string | RegExp, role: 'button' | 'radio' = 'button') => {
      const control = main(page).getByRole(role, { name }).filter({ visible: true }).first()
      await control.scrollIntoViewIfNeeded()
      if (touch) await control.tap()
      else { await control.focus(); await page.keyboard.press('Enter') }
    }
    test('a country lights what of each $100 goes there', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/funds/QAFLC/exposure')
      const river = page.locator('main [data-river]')
      await expect(river).toHaveAttribute('data-river', /^of:/)
      await expect(async () => {
        if (await river.getAttribute('data-river') !== '') await choose(page, 'Clear')
        await expect(river).toHaveAttribute('data-river', '', { timeout: 500 })
      }).toPass()
      await choose(page, /^Japan,? \$/)
      await expect(river).toHaveAttribute('data-river', 'in:JP')
      await expect(river.getByRole('status')).toContainText('Japan$')
    })
    test('what each did in the worst weeks of the fund, with its links and its earlier ten years', async ({ page }) => {
      const seen = troubles(page)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/funds/QAFLC/exposure')
      const row = main(page).getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Large US companies' }) })
      await expect(row).toContainText('+0.85')
      await expect(row.getByRole('link', { name: 'Large US companies' })).toHaveAttribute('href', '/funds/SPY')
      await expect(row.getByRole('img', { name: /^QAFLC’s 31 worst weeks: −/ })).toBeVisible()
      await expect(row.getByRole('img', { name: /Earlier 10 years: 2007 to 2016 \+0\.93, together/ })).toBeVisible()
      await expect(async () => { await choose(page, '1 year', 'radio'); await expect(row).toContainText('+0.90', { timeout: 500 }) }).toPass()
      expect(seen).toEqual([])
    })
    test('a hundred shares are paid a hundred times one', async ({ page }) => {
      await page.goto('/funds/QAFLC/income')
      const table = main(page).getByRole('table').first()
      await expect(async () => { if (!await table.isVisible()) await main(page).getByText('Table', { exact: true }).first().click(); await expect(table).toBeVisible({ timeout: 500 }) }).toPass()
      await expect(table).toContainText('$2.62')
      await choose(page, '100 shares', 'radio')
      await expect(async () => { if (!await table.isVisible()) await main(page).getByText('Table', { exact: true }).first().click(); await expect(table).toContainText('$262.00', { timeout: 500 }) }).toPass()
    })
  })
}

const costs = (page: Page) => page.locator('main section#cost')
const beside = (page: Page) => costs(page).getByRole('table', { name: /size$/i }).locator('tbody tr')

for (const [touch, width] of [[false, 1440], [true, 390], [true, 320]] as const) {
  test.describe(`cost and size ${touch ? 'by touch' : 'by keyboard'} at ${width} px`, () => {
    test.use({ hasTouch: touch, viewport: { width, height: 844 } })
    const press = async (page: Page, name: string) => {
      const chip = costs(page).getByRole('button', { name, exact: true })
      if (touch) return chip.tap()
      await chip.focus()
      await page.keyboard.press('Enter')
      await expect(chip).toBeFocused()
    }
    test('the funds like it stand there first, and go out and come back', async ({ page }) => {
      const seen = troubles(page)
      await page.goto('/funds/QAFLC')
      await expect(beside(page)).toHaveCount(4)
      await expect(beside(page).first()).toContainText('0.09%')
      await expect(beside(page).first()).toContainText('$41B')
      await expect(beside(page).nth(1)).toContainText('Qa Neighbour 2 ETF')
      await expect(costs(page).getByRole('button', { name: 'Qa Neighbour 3 ETF: Not known' })).toBeVisible()
      await expect(costs(page).getByLabel('Yearly cost of QAFLC').first()).toBeVisible()
      await expect(async () => { if (await beside(page).count() === 4) await press(page, 'QAFXB'); await expect(beside(page)).toHaveCount(3, { timeout: 500 }) }).toPass()
      await expect(beside(page).filter({ hasText: 'Qa Neighbour 2 ETF' })).toHaveCount(0)
      await press(page, 'QAFXB')
      await expect(beside(page)).toHaveCount(4)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      expect(seen).toEqual([])
    })
    test('with none like it the fund stands alone, and any other is found by name', async ({ page }) => {
      await page.goto('/funds/QAFLB')
      await expect(beside(page)).toHaveCount(1)
      await expect(beside(page)).toContainText('0.15%')
      await expect(costs(page).getByRole('button')).toHaveCount(0)
      const search = costs(page).getByRole('searchbox', { name: 'Compare with a fund' })
      await expect(async () => { await search.fill(''); await search.fill('neighbour'); await expect(costs(page).getByRole('status')).toHaveText('6 of 11', { timeout: 500 }) }).toPass()
      // The one without a figure is not among them.
      await search.fill('neighbour 4')
      await expect(costs(page).getByRole('status')).toHaveText('No fund with a known cost or size matches.')
      // Nobody's neighbour, and still found.
      await search.fill('far away')
      await expect(costs(page).getByRole('button', { name: 'QAFZZ Qa Far Away ETF', exact: true })).toHaveAttribute('aria-pressed', 'false')
      await search.fill('etf neighbour 5')
      await press(page, 'QAFXE Qa Neighbour 5 ETF')
      await expect(beside(page)).toHaveCount(2)
      await expect(beside(page).last()).toContainText('0.36%')
      // It keeps a place in the row, to be taken out again.
      await search.fill('')
      await press(page, 'QAFXE')
      await expect(beside(page)).toHaveCount(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    })
  })
}

test('no more than six stand beside a fund: the least like it gives way', async ({ page }) => {
  await page.goto('/funds/QAFLC')
  const search = costs(page).getByRole('searchbox')
  await expect(async () => { await search.fill(''); await search.fill('neighbour'); await expect(costs(page).getByRole('status')).toHaveText('6 of 11', { timeout: 500 }) }).toPass()
  for (const code of ['QAFXE', 'QAFXF', 'QAFXG']) await costs(page).getByRole('button', { name: new RegExp(`^${code} `) }).click()
  await expect(beside(page)).toHaveCount(7)
  await search.fill('neighbour 12')
  await costs(page).getByRole('button', { name: /^QAFXL / }).click()
  await expect(beside(page)).toHaveCount(7)
  await expect(beside(page).nth(1)).toContainText('Qa Neighbour 2 ETF')
  await expect(beside(page).nth(2)).toContainText('Qa Neighbour 1 ETF')
  await expect(beside(page).nth(3)).toContainText('Qa Neighbour 5 ETF')
  await expect(beside(page).last()).toContainText('Qa Neighbour 12 ETF')
})

test('a fund without a cost has its size alone, and one without either has no block', async ({ page }) => {
  await page.goto('/funds/QAFIS')
  await expect(beside(page)).toHaveCount(2)
  await expect(costs(page).getByRole('heading', { name: 'Size', exact: true })).toBeVisible()
  await expect(costs(page).getByRole('columnheader', { name: 'Size', exact: true })).toBeAttached()
  await expect(costs(page).getByRole('columnheader', { name: 'Yearly cost' })).toHaveCount(0)
  // Neither figure, and a backend that does not send them yet: the rest of the page is as it was.
  for (const code of ['QAFIR', 'QAFOW']) {
    const seen = troubles(page)
    await page.goto(`/funds/${code}`)
    await expect(chapter(page, 'Related funds')).toBeVisible()
    await expect(costs(page)).toHaveCount(0)
    await expect(main(page).getByText('Cost and size')).toHaveCount(0)
    expect(seen).toEqual([])
  }
})

test('the reader’s currency changes the size and not the cost', async ({ page }) => {
  await page.goto('/funds/QAFLC?currency=EUR')
  await expect(beside(page).first()).toContainText('€36.9B')
  await expect(beside(page).first()).toContainText('0.09%')
})

test('the reader’s currency changes the money and never the weights', async ({ page }) => {
  await page.goto('/funds/QAFLC/exposure')
  // The drawing comes after the page has its width.
  const drawn = page.locator('main [data-river] [role=group] button')
  await expect(drawn.first()).toBeVisible()
  const before = await drawn.allTextContents()
  await page.goto('/funds/QAFLC/exposure?currency=EUR')
  await expect(main(page).getByText('Weekly moves, with payouts, in euros')).toBeVisible()
  await expect(main(page).getByText('Return in euros, with payouts').first()).toBeVisible()
  expect(before.length).toBeGreaterThan(5)
  await expect(drawn.first()).toBeVisible()
  expect(await drawn.allTextContents()).toEqual(before)
  await page.goto('/funds/QAFLC/income?currency=EUR')
  await expect(main(page).getByText(/^€2\.36$/).first()).toBeVisible()
})

test('prices being checked leave where the money goes on the page', async ({ page }) => {
  await page.goto('/funds/QAFNP/exposure')
  await expect(chapter(page, 'Exposure per $100')).toBeVisible()
  await expect(main(page).getByText('QAFNP prices didn’t load')).toBeVisible()
  await page.goto('/funds/QAFNP/income')
  await expect(main(page).getByText('QAFNP prices didn’t load')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1)
})

/** Each tab with its blocks. Their styles come with the page that the server sends: none is another height once the page's script starts. */
for (const [tab, blocks] of [['', 5], ['/holdings', 2], ['/exposure', 2], ['/income', 1]] as const) test(`every block has its height before the page's script, ${tab || 'the overview'}`, async ({ page }) => {
  test.setTimeout(90_000)
  const tall = async (on: Page) => {
    // One behind another is drawn about once a second.
    await on.bringToFront()
    const heights: Record<string, Record<string, number>> = {}
    for (const [width, letters] of [[390, '0'], [390, '0.4px'], [390, '-0.4px'], [320, '0'], [768, '0'], [1440, '0']] as const) {
      await on.setViewportSize({ width, height: 900 })
      heights[`${width} wide, letters ${letters}`] = await on.evaluate(async ([wide, space]) => {
        document.documentElement.style.setProperty('--qa-letters', String(space))
        if (!document.getElementById('qa-letters')) document.head.append(Object.assign(document.createElement('style'), { id: 'qa-letters', textContent: '* { letter-spacing: var(--qa-letters) !important }' }))
        while (innerWidth !== wide) await new Promise(requestAnimationFrame)
        for (let k = 0; k < 2; k++) await new Promise(requestAnimationFrame)
        return Object.fromEntries([...document.querySelectorAll('main [data-research-chapter]')].filter((block) => block.getClientRects().length).map((block) => [block.getAttribute('data-research-chapter')!, Math.round(block.getBoundingClientRect().height)]))
      }, [width, letters] as const)
    }
    return heights
  }
  // What draws a fund is fetched on its own (components/instruments/tabs/fund.tsx).
  const sent = await page.context().newPage()
  await sent.route(/\/_next\/static\/.*\.js/, (route) => route.abort())
  for (const code of ['QAFLC', 'QAFLB']) {
    for (const on of [sent, page]) { await on.goto(`/funds/${code}${tab}`); await streamed(on) }
    await hydrated(page)
    const before = await tall(sent)
    expect(Object.keys(Object.values(before)[0]).length, `${code}: its blocks`).toBeGreaterThanOrEqual(blocks)
    expect(await tall(page), code).toEqual(before)
  }
})
