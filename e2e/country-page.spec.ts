import { expect, test, type Page } from '@playwright/test'
import { countryPoints } from './fixtures/instrument-countries.mjs'

/** The pages of countries on a backend's answers (e2e/fixtures/instrument-countries.mjs). */

const band = (page: Page) => page.locator('[data-instrument-band]')
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
const waiting = (page: Page) => page.locator('[data-being-built]')
const latest = (page: Page) => page.getByRole('list', { name: 'Latest figures' })
const percent = (slug: string, line: string) => `${Number(countryPoints(slug, line).at(-1)!.value).toFixed(1)}%`
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}

const PAGES = ['/countries/qa-north', '/countries/qa-north?figure=policy_rate', '/countries/qa-south', '/countries/qa-south?figure=government_debt', '/countries/qa-isle', '/countries', '/countries?columns=debt&with=qa-north.qa-south.qa-place-1.qa-isle'] as const
for (const width of [1440, 390, 360]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page fits, stands still and says nothing went wrong, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen = troubles(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      const kept = window as unknown as { moved: number }
      kept.moved = 0
      new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
    })
    for (const path of PAGES) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      expect(await waiting(page).count(), path).toBeGreaterThan(0)
      await expect(page.locator('meta[name="robots"][content*="noindex"]'), path).toHaveCount(path === '/countries/qa-isle' ? 1 : 0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      if (path.startsWith('/countries?') || path === '/countries') {
        // Nothing of a panel runs past its padding, nor an option past its control.
        expect(await page.evaluate(() => [...document.querySelectorAll('[data-research-chapter="table"] :is(table, [role="radiogroup"], [role="group"])')].flatMap((node) => {
          const edge = node.getBoundingClientRect().right
          return [...node.querySelectorAll('td, th, li, p, button')].filter((inside) => inside.getBoundingClientRect().right > edge + 1).map((inside) => `${inside.tagName} ${inside.textContent}`)
        })), path).toEqual([])
      }
      await page.waitForTimeout(300)
      expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('a figure of the list is drawn, and the band and the address say it', async ({ page }) => {
  await page.goto('/countries/qa-north')
  await expect(page.getByRole('heading', { name: 'Economic output' })).toBeVisible()
  await expect(band(page).locator('time').first()).toHaveText('2025')
  await latest(page).getByRole('link', { name: /^Inflation/ }).click()
  await expect(page).toHaveURL(/\/countries\/qa-north\?figure=inflation$/)
  await expect(chapter(page, 'study').getByRole('heading', { name: 'Inflation' })).toBeVisible()
  await expect(band(page).locator('[data-instrument-value]')).toContainText(percent('qa-north', 'inflation'))
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
  await expect(latest(page).getByRole('link', { name: /^Inflation/ })).toHaveAttribute('aria-current', 'true')
  await page.goto('/countries/qa-north?figure=government_debt')
  await expect(band(page).locator('time').first()).toHaveText('Q2 2026')
})

test('a tab opened on a figure has it in the band, and one whose figure did not come keeps no empty place', async ({ page }) => {
  const rooms = band(page).locator('[aria-hidden="true"][style*="inline-size"]')
  for (const tab of ['companies', 'calendar']) {
    await page.goto(`/countries/qa-north/${tab}?figure=policy_rate`)
    await expect(band(page).locator('[data-instrument-value]'), tab).toContainText('%')
    await expect(band(page).getByText('Set by the central bank'), tab).toBeVisible()
    await expect(rooms, tab).toHaveCount(0)
  }
  for (const [path, line] of [['/countries/qa-down?figure=policy_rate', 'Country'], ['/countries/qa-limit', 'Country'], ['/yields/qa-limit', 'Government bonds'], ['/economy/qa-down', 'Indicator']] as const) {
    await page.goto(path)
    await expect(band(page).getByText(line, { exact: true }), path).toBeVisible()
    await expect(rooms, path).toHaveCount(0)
    await expect(band(page).locator('[data-instrument-value]'), path).toHaveCount(0)
  }
})

test('a late figure keeps its period, one that is not there says so, and never a zero', async ({ page }) => {
  await page.goto('/countries/qa-south')
  await expect(latest(page).getByRole('link', { name: /^Inflation/ })).toContainText('Q3 2025')
  await page.goto('/countries/qa-south?figure=government_debt')
  await page.goto('/countries/qa-isle')
  await expect(page.getByText('No figures for Qa Isle')).toBeVisible()
  await expect(band(page).locator('[data-being-built-badge]')).toHaveCount(1)
  await expect(chapter(page, 'connected').getByText('QQI')).toBeVisible()
  await page.getByRole('link', { name: 'See all countries' }).click()
  await expect(page).toHaveURL(/\/countries$/)
})

test('columns are asked for one set at a time, and countries compared stay', async ({ page }) => {
  await page.goto('/countries')
  const table = chapter(page, 'table')
  await table.getByRole('button', { name: /^Show all/ }).click()
  await table.getByRole('checkbox', { name: 'Compare Qa North' }).check()
  await table.getByRole('checkbox', { name: 'Compare Qa South' }).check()
  await expect(page).toHaveURL(/\?with=qa-north\.qa-south$/)
  await expect(table.getByRole('group', { name: /^Compared/ })).toContainText('Qa South')
  await expect(table.getByRole('radio', { name: 'Market' })).toBeDisabled()
  await table.getByRole('radio', { name: 'Debt' }).click()
  await expect(table.getByRole('group', { name: /^Compared/ })).toContainText('Government debt, Q2 2026')
  await expect(page).toHaveURL(/\?with=qa-north\.qa-south&columns=debt$/)
  await page.reload()
  await expect(table.getByRole('group', { name: /^Compared/ })).toContainText('Government debt, Q2 2026')
  await expect(table.getByRole('group', { name: /^Compared/ }).getByRole('button', { name: 'No source' }).first()).toBeVisible()
})

test('the list keeps the focus of the reader who presses a figure', async ({ page }) => {
  await page.goto('/countries/qa-north')
  const link = latest(page).getByRole('link', { name: /^Policy rate/ })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(chapter(page, 'study').getByRole('heading', { name: 'Policy rate' })).toBeVisible()
  await expect(link).toBeFocused()
  await expect(link).toHaveAttribute('aria-current', 'true')
})

test('a country compared can be taken out where it is compared', async ({ page }) => {
  await page.goto('/countries?with=qa-north.qa-south.qa-place-1.qa-place-2')
  const table = chapter(page, 'table'), out = (name: string) => table.getByRole('button', { name: `Remove ${name}`, exact: true })
  await expect(table.getByRole('checkbox', { name: 'Compare Qa Place 18', exact: true })).toBeDisabled()
  await out('Qa South').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\?with=qa-north\.qa-place-1\.qa-place-2$/)
  await expect(out('Qa Place 1')).toBeFocused()
  await expect(table.getByRole('checkbox', { name: 'Compare Qa Place 18', exact: true })).toBeEnabled()
  await out('Qa Place 1').click()
  await out('Qa Place 2').click()
  await expect(page).toHaveURL(/\?with=qa-north$/)
  await expect(table.getByRole('group', { name: /^Compared/ })).toHaveCount(0)
})

test('two measures are chosen in the address', async ({ page }) => {
  await page.goto('/countries')
  const pair = chapter(page, 'two-measures')
  await expect(pair.getByRole('group', { name: 'Household debt and Government debt by country' })).toBeVisible()
  await pair.getByRole('combobox', { name: 'Vertical' }).selectOption({ label: 'Growth' })
  await expect(pair.getByRole('group', { name: 'Growth and Government debt by country' })).toBeVisible()
  await expect(page).toHaveURL(/\?y=growth$/)
})

test('a limit, a failure, a refusal and a broken answer keep the page and say what happened', async ({ page }) => {
  await page.goto('/countries/qa-limit')
  await expect(page.getByText(/More pages like this open in about 4 minutes/)).toHaveCount(1)
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  for (const [slug, words] of [['qa-down', 'Qa Down didn’t load'], ['qa-broken', 'Qa Broken didn’t load'], ['qa-refused', 'Qa Refused']]) {
    await page.goto(`/countries/${slug}`)
    await expect(chapter(page, 'study').getByText(words).first(), slug).toBeVisible()
    await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' }).first(), slug).toBeVisible()
  }
  await page.goto('/countries/qa-partial')
  for (const name of ['Latest figures', 'Output by sector', 'Connected to']) await expect(page.getByText(`${name} didn’t load`)).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Economic output' })).toBeVisible()
  expect((await page.goto('/countries/qa-nowhere'))!.status()).toBe(404)
})

test('figures that come after the band are said in it when they come, and one that never comes is said not to', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/countries/qa-slow', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Slow')
  await expect(chapter(page, 'study').locator('[aria-busy="true"]').first()).toBeVisible()
  await expect(band(page).locator('time').first()).toHaveText('2025', { timeout: 15_000 })
  await page.goto('/countries/qa-stuck', { waitUntil: 'commit' })
  await expect(chapter(page, 'study').getByText('Qa Stuck didn’t load').first()).toBeVisible({ timeout: 20_000 })
})

test('without JavaScript the pages have their figures', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage()
  await page.goto('/countries/qa-north')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa North')
  await expect(band(page).locator('time').first()).toHaveText('2025')
  expect((await page.goto('/countries'))!.status()).toBe(200)
  await context.close()
})

test('the search opens a country, and says nothing waits before the page does', async ({ page }) => {
  await page.goto('/yields/qa-land')
  await page.getByRole('combobox').first().fill('qa north')
  const row = page.getByRole('option').filter({ hasText: 'Qa North' }).first()
  await expect(row).not.toContainText('Being built')
  await row.click()
  await expect(page).toHaveURL(/\/countries\/qa-north$/)
})
