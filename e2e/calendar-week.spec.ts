import { expect, test, type Page } from '@playwright/test'
import { CUT_WEEK, FAILED_WEEK, FULL_WEEK } from './fixtures/calendar.mjs'

/**
 * The public calendar: week and month views for everyone. Runs anonymously against the
 * synthetic calendar served by the fixture backend (e2e/fixtures/calendar.mjs).
 */

const STOCK_EVENT_LINK = /\/stocks\/[A-Za-z0-9.%-]+\/events/g

function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

function monday(offsetWeeks = 0): string {
  const now = new Date()
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12))
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7) + offsetWeeks * 7)
  return date.toISOString().slice(0, 10)
}

async function fits(page: Page, width: number) {
  const calendar = page.getByRole('region', { name: 'Event calendar' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  // The stage clips sideways, so also check that nothing is cut off by it.
  const rightmost = await calendar.evaluate((node) => Math.max(...[...node.querySelectorAll('*')].map((child) => child.getBoundingClientRect().right)))
  expect(rightmost).toBeLessThanOrEqual(width)
}

async function capture(page: Page, name: string) {
  if (!process.env.PLAYWRIGHT_CAPTURE) return
  // A screenshot hides the caret with an inline style; taken before hydration it reads as a mismatch.
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `test-results/calendar-${name}.png`, fullPage: true })
}

test('a computer shows the whole week, and a day opens in place', async ({ page }) => {
  const errors = watchConsole(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  // Next week, so that no day is today and the columns are the same on every run.
  expect((await page.goto(`/calendar?week=${monday(1)}`))?.status()).toBe(200)

  const calendar = page.getByRole('region', { name: 'Event calendar' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^[A-Z][a-z]{2} \d{1,2}.* – .+$/)
  const days = calendar.getByRole('group', { name: 'Days of the week' }).getByRole('button')
  await expect(days).toHaveCount(5)
  for (let index = 0; index < 5; index += 1) await expect(days.nth(index)).toBeVisible()
  await expect(calendar.locator('a[href^="/stocks/"]').first()).toBeVisible()
  await fits(page, 1440)
  await capture(page, 'week-1440')

  // The type narrows the week already here, and the address says so without a request.
  const requests: string[] = []
  page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/calendar')) requests.push(request.url()) })
  await page.getByRole('button', { name: /^Dividends/ }).click()
  await expect(page).toHaveURL(/\/calendar\/dividends\?week=/)
  await expect(calendar.getByText('$0.42').first()).toBeVisible()
  await expect(calendar.getByText('No match').first()).toBeVisible()
  await page.getByRole('button', { name: /^All/ }).click()
  // So does a colour of the key, which is a company's sector.
  await page.getByRole('group', { name: 'Sector' }).getByRole('button', { name: 'Health' }).click()
  await expect(page).toHaveURL(/[?&]sector=health/)
  await expect(calendar.locator('[data-sector]:visible').first()).toHaveAttribute('data-sector', 'health')
  await expect(calendar.locator('a [data-sector="tech"]:visible')).toHaveCount(0)
  await page.getByRole('group', { name: 'Sector' }).getByRole('button', { name: 'Health' }).click()
  await expect(page).not.toHaveURL(/sector=/)
  expect(requests).toEqual([])

  const wednesday = days.nth(2)
  await wednesday.click()
  // With a day open, the key stands under its constellation, once.
  await expect(page.getByRole('group', { name: 'Sector' })).toHaveCount(1)
  await expect(page).toHaveURL(/[?&]day=/)
  await expect(wednesday).toHaveAttribute('aria-pressed', 'true')
  await expect(calendar.getByRole('heading', { level: 2, name: /^Wednesday, / })).toBeVisible()
  await expect(calendar.getByRole('heading', { level: 3, name: 'Over $100B' })).toBeVisible()
  await expect(calendar.getByRole('heading', { level: 3, name: 'Size not known' })).toBeVisible()
  // A circle lights its line and says what is known of it.
  await calendar.locator('svg [data-node]:visible').first().click()
  await expect(calendar.getByText('EPS est. 1.25', { exact: true })).toBeVisible()
  await expect(calendar.getByRole('link', { name: 'Open company' })).toHaveAttribute('href', /^\/stocks\/.+\/events$/)
  await fits(page, 1440)
  await calendar.getByRole('button', { name: 'Back to week' }).click()
  await expect(page).not.toHaveURL(/[?&]day=/)
  expect(errors).toEqual([])
})

for (const width of [320, 375]) {
  test(`a phone shows one day under the strip at ${width}px`, async ({ page }) => {
    const errors = watchConsole(page)
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`/calendar?week=${monday(1)}`)
    const calendar = page.getByRole('region', { name: 'Event calendar' })
    const days = calendar.getByRole('group', { name: 'Days of the week' }).getByRole('button')
    // Friday is one press away, not a scroll through four days.
    const friday = days.nth(4)
    await expect(friday).toBeInViewport()
    await friday.click()
    await expect(friday).toHaveAttribute('aria-pressed', 'true')
    const row = calendar.locator('button[aria-expanded="false"]:visible').first()
    await expect(row).toBeInViewport()
    await row.click()
    await expect(calendar.getByRole('link', { name: 'Open company' })).toBeVisible()
    await fits(page, width)

    await page.getByRole('button', { name: 'Find a company' }).click()
    await page.getByRole('searchbox', { name: 'Find a company' }).fill('zzzz')
    await expect(calendar.getByRole('heading', { name: 'No company matches this week' })).toBeVisible()
    await calendar.getByRole('button', { name: 'Show all', exact: true }).click()
    await expect(friday).toBeVisible()
    await capture(page, `week-${width}`)
    expect(errors).toEqual([])
  })
}

test('a full week keeps its first days', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/calendar?week=${FULL_WEEK}`)
  const days = page.getByRole('group', { name: 'Days of the week' }).getByRole('button')
  // Five days of 160: more than one read returns, so a single read would leave Monday empty.
  await expect(days).toHaveCount(5)
  for (let index = 0; index < 5; index += 1) await expect(days.nth(index)).toHaveAccessibleName(/, 160 events$/)
  await expect(page.getByText('Some events of this week are missing.')).toHaveCount(0)
})

test('a week that failed to load says so, and never that it is empty', async ({ page }) => {
  await page.goto(`/calendar?week=${FAILED_WEEK}`)
  await expect(page.getByRole('heading', { name: 'The calendar didn’t load' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.getByText(/^0$|Nothing scheduled|0 events/)).toHaveCount(0)
  // The next week is still one press away.
  await page.getByRole('link', { name: 'Next week' }).click()
  await expect(page).not.toHaveURL(new RegExp(`week=${FAILED_WEEK}`))
  await expect(page.getByRole('group', { name: 'Days of the week' })).toBeVisible()
})

test('a week read in part never says that nothing matches', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/calendar/earnings?week=${CUT_WEEK}`)
  const calendar = page.getByRole('region', { name: 'Event calendar' })
  await expect(calendar.getByText('Missing this week: Economy and some other events.')).toBeVisible()
  await expect(calendar.getByText('Events missing', { exact: true }).first()).toBeVisible()
  await page.getByRole('group', { name: 'Sector' }).getByRole('button', { name: 'Finance' }).click()
  await expect(page).toHaveURL(/[?&]sector=finance/)
  await expect(calendar.getByText('Events missing', { exact: true })).toHaveCount(5)
  await expect(calendar.getByText(/No match|Nothing matches/)).toHaveCount(0)
})

test('another week and month are public without an account', async ({ page, request }) => {
  const body = await (await request.get(`/calendar?week=${monday(1)}`)).text()
  expect(body.match(STOCK_EVENT_LINK)?.length ?? 0).toBeGreaterThan(0)
  expect(await (await request.get('/calendar?view=month')).text()).toMatch(/aria-label="[^"]+, [1-9][0-9]* events"/)
  for (const path of [`/calendar?week=${monday(1)}`, '/calendar?view=month']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Create free account', exact: true })).toHaveCount(0)
  }
  // Holidays never had a source; the old address opens the calendar.
  await page.goto('/calendar/holidays')
  await expect(page).toHaveURL(/\/calendar$/)
})

for (const width of [320, 1440]) {
  test(`a month fits at ${width}px and a day opens in its week`, async ({ page }) => {
    const errors = watchConsole(page)
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`/calendar?view=month&month=${FULL_WEEK.slice(0, 7)}`)
    const calendar = page.getByRole('region', { name: 'Event calendar' })
    // Weeks of 800 events in it: more than one read returns, so its first days would be lost.
    await expect(calendar.getByRole('link', { name: /^Monday, .*, 160 events$/ })).toBeVisible()
    await fits(page, width)
    await capture(page, `month-${width}`)
    await calendar.getByRole('link', { name: /^Friday, .*, 160 events$/ }).click()
    await expect(page).toHaveURL(new RegExp(`week=${FULL_WEEK}&day=`))
    await expect(calendar.getByRole('button', { name: /^Friday, / })).toHaveAttribute('aria-pressed', 'true')
    expect(errors).toEqual([])
  })
}

test('the keyboard and the browser’s back keep their place', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const week = `/calendar?week=${monday(1)}`
  await page.goto(week)
  const calendar = page.getByRole('region', { name: 'Event calendar' })
  await calendar.getByRole('button', { name: /^Show all \d+$/ }).first().press('Enter')
  await expect(calendar.getByRole('heading', { level: 2, name: /^Wednesday, / })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(calendar.getByRole('button', { name: /^Wednesday, / })).toBeFocused()
  await calendar.getByRole('button', { name: /^Tuesday, / }).click()
  await expect(page).toHaveURL(/[?&]day=/)
  await page.goBack()
  await expect(page).toHaveURL(week)
  await expect(calendar.getByRole('button', { name: /^Tuesday, / })).toBeFocused()
  await expect(calendar.getByRole('button', { name: 'Back to week' })).toHaveCount(0)

  // A header menu open over the day takes the first Escape.
  await calendar.getByRole('button', { name: /^Tuesday, / }).click()
  const menu = page.locator('header button[aria-expanded]:visible').first()
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(page).toHaveURL(/[?&]day=/)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(week)
})

test('a day opened from the month closes to its week, whatever was opened before', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/calendar?view=month&month=${FULL_WEEK.slice(0, 7)}`)
  const calendar = page.getByRole('region', { name: 'Event calendar' })
  const back = calendar.getByRole('button', { name: 'Back to week' })
  await calendar.getByRole('link', { name: /^Friday, .*, 160 events$/ }).click()
  await back.click()
  await expect(page).toHaveURL(`/calendar?week=${FULL_WEEK}`)
  await calendar.getByRole('button', { name: /^Thursday, / }).click()
  await expect(back).toBeVisible()
  // Back over the opened day, then over the week, to the month.
  await page.goBack()
  await expect(back).toHaveCount(0)
  await page.goBack()
  await calendar.getByRole('link', { name: /^Tuesday, .*, 160 events$/ }).click()
  await back.click()
  await expect(page).toHaveURL(`/calendar?week=${FULL_WEEK}`)
})

test('filters that leave nothing say so, never that companies have no dates', async ({ page }) => {
  for (const [from, to] of [
    [`/calendar/macro?sector=health&week=${monday(1)}`, `/calendar?week=${monday(1)}`],
    [`/calendar/macro?sector=health&view=month&month=${monday(1).slice(0, 7)}`, `/calendar?view=month&month=${monday(1).slice(0, 7)}`],
    [`/calendar/earnings?sector=finance&view=month&month=${monday(1).slice(0, 7)}`, `/calendar?view=month&month=${monday(1).slice(0, 7)}`],
  ]) {
    await page.goto(from)
    const calendar = page.getByRole('region', { name: 'Event calendar' })
    await expect(calendar.getByRole('heading', { name: 'Nothing matches these filters' })).toBeVisible()
    await calendar.getByRole('button', { name: 'Show all', exact: true }).click()
    await expect(page).toHaveURL(to)
    await expect(calendar.locator('a').first()).toBeVisible()
  }
})

test('related companies and the watchlist need an account', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/calendar?around=FXA1')
  // Nothing is narrowed or read for a signed-out reader; the page says what opens with an account.
  await expect(page.getByText('Companies related to')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create free account', exact: true })).toHaveAttribute('href', /^\/sign-up\?redirect_url=/)
  await expect(page.getByRole('button', { name: 'Watchlist' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Related to/ })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('the sectors are open to a signed-out reader, in the month too', async ({ page }) => {
  await page.goto('/calendar?view=month&sector=health')
  await expect(page.getByRole('group', { name: 'Sector' }).getByRole('button', { name: 'Health' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Event calendar' }).locator('a[href*="day="]').first()).toBeVisible()
})
