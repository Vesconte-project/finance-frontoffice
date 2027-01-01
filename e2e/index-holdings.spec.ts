import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/** What the page of an index has of the fund that follows it (e2e/fixtures/instrument-index-funds.mjs). */

const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const waiting = (page: Page) => page.locator('[data-being-built]')
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const NOT_OFFICIAL = 'This is not the official list of the index.'
async function open(page: Page, path: string) {
  expect((await page.goto(path))!.status(), path).toBe(200)
  await streamed(page)
}
async function countMoves(page: Page) {
  await page.addInitScript(() => {
    const kept = window as unknown as { moved: number }
    kept.moved = 0
    new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
  })
  return () => page.evaluate(() => (window as unknown as { moved: number }).moved)
}

for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`each block says whose shares they are and of which day, fits and stands still, ${width} wide, ${colorScheme}`, async ({ page }) => {
    const wrong: string[] = []
    page.on('pageerror', (error) => wrong.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error') wrong.push(message.text()) })
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    const moved = await countMoves(page)
    await open(page, '/indices/qa-followed')
    const map = chapter(page, 'map')
    await expect(map.getByText('Held by QAFLC on Sep 30, 2026')).toBeVisible()
    await expect(map.getByText(NOT_OFFICIAL)).toBeVisible()
    await expect(map.locator('[data-being-built]')).toHaveCount(0)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    expect(await moved()).toBeLessThan(0.05)

    await open(page, '/indices/qa-followed/members')
    await expect(waiting(page)).toHaveCount(1)
    await expect(page.getByText(/^Held by QAFLC, latest list Sep 30, 2026$/)).toHaveCount(2)
    await expect(page.getByText(/^Held by QAFLC on Sep 30, 2026$/)).toHaveCount(1)
    await expect(page.getByText('Lists of QAFLC on Jun 30, 2026 and Sep 30, 2026')).toBeVisible()
    await expect(page.getByText(NOT_OFFICIAL)).toHaveCount(1)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    await page.waitForTimeout(300)
    expect(await moved()).toBeLessThan(0.05)
    expect(wrong).toEqual([])
  })
}

test('every share is a line of the table: the rest of them come when asked for, and a name is found', async ({ page }) => {
  await open(page, '/indices/qa-followed/members')
  const all = chapter(page, 'all'), table = all.getByRole('table', { name: 'All shares held by QAFLC' })
  await expect(all.getByText('1,230 shares in all · 99.6% of the fund')).toBeVisible()
  await expect(table.getByRole('rowheader', { name: /^Qa Company 1 \(/ })).toHaveCount(2)
  await expect(async () => {
    await all.getByRole('searchbox', { name: 'Find a share' }).fill('')
    await all.getByRole('searchbox', { name: 'Find a share' }).fill('Qa Company 1230')
    await expect(all.getByRole('button', { name: 'Search all 1,230' })).toBeVisible({ timeout: 500 })
  }).toPass()
  const asked = page.waitForResponse((response) => /\/api\/instruments\/index(:|%3A)qa-followed\/members\?/.test(response.url()))
  await all.getByRole('button', { name: 'Search all 1,230' }).click()
  expect((await asked).status()).toBe(200)
  await expect(table.getByRole('rowheader', { name: 'Qa Company 1230' })).toBeVisible()
  await expect(table.getByRole('rowheader')).toHaveCount(1)
})

test('the name of the fund leads to its page, and what is new or gone is read from the keyboard too', async ({ page }) => {
  await open(page, '/indices/qa-followed/members')
  const changes = chapter(page, 'changes')
  await expect(changes.getByRole('table', { name: 'New in the list of QAFLC' }).getByRole('rowheader')).toHaveText(['Qa Company 9', 'Qa Company 20', 'Qa Company 1230'])
  await expect(changes.getByRole('table', { name: 'Gone from the list of QAFLC' }).getByRole('rowheader')).toHaveText(['Qa Left Company', 'Qa Merged Company'])
  const link = changes.getByRole('link', { name: 'QAFLC', exact: true })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/stocks\/QAFLC$/)
})

test('an index without a list, or whose figures do not name their fund, waits as before', async ({ page }) => {
  for (const slug of ['qa-followed-none', 'qa-followed-ended', 'qa-followed-unsaid']) {
    await open(page, `/indices/${slug}/members`)
    await expect(waiting(page), slug).toHaveCount(5)
    await expect(page.locator('main').getByText(/QAFLC|Held by/), slug).toHaveCount(0)
    await open(page, `/indices/${slug}`)
    await expect(chapter(page, 'map').locator('[data-being-built]'), slug).toHaveCount(1)
  }
})

test('a newest filing that does not say what is a share leaves the older lists where they are', async ({ page }) => {
  await open(page, '/indices/qa-followed-turn/members')
  // A list drawn in place of the newest has its own age, in days of today (lib/instruments/fund-reader.ts).
  const old = Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse('2026-06-30') > 366 * 86_400_000
  await expect(page.getByText(`Held by QAFLC, lists to Jun 30, 2026${old ? ', more than 12 months ago' : ''}`, { exact: true })).toHaveCount(2)
  await expect(page.getByText('The filing of Sep 30, 2026 does not say which lines are shares.')).toHaveCount(2)
  await expect(chapter(page, 'concentration').getByText('of QAFLC in its 10 largest shares')).toBeVisible()
  await expect(page.locator('main').getByText('Not in the latest list')).toHaveCount(0)
})

test('an old list, one whose filing does not say what is a share, and lists that do not come say so', async ({ page }) => {
  await open(page, '/indices/qa-followed-old/members')
  await expect(page.getByText('Held by QAOLD on Sep 30, 2024, more than 12 months ago')).toBeVisible()
  await open(page, '/indices/qa-followed-bare/members')
  await expect(page.getByText('The filing of Sep 30, 2026 does not say which lines are shares.')).toHaveCount(4)
  await expect(page.locator('main').getByRole('table')).toHaveCount(0)
  for (const slug of ['qa-followed-down', 'qa-followed-limit']) {
    await open(page, `/indices/${slug}/members`)
    await expect(waiting(page), slug).toHaveCount(1)
    await expect(page.locator('main').getByText(slug.endsWith('limit') ? /4 minutes/ : /load/).first(), slug).toBeVisible()
  }
})

for (const width of [1440, 700, 390, 320]) test(`a list that comes after the page takes the room kept for it, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  const moved = await countMoves(page)
  await page.goto('/indices/qa-followed-late', { waitUntil: 'commit' })
  const map = chapter(page, 'map')
  await expect(map.locator('[data-instrument-panel][aria-busy="true"]')).toBeVisible()
  const tall = async () => (await map.boundingBox())!.height, kept = await tall()
  await expect(map.getByText('Held by QAFLC on Sep 30, 2026')).toBeVisible({ timeout: 15_000 })
  await streamed(page)
  // The tallest one: every sector, and what has none.
  for (const name of ['Communication Services', 'Sector not known']) await expect(map.getByText(name, { exact: true }).filter({ visible: true }).first()).toBeVisible()
  expect(Math.abs(await tall() - kept)).toBeLessThanOrEqual(24)
  expect(await moved()).toBeLessThan(0.05)
  // Without a list the block says that it waits.
  await page.goto('/indices/qa-followed-late-none')
  await expect(map.locator('[data-being-built]')).toHaveCount(1, { timeout: 15_000 })
})
