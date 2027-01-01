import { expect, test, type Page } from '@playwright/test'
import { BANKS } from './fixtures/instrument-rates.mjs'
import { streamed } from './fixtures/streaming'

/** The lists of events on every kind of page that has one, on a backend's answers (e2e/fixtures/instrument-events.mjs). */

/** With the hidden ones too: to say how many there are, that one is hidden, or what a page without JavaScript was sent. */
const anywhere = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => anywhere(page, id).filter({ visible: true })
const list = (page: Page, name: string) => page.getByRole('table', { name, exact: true }).filter({ visible: true })
const moved = (page: Page) => page.evaluate(() => (window as unknown as { moved: number }).moved)
async function open(page: Page, path: string) {
  await page.goto(path)
  await streamed(page)
}
async function watched(page: Page) {
  await page.addInitScript(() => {
    const kept = window as unknown as { moved: number }
    kept.moved = 0
    new PerformanceObserver((entries) => { for (const entry of entries.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
  })
}

/** Each page with a list, and the names of its lists. */
const PAGES = [
  ['/countries/qa-north', ['Recent changes']], ['/countries/qa-north/calendar', ['Coming events', 'Past events']], ['/countries/qa-south/calendar', ['Coming events', 'Past events']], ['/countries/egypt/calendar', ['Past events']],
  ['/yields/qa-land', ['Events in Dec 2026']], ['/indices/qa-prices', ['Events, next four weeks']], ['/central-banks/qa-union/rate-changes', ['Rate changes of Qa Union Bank']],
] as const
const SIZES = [[1440, 'light'], [1440, 'dark'], [360, 'light'], [360, 'dark'], [320, 'light']] as const
async function fits(page: Page, [width, colorScheme]: typeof SIZES[number], pages: readonly (readonly [path: string, names: readonly string[]])[]) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await page.emulateMedia({ colorScheme })
  await page.setViewportSize({ width, height: 900 })
  await watched(page)
  for (const [path, names] of pages) {
    await open(page, path)
    for (const name of names) {
      await expect(list(page, name), `${path} ${name}`).toBeVisible()
      // The card cuts what is wider than it, so the page never says so.
      expect(await list(page, name).evaluate((table) => table.getBoundingClientRect().width - table.parentElement!.getBoundingClientRect().width), `${path} ${name} is cut`).toBeLessThanOrEqual(0.5)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    expect(await moved(page), `${path} moved`).toBeLessThan(0.05)
  }
  expect(seen).toEqual([])
}
for (const size of SIZES) test(`every list fits its page and moves nothing, ${size[0]} wide, ${size[1]}`, async ({ page }) => {
  test.setTimeout(120_000)
  await fits(page, size, PAGES)
})

test('a day still to come says its hour where the source is, and leads to its indicator', async ({ page }) => {
  await open(page, '/countries/qa-north/calendar')
  await expect(list(page, 'Coming events').getByRole('row').nth(1)).toHaveText('Jan 8, 202708:30, New York timeQa Land unemploymentDec 2026')
  await list(page, 'Coming events').getByRole('link', { name: 'Qa Land inflation' }).first().click()
  await expect(page).toHaveURL(/\/economy\/qa-year$/)
})

test('the rest of a list opens by the keyboard, and a rate change leads to every change of its bank', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, '/countries/qa-south/calendar')
  const rows = list(page, 'Past events').getByRole('row').filter({ visible: true }), before = await rows.count(), more = page.getByRole('region', { name: 'Past events' }).getByRole('button', { name: /^Show all/ })
  await more.focus()
  await page.keyboard.press('Enter')
  expect(await rows.count()).toBeGreaterThan(before)
  const bank = list(page, 'Past events').getByRole('link', { name: 'Qa Union Bank' }).first()
  await bank.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/central-banks\/qa-union\/rate-changes$/)
  await page.getByRole('button', { name: /^Show all/ }).click()
  await expect(list(page, 'Rate changes of Qa Union Bank').getByRole('row').filter({ visible: true })).toHaveCount(BANKS['central-bank:qa-union'].moves.length)
})

test('the events beside the daily changes are those of the month that is chosen', async ({ page }) => {
  await open(page, '/yields/qa-land?month=2026-10')
  await expect(list(page, 'Events in Oct 2026')).toContainText('2.6%2.7% today')
  await open(page, '/yields/qa-land?month=2026-08')
  await expect(chapter(page, 'month')).toContainText('No rate change in Aug 2026. Release dates start on Oct 14, 2026.')
})

for (const width of [1440, 768, 360, 320]) test(`a list that comes long after its page has its room already, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await watched(page)
  // The height of each room in every frame, each time it is another one. A room can come inside another that is drawn, and
  // the one that waits and the one with its answer are two elements: they are one by their class. One that goes has none.
  await page.addInitScript(() => {
    const heights: Record<string, number[]> = {}
    Object.assign(window, { heights })
    const look = () => {
      const now: Record<string, number> = {}, nth: Record<string, number> = {}
      for (const room of document.querySelectorAll('[data-kept]')) {
        const { height } = room.getBoundingClientRect()
        // The copy that is still hidden has no height.
        if (height) now[`${room.className} ${nth[room.className] = (nth[room.className] ?? 0) + 1}`] = height
      }
      for (const room of new Set([...Object.keys(heights), ...Object.keys(now)])) {
        const seen = (heights[room] ??= []), height = now[room] ?? 0
        if (height !== seen.at(-1)) seen.push(height)
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  for (const [path, name] of [['/countries/vietnam', 'Recent changes'], ['/countries/vietnam/calendar', 'Past events'], ['/indices/qa-reward', 'Events, next four weeks']]) {
    await page.goto(path, { waitUntil: 'commit' })
    await expect(page.locator('[data-kept] [aria-busy="true"]').filter({ visible: true }).first(), path).toBeVisible()
    await expect(list(page, name), path).toBeVisible()
    await streamed(page)
    const rooms = Object.entries(await page.evaluate(() => (window as unknown as { heights: Record<string, number[]> }).heights))
    expect(rooms.length, path).toBeGreaterThan(0)
    expect(rooms.filter(([, seen]) => seen.length > 1), `${path} changed a height`).toEqual([])
    expect(await moved(page), path).toBeLessThan(0.05)
  }
})

test('a failure and a limit are said in the block, and a backend without the question has the place that waits', async ({ page }) => {
  await open(page, '/countries/iceland')
  await expect(chapter(page, 'changed')).toContainText('didn’t load')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Iceland')
  // Known as the page was laid out, a failure takes no more room than it needs.
  expect(await page.locator('[style*="--room"]').filter({ visible: true }).evaluate((node) => node.getBoundingClientRect().height)).toBeLessThan(330)
  await open(page, '/countries/iceland/calendar')
  await expect(page.getByText('Events didn’t load').filter({ visible: true })).toHaveCount(1)
  await open(page, '/countries/romania')
  await expect(chapter(page, 'changed').locator('[data-being-built-badge]')).toHaveCount(1)
  await open(page, '/countries/romania/calendar')
  await expect(page.locator('[data-being-built-badge]').first()).toBeVisible()
  await open(page, '/countries/qa-limit/calendar')
  await expect(page.getByText(/in about 4 minutes/).filter({ visible: true })).toHaveCount(1)
})

test('a page that nothing is tied to has no place for events, and a calendar says so', async ({ page }) => {
  // The page keeps the place when the answer is not here as it is laid out, and the first page of a server can be that slow: it is opened again.
  const without = (path: string, id: string) => expect(async () => {
    await open(page, path)
    await expect(anywhere(page, id)).toHaveCount(0, { timeout: 500 })
  }).toPass({ timeout: 20_000 })
  await without('/countries/qa-isle', 'changed')
  await open(page, '/countries/qa-isle/calendar')
  await expect(page.getByText('No scheduled reports or rate changes for Qa Isle.')).toBeVisible()
  await without('/indices/qa-paid', 'due')
})

/* The auctions of bonds come in an answer of their own, and the reader sees one list. The stub answers one page with them, as each test tells it to, so they run one after the other. */

test.describe('the auctions of a government’s bonds', () => {
  test.describe.configure({ mode: 'serial' })
  const BONDS = '/yields/united-states'
  const answered = async (state: string) => { expect((await fetch(`http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}/__qa/auctions?state=${state}`, { method: 'POST' })).ok).toBe(true) }
  test.afterEach(() => answered('here'))

  for (const size of SIZES) test(`their list fits its page and moves nothing, ${size[0]} wide, ${size[1]}`, ({ page }) => fits(page, size, [[BONDS, ['Events in Dec 2026']]]))

  for (const width of [1440, 768, 360]) test(`those that come long after the page move nothing on it, ${width} wide`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 900 })
    await watched(page)
    await page.addInitScript(() => {
      const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
      add()
    })
    await answered('late')
    // The first visit warms the server: only then is the page here long before its auctions.
    await open(page, BONDS)
    await page.goto(BONDS, { waitUntil: 'commit' })
    const month = chapter(page, 'month'), rows = list(page, 'Events in Dec 2026')
    await expect(month.locator('[data-kept="like"] [aria-busy="true"]')).toBeVisible()
    await expect(month.getByRole('heading', { name: '10-year yield, daily change' })).toBeVisible()
    const before = await month.boundingBox()
    await expect(rows).toContainText('10-year bond auction')
    await expect(rows).toContainText('Qa Land')
    await streamed(page)
    expect((await month.boundingBox())!.height).toBe(before!.height)
    await expect(month).toContainText('Policy rate or auction')
    expect(await moved(page)).toBeLessThan(0.05)
    // It keeps the room that it was given, which is that of its own rows and a few lines at most.
    const room = month.locator('[data-kept]'), spare = await room.evaluate((one) => { const card = one.lastElementChild!, end = Math.max(...[...card.children].map((part) => part.getBoundingClientRect().bottom)); return card.getBoundingClientRect().bottom - end })
    expect(spare).toBeLessThan(150)
    // Letters are wider on some machines, and one line that wraps in the list and not in its room moves the page: whatever they are, the rows that came never need more than the room had.
    for (const wide of { 1440: [1440, 1024], 768: [768], 360: [320, 344, 360, 375, 390, 412] }[width]!) {
      await page.setViewportSize({ width: wide, height: 900 })
      const short = await room.evaluate((one) => {
        const letters = document.head.appendChild(document.createElement('style')), card = one.lastElementChild as HTMLElement
        const tall = (display: string) => { card.style.display = display; return one.getBoundingClientRect().height }
        const spaces = Array.from({ length: 121 }, (_, index) => index / 2000).filter((space) => {
          letters.textContent = `* { letter-spacing: ${space}em !important }`
          return tall('none') !== tall('')
        })
        letters.remove()
        return spaces
      })
      expect(short, `${wide} wide`).toEqual([])
    }
    await page.setViewportSize({ width, height: 900 })
    // Opened, the list is as tall as the reader made it, and the chart beside it stays as it was.
    const chart = month.locator('[data-instrument-panel]').filter({ has: page.getByRole('heading', { name: '10-year yield, daily change' }) }), tall = (await chart.boundingBox())!.height
    await month.getByRole('button', { name: /^Show all/ }).click()
    await expect(rows).toContainText('20-year bond auction')
    expect((await chart.boundingBox())!.height).toBe(tall)
  })

  test('too slow or not here, they leave the other events, and are named', async ({ page }) => {
    for (const [state, words] of [['slow', 'Reload the page to see them.'], ['down', 'Reload the page to see them.'], ['limit', 'More pages like this open in about 4 minutes without an account.']]) {
      await answered(state)
      await open(page, BONDS)
      await expect(list(page, 'Events in Dec 2026'), state).toContainText('Qa Land')
      await expect(chapter(page, 'month'), state).toContainText(`Auctions didn’t load. ${words}`)
      await expect(chapter(page, 'month'), state).not.toContainText('rate or auction')
    }
    // Of the bonds of another country nobody asks, however long the answer would take.
    await open(page, '/yields/qa-land')
    await expect(chapter(page, 'month')).not.toContainText(/auction/i)
  })

  test('who bought at one opens by the keyboard under its row', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await open(page, BONDS)
    const rows = list(page, 'Events in Dec 2026'), row = rows.getByRole('row').filter({ hasText: '10-year bond auction' }), ask = row.locator('summary')
    await expect(row).toContainText('$2.64 bid for each $1, usually $2.58')
    await expect(row.getByText('through others')).toBeHidden()
    expect((await ask.boundingBox())!.height).toBeGreaterThanOrEqual(24)
    await ask.focus()
    await page.keyboard.press('Enter')
    await expect(row.getByText('73.4% through others, foreign central banks among them')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })

  test('the next one stands under the chart of the maturity it is of, and only there', async ({ page }) => {
    await open(page, `${BONDS}?maturity=2y`)
    await expect(page.getByText(/^Next: 2-year auction, [A-Z][a-z]{2} \d{1,2}$/).filter({ visible: true })).toHaveCount(1)
    await open(page, `${BONDS}?maturity=10y`)
    await expect(page.getByText('Next:').filter({ visible: true })).toHaveCount(0)
  })
})
