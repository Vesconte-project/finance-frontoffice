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
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Rate', 'Next release', 'Releases'])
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
  await expect(page.getByRole('slider', { name: 'Rate' })).toHaveAttribute('aria-valuetext', /^Sep 2026/)
  await expect(page.getByRole('heading', { name: 'Releases' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Save date' })).toHaveCount(0)
  // A day nobody offers is today.
  await page.goto('/economy/qa-gap?known=2020-01-01')
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
})

test('a month that was never published says so when it is read', async ({ page }) => {
  await page.goto('/economy/qa-gap')
  const chart = page.getByRole('slider', { name: 'Rate' })
  await expect(chart).toHaveAttribute('aria-valuetext', /^Nov 2026: \S+%/)
  await chart.focus()
  // The first press reads the last month, the second the one before it.
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-valuetext', 'Oct 2026: Oct 2025 was not published')
  await expect(chart.getByText('Oct 2025 was not published')).toBeVisible()
})

test('an address the backend does not know has no page', async ({ page }) => {
  for (const slug of ['qa-unread', 'qa-quiet', 'qa-nobody']) expect((await page.goto(`/economy/${slug}`))!.status(), slug).toBe(404)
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
