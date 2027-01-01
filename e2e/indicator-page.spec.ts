import { expect, test, type Page } from '@playwright/test'

/** The page of an indicator on a backend's answers (e2e/fixtures/instrument-indicators.mjs). */

const table = (page: Page) => page.getByRole('table', { name: 'Published figures by month' })
const band = (page: Page) => page.locator('[data-instrument-band]')

for (const width of [1440, 390]) {
  test(`one release: a whole page without readings or tabs, ${width} wide`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/economy/qa-prices')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Land prices')
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Inflation rate', 'Falls of 20% or more', 'Change by period', 'Next release', 'Releases'])
    await expect(table(page).locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('[data-example]')).toHaveCount(0)
    await expect(page.getByText('Qa Statistics Office')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })
}

test('thirteen releases have their tab, and the overview leads to it', async ({ page }) => {
  await page.goto('/economy/qa-year')
  await expect(table(page).locator('tbody tr')).toHaveCount(3)
  await page.getByRole('link', { name: 'All releases' }).click()
  await expect(page).toHaveURL(/\/economy\/qa-year\/releases$/)
  await expect(table(page).locator('tbody tr')).toHaveCount(13)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test('a past day changes the band, the chart and the table together', async ({ page }) => {
  await page.goto('/economy/qa-gap')
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
  await page.goto('/economy/qa-gap?known=2026-12-08')
  await expect(band(page).locator('time').first()).toHaveText('Sep 2026')
  await expect(page.getByRole('slider', { name: 'Inflation rate' })).toHaveAttribute('aria-valuetext', /^Sep 2026/)
  await expect(page.getByRole('heading', { name: 'Releases' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Save date' })).toHaveCount(0)
})

test('a day in the address is never today in silence', async ({ page }) => {
  // Between two releases: nobody offers it, and it is read all the same.
  await page.goto('/economy/qa-gap?known=2026-12-09')
  await expect(band(page).locator('time').first()).toHaveText('Sep 2026')
  await expect(band(page).getByRole('button', { name: 'As of: Dec 9, 2026' })).toBeVisible()
  // Today's list and today's figures do not load, the past day's do.
  await page.goto('/economy/qa-past?known=2026-12-08')
  await expect(page.getByRole('slider', { name: 'Inflation rate' })).toBeVisible()
  await expect(band(page).getByText('Change in prices over 12 months')).toBeVisible()
  await expect(band(page).locator('time').first()).toHaveText('Oct 2026')
  await expect(page.getByRole('link', { name: 'Save date' })).toHaveCount(0)
  // One the backend does not keep says so, and leads to today.
  await page.goto('/economy/qa-year/releases?known=2020-01-01')
  await expect(page.getByText('No figures kept from Jan 1, 2020')).toHaveCount(1)
  await expect(band(page)).not.toContainText('%')
  await page.getByRole('link', { name: 'See today' }).click()
  await expect(page).toHaveURL(/\/economy\/qa-year\/releases$/)
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
})

test('the day stays when a short list sends the reader to the page, and the first of two holds', async ({ page }) => {
  await page.goto('/economy/qa-prices/releases?known=2026-12-08&known=2026-12-01')
  await expect(page).toHaveURL(/\/economy\/qa-prices\?known=2026-12-08$/)
  await page.goto('/economy/qa-prices?known=2026-12-08&known=today')
  await expect(page.getByRole('slider', { name: 'Inflation rate' })).toHaveAttribute('aria-valuetext', /^Oct 2026/)
  await expect(band(page).locator('time').first()).toHaveText('Oct 2026')
})

test('figures that come after the band are said in it when they come', async ({ page }) => {
  await page.goto('/economy/qa-slow')
  await expect(band(page).locator('[data-instrument-value]')).toHaveText(/%$/)
  await expect(band(page).getByText('Change in prices over 12 months')).toBeVisible()
  // So are the days it can be read on.
  await band(page).getByRole('button', { name: 'As of: Today' }).click()
  await page.getByRole('link', { name: 'Dec 8, 2026' }).click()
  await expect(band(page).locator('time').first()).toHaveText('Oct 2026')
})

test('a past day does not wait for the releases of today', async ({ page }) => {
  // Its list of today takes 7 seconds.
  const from = Date.now()
  await page.goto('/economy/qa-late/releases?known=2026-12-01', { waitUntil: 'commit' })
  await expect(table(page).locator('tbody tr')).toHaveCount(13)
  expect(Date.now() - from).toBeLessThan(6_000)
  // Once that list says that there is no such tab, the reader goes to the page, on the same day.
  await page.goto('/economy/qa-slow/releases?known=2026-12-08', { waitUntil: 'commit' })
  await expect(page).toHaveURL(/\/economy\/qa-slow\?known=2026-12-08$/)
  await expect(page.getByRole('slider', { name: 'Inflation rate' })).toBeVisible()
})

test.describe('a tab that turns out not to be there', () => {
  // Its list of today, which says so, takes 6 seconds.
  const PAGE = '/economy/qa-brief', DAY = '?known=2026-12-08'
  const listed = (page: Page) => page.waitForTimeout(7_500)

  test('takes the reader who stays to the page, and back is where they came from', async ({ page }) => {
    await page.goto('/economy/qa-gap')
    await page.goto(`${PAGE}/releases${DAY}`)
    await expect(page).toHaveURL(new RegExp(`${PAGE}\\${DAY}$`), { timeout: 9_000 })
    await expect(page.getByRole('slider', { name: 'Inflation rate' })).toBeVisible()
    await page.goBack()
    await listed(page)
    await expect(page).toHaveURL(/\/economy\/qa-gap$/)
  })

  for (const [when, address] of [['a past day', `${PAGE}/releases${DAY}`], ['today', `${PAGE}/releases`]]) {
    test(`leaves alone the reader who has left it, on ${when}`, async ({ page }) => {
      await page.goto(address, { waitUntil: 'commit' })
      await page.locator('a[href="/"]:visible').first().click()
      // Another page of the site, which the server may have to build first: 9 s at most were seen, on a busy development server.
      await page.waitForURL(/:\d+\/$/, { waitUntil: 'commit', timeout: 15_000 })
      await listed(page)
      await expect(page).toHaveURL(/:\d+\/$/)
    })
  }

  test('does not undo a choice of today', async ({ page }) => {
    await page.goto(`${PAGE}/releases${DAY}`, { waitUntil: 'commit' })
    // The button is drawn before the page listens to it: pressed until it opens.
    const today = page.getByRole('link', { name: 'Today', exact: true })
    await expect(async () => {
      if (!(await today.isVisible())) await band(page).getByRole('button', { name: 'As of: Dec 8, 2026' }).click({ timeout: 1_000 })
      await expect(today).toBeVisible({ timeout: 500 })
    }).toPass()
    await today.click()
    const seen: string[] = []
    page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) seen.push(frame.url()) })
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`), { timeout: 15_000 })
    await listed(page)
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`))
    expect(seen.filter((url) => url.includes('known'))).toEqual([])
  })
})

test('the rate leads its chapter whatever period is chosen or month is read', async ({ page }) => {
  await page.goto('/economy/qa-prices')
  const chapter = page.locator('[data-research-chapter="study"]').filter({ visible: true }), lead = chapter.locator('[data-lead-stat]')
  const rate = await band(page).locator('[data-instrument-value]').textContent()
  await expect(lead).toContainText(`${rate}Nov 2026`)
  await expect(chapter).toContainText(/The rate (rose|fell) \d\.\d pts since \w{3} \d{4}/)
  await chapter.getByRole('radio', { name: '1Y' }).click()
  await expect(chapter).toContainText(/The rate (rose|fell) \d\.\d pts in 1 year/)
  await chapter.getByRole('slider').press('ArrowLeft')
  await expect(lead).toContainText(`${rate}Nov 2026`)
})

test('on a phone the source ends the tab, and a month takes two lines at most', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/economy/qa-year/releases')
  const top = async (locator: ReturnType<Page['getByText']>) => (await locator.boundingBox())!.y
  expect(await top(page.getByText('Qa Statistics Office'))).toBeGreaterThan(await top(page.getByRole('heading', { name: 'Next release' })))
  for (const row of await table(page).locator('tbody tr').all()) expect((await row.boundingBox())!.height).toBeLessThan(64)
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const row of await table(page).locator('tbody tr').all()) expect((await row.boundingBox())!.height).toBeLessThan(45)
})

test('a month is written on one line beside figures that say what they are', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const known of ['', '?known=2026-12-01']) {
    await page.goto(`/economy/qa-year/releases${known}`)
    await expect(table(page).locator('tbody tr')).toHaveCount(13)
    const lines = await table(page).locator('tbody th').evaluateAll((heads) => heads.map((head) => { const text = document.createRange(); text.selectNodeContents(head); return text.getClientRects().length }))
    expect(lines).toEqual(Array(13).fill(1))
  }
})

test('a month that was never published says so when it is read', async ({ page }) => {
  await page.goto('/economy/qa-gap')
  const chart = page.getByRole('slider', { name: 'Inflation rate' })
  await expect(chart).toHaveAttribute('aria-valuetext', /^Nov 2026: \S+%/)
  await chart.focus()
  // The first press reads the last month, the second the one before it.
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-valuetext', 'Oct 2026: Oct 2025 was not published')
  await expect(chart.getByText('Oct 2025 was not published')).toBeVisible()
})

test('an address the backend does not know has no page', async ({ page }) => {
  expect((await page.goto('/economy/qa-nobody'))!.status()).toBe(404)
  // A tab it does not have leads to the page.
  await page.goto('/economy/qa-prices/releases')
  await expect(page).toHaveURL(/\/economy\/qa-prices$/)
})

test('a limit, a failure and a broken answer keep the page and say what happened', async ({ page }) => {
  await page.goto('/economy/qa-limit')
  await expect(page.getByText(/More pages like this open in about 4 minutes/)).toHaveCount(1)
  await expect(page.locator('main')).not.toContainText(/company/i)
  for (const [slug, name] of [['qa-down', 'Qa Down prices'], ['qa-broken', 'Qa Broken prices']]) {
    await page.goto(`/economy/${slug}`)
    await expect(page.getByText(`${name} didn’t load`)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' }).first()).toBeVisible()
  }
})

test('the search opens an indicator, on its releases when it has the tab', async ({ page }) => {
  for (const [typed, address] of [['qa isles', '/economy/qa-year'], ['qa isles releases', '/economy/qa-year/releases'], ['qa land releases', '/economy/qa-prices']]) {
    await page.goto('/economy/qa-gap')
    const box = page.getByRole('combobox').first()
    await box.fill(typed)
    await page.getByRole('option', { name: /Qa (Isles|Land) prices/ }).first().click()
    await expect(page).toHaveURL(new RegExp(`${address}$`))
  }
})

for (const width of [1440, 360]) {
  test(`a rate that is a level: its words, its releases and its country, ${width} wide`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/economy/qa-jobs')
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Unemployment rate', 'Falls of 20% or more', 'Change by period', 'Next release', 'Latest releases', 'Connected to'])
    await expect(band(page).getByText('Share of the labour force, aged 15 to 70, seasonally adjusted')).toBeVisible()
    await expect(band(page)).toContainText(/pts since Oct 2026/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    // The country says that this rate is of each month: its own list has the one of each year.
    await page.getByRole('list', { name: 'Connected to' }).getByRole('link', { name: 'Qa North' }).press('Enter')
    await expect(page).toHaveURL(/\/countries\/qa-north$/)
    const back = page.getByRole('list', { name: 'Connected to' }).getByRole('listitem').filter({ hasText: 'Has its monthly unemployment rate' })
    await back.getByRole('link', { name: 'Qa Land jobs' }).click()
    await expect(page).toHaveURL(/\/economy\/qa-jobs$/)
    expect(errors).toEqual([])
  })
}

test('figures five seconds late come to the band and the tab, and of many countries it leads to none', async ({ page }) => {
  // The band is as tall without its figures as with them; on a phone the last words of a line longer than usual are one line more.
  for (const [width, more] of [[1440, 0], [360, 20]]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/economy/qa-waits', { waitUntil: 'commit' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Waits jobs')
    await expect(band(page).locator('[data-instrument-value]')).toHaveCount(0)
    const tall = async () => (await band(page).boundingBox())!.height, before = await tall()
    await expect(band(page).locator('[data-instrument-value]')).toHaveText(/%$/, { timeout: 12_000 })
    await expect(band(page).getByRole('button', { name: 'As of: Today' })).toBeVisible()
    expect(Math.abs(await tall() - before), `${width} wide`).toBeLessThanOrEqual(more)
  }
  await expect(band(page).getByText(/^Share of the labour force/)).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Unemployment rate' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Connected to' })).toHaveCount(0)
})

test('the page of the euro area keeps the place of its countries', async ({ page }) => {
  await page.goto('/economy/euro-area-unemployment')
  await expect(page.locator('[data-research-chapter="countries"]').filter({ visible: true })).toContainText(/Unemployment rate by country.*Being built/)
  await page.goto('/economy/us-unemployment')
  await expect(page.locator('[data-research-chapter="countries"]')).toHaveCount(0)
})

for (const width of [1440, 360]) {
  test(`countries side by side: their order, their pages and one of them over the years, ${width} wide`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/economy/qa-union')
    const chapter = page.locator('[data-research-chapter="countries"]').filter({ visible: true }), rows = chapter.getByRole('table', { name: 'Unemployment rate by country' }).getByRole('rowheader')
    await expect(rows).toHaveCount(6, { timeout: 12_000 })
    await expect(rows.last()).toHaveText('Latvia')
    await expect(page.getByRole('heading', { name: 'Connected to' })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await chapter.getByRole('combobox', { name: 'Country' }).selectOption({ label: 'Estonia' })
    await expect(page).toHaveURL(/country=EE/)
    await expect(chapter.getByRole('slider', { name: 'Unemployment rate, Estonia and Qa union' })).toBeVisible()
    await chapter.getByRole('link', { name: 'Qa North' }).click()
    await expect(page).toHaveURL(/\/countries\/qa-north$/)
    expect(errors).toEqual([])
  })
}
