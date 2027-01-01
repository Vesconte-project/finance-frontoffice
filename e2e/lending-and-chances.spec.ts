import { expect, test, type BrowserContext, type Page } from '@playwright/test'

/**
 * How likely a survey holds each range of a bank's rate, and what banks said of their loans to companies
 * (e2e/fixtures/instrument-probabilities.mjs, instrument-lending.mjs).
 */

const ODDS = '/central-banks/qa-odds', LENDING = '/credit/qa-lending'
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chances = (page: Page) => page.locator('[data-research-chapter="outcomes"]').filter({ visible: true })
/** The list of the dates, and the date written in it. */
const dates = (page: Page) => chances(page).getByRole('combobox', { name: 'Date' })
const written = (page: Page) => dates(page).locator('option:checked')
const door = (page: Page) => page.locator('[data-research-chapter="door"]').filter({ visible: true })
const waits = (page: Page) => page.locator('[data-being-built]')
/** Each page with how many of its blocks wait. */
const PAGES = [[`${ODDS}/path`, 1], [`${ODDS}-newer/path`, 1], [`${ODDS}-first/path`, 4], [`${ODDS}-many/path`, 1], [`${ODDS}-none/path`, 2], [`${LENDING}/refinancing`, 4], [`${LENDING}-one/refinancing`, 4], [`${LENDING}-behind/refinancing`, 4], [`${LENDING}-none/refinancing`, 5]] as const
/** Each answer long after the page: by itself, both of a tab, one with nothing to say and one that fails. */
const LATE = [...['late', 'late-path', 'late-all', 'late-none', 'late-down'].map((way) => `${ODDS}-${way}/path`), ...['late', 'late-none', 'late-down'].map((way) => `${LENDING}-${way}/refinancing`)]
type Watch = { tops: Record<string, number[]>; waited: boolean }
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: BrowserContext | Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})

const WIDTHS = [1440, 1024, 768, 390, 320]

test('the chances and the lending fit at every width, light and dark', async ({ page }) => {
  test.setTimeout(120_000)
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) seen.push(message.text()) })
  await wider(page)
  for (const [path, waiting] of PAGES) {
    expect((await page.goto(path))!.status(), path).toBe(200)
    await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
    await expect(waits(page), path).toHaveCount(waiting)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      // The charts are drawn again for the width they are given.
      await page.waitForTimeout(120)
      for (const colorScheme of ['light', 'dark'] as const) {
        const at = `${path}, ${width} wide, ${colorScheme}`
        await page.emulateMedia({ colorScheme })
        // Nothing in either block is wider than its own panel, the dates of the control among them.
        const { over, out } = await page.evaluate(() => ({
          over: document.documentElement.scrollWidth - window.innerWidth,
          out: [...document.querySelectorAll(':is([data-research-chapter="outcomes"], [data-research-chapter="door"]) [data-instrument-panel]')].flatMap((panel) => {
            const { left, right } = panel.getBoundingClientRect()
            return [...panel.querySelectorAll('p, li, select, [role="radio"], [role="radiogroup"], svg')].filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.left < left - 1 || box.right > right + 1) }).map((node) => node.textContent)
          }),
        }))
        expect(over, at).toBeLessThanOrEqual(0)
        expect(out, at).toEqual([])
      }
    }
  }
  expect(seen).toEqual([])
})

for (const width of WIDTHS) {
  test(`an answer that comes late moves no chapter, whatever it says, ${width} wide`, async ({ context }) => {
    test.setTimeout(90_000)
    await wider(context)
    // The top of every chapter each time it changes, once the fonts are here, and whether something was still on its way by then.
    await context.addInitScript(() => {
      const kept = window as unknown as Watch
      kept.tops = {}
      kept.waited = false
      const look = () => {
        if (document.fonts.status === 'loaded') {
          // A tab that one answer decides has none of its chapters until then.
          if (document.querySelector('[aria-busy="true"]') || (document.querySelector('h1') && !document.querySelector('[data-research-chapter]'))) kept.waited = true
          for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter]')) {
            if (!node.offsetParent) continue
            const top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[node.dataset.researchChapter!] ??= [])
            if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
          }
        }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    const moved: Record<string, unknown> = {}
    await Promise.all(LATE.map(async (path) => {
      const page = await context.newPage()
      await page.setViewportSize({ width, height: 900 })
      // A page slower than the answer shows nothing of what a late one does: it is opened again.
      for (let load = 1; ; load++) {
        await page.goto(path, { waitUntil: 'commit' })
        await expect((path.startsWith(ODDS) ? chances : door)(page), path).toBeVisible({ timeout: 20_000 })
        await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
        await page.waitForTimeout(300)
        const { tops, waited } = await page.evaluate(() => { const { tops, waited } = window as unknown as Watch; return { tops, waited } })
        if (!waited && load < 4) continue
        expect(waited, `${path} was never on the screen before its answer`).toBe(true)
        const away = Object.entries(tops).filter(([, seen]) => seen.length > 1)
        if (away.length) moved[path] = away
        return
      }
    }))
    expect(moved).toEqual({})
  })
}

test('the date chosen changes the ranges, and a meeting that is over is said to be', async ({ page }) => {
  await page.goto(`${ODDS}/path`)
  const block = chances(page), rows = block.getByRole('list', { name: /^Chance of each range of the rate/ }).getByRole('listitem')
  await expect(written(page)).toHaveText('End of 2026')
  await expect(block).toContainText('61% chance of a policy rate of 1.26% to 1.50% at the end of 2026')
  await expect(rows).toHaveCount(7)
  await expect(rows.filter({ hasText: 'Policy rate, 1.50% on Dec 21, 2026' })).toContainText('1.26% to 1.50%')
  await dates(page).selectOption({ label: 'Oct 28, 2026' })
  await expect(written(page)).toHaveText('Oct 28, 2026')
  await expect(block).toContainText('72% chance of a policy rate of 1.01% to 1.25%, asked before the meeting of Oct 28, 2026')
  await expect(block).toContainText('The meeting of Oct 28, 2026 is over.')
  await dates(page).selectOption({ label: 'Longer run' })
  await expect(written(page)).toHaveText('Longer run')
  await expect(block).toContainText('The survey of March 2026 asked in other ranges.')
  await expect(block).not.toContainText('is over')
  await expect(block.locator('[data-before]')).toHaveCount(0)
})

test('the marks stand at their figures, and a chance of zero has no bar that looks like one', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${ODDS}/path`)
    const row = chances(page).getByRole('listitem').filter({ hasText: '1.26% to 1.50%' }), bar = (await row.locator('[data-side]').boundingBox())!, mark = (await row.locator('[data-before]').boundingBox())!
    // 61 now and 21 before, both from the start of the bar.
    expect(Math.abs((mark.x + mark.width / 2 - bar.x) / bar.width - 21 / 61)).toBeLessThan(0.02)
    expect((await chances(page).getByRole('listitem').filter({ hasText: '0.50% or less' }).locator('[data-side]').boundingBox())!.width).toBeLessThan(3)
  }
})

test('on the narrowest phone the largest chance is said in two lines, and every range says what it was', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await wider(page)
  await page.goto(`${ODDS}/path`)
  const said = chances(page).getByText('chance of a policy rate of')
  await expect(said).toBeVisible()
  // Two lines of it are under 60 pixels, and three are over 70.
  expect((await said.boundingBox())!.height).toBeLessThan(60)
  await expect(chances(page).getByRole('listitem').filter({ hasText: '0.50% or less' })).toContainText('0% in September 2026')
})

test('a date chosen before the page answers is the one that is drawn', async ({ page }) => {
  let answer = () => {}
  const scripts = new Promise<void>((resolve) => { answer = resolve })
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => { await scripts; await route.continue() })
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(`${ODDS}-many/path`, { waitUntil: 'commit' })
  await dates(page).selectOption({ label: 'End of 2027' })
  await expect(chances(page)).not.toContainText('at the end of 2027')
  answer()
  await expect(chances(page)).toContainText('at the end of 2027')
  await expect(written(page)).toHaveText('End of 2027')
})

test('a phone can choose every date, however many there are', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(`${ODDS}-many/path`)
  await dates(page).selectOption({ label: 'End of 2027' })
  await expect(written(page)).toHaveText('End of 2027')
  await expect(chances(page)).toContainText('at the end of 2027')
  await page.goto(`${ODDS}/path`)
  expect((await dates(page).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  for (const [name, words] of [['Oct 28, 2026', 'the meeting of Oct 28, 2026'], ['End of 2027', 'at the end of 2027'], ['Longer run', 'in the longer run'], ['End of 2026', 'at the end of 2026']]) {
    await dates(page).selectOption({ label: name })
    await expect(written(page)).toHaveText(name)
    await expect(chances(page).getByText('chance of a policy rate of')).toContainText(words)
  }
})

test('each way of having no chances leaves the place as it was', async ({ page }) => {
  for (const way of ['none', 'soon', 'old', 'down', 'broken']) {
    await page.goto(`${ODDS}-${way}/path`)
    await expect(chances(page).locator('[data-being-built]'), way).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'Expected rate path' }), way).toBeVisible()
  }
})

test('which side of zero is harder stands over and under the line, and the range changes both lines', async ({ page }) => {
  await page.goto(`${LENDING}/refinancing`)
  const block = door(page), chart = block.getByRole('slider'), plot = (await chart.boundingBox())!
  const harder = (await block.getByText('Loans harder to get').boundingBox())!, easier = (await block.getByText('Loans easier to get').boundingBox())!
  expect(harder.y + harder.height).toBeLessThanOrEqual(plot.y + 1)
  expect(easier.y).toBeGreaterThanOrEqual(plot.y + plot.height - 1)
  await expect(chart).toHaveAttribute('aria-valuemax', '146')
  // Half a year of quarters is no range to choose, and the block that waits stands under this one.
  await expect(block.getByRole('radio')).toHaveText(['1Y', '5Y', '10Y', 'All'])
  expect((await block.getByRole('heading', { name: 'New bonds' }).boundingBox())!.y).toBeGreaterThan(easier.y)
  await block.getByRole('radio', { name: '5Y' }).click()
  await expect(chart).toHaveAttribute('aria-valuemax', '20')
  await chart.focus()
  await page.keyboard.press('End')
  await expect(chart).toHaveAttribute('aria-valuetext', 'Q4 2026: Large and mid-size firms 1.7%, Small firms 5.1%')
  await expect(block).toContainText('Q4 2026: More banks tightened, every quarter since Q4 2025')
})

test('all of a stretch without a figure reads as one, also where the next figure is nearer', async ({ page }) => {
  for (const width of [1440, 390, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${LENDING}-one/refinancing`)
    const chart = door(page).getByRole('slider'), blank = door(page).locator('[data-series-gap]')
    await chart.scrollIntoViewIfNeeded()
    await expect(blank).toHaveCount(1)
    const plot = (await door(page).locator('[data-series-chart] [data-chart-variant] svg > rect').last().boundingBox())!
    // From the first quarter drawn to the last one.
    const [first, last] = ['2025-01-01', '2026-10-01'].map((day) => Date.parse(day)), over = (day: string) => page.mouse.move(plot.x + plot.width * (Date.parse(day) - first) / (last - first), plot.y + plot.height / 2)
    for (const day of ['2026-01-05', '2026-02-20', '2026-03-28']) {
      await over(day)
      await expect(chart, `${width} wide, ${day}`).toHaveAttribute('aria-valuetext', 'Q1 2026: Not published')
    }
    await over('2026-04-06')
    await expect(chart).toHaveAttribute('aria-valuetext', /^Q2 2026: /)
  }
})

test('each way of having no lending figures leaves the place as it was', async ({ page }) => {
  for (const way of ['none', 'old', 'down', 'broken']) {
    await page.goto(`${LENDING}-${way}/refinancing`)
    await expect(door(page).locator('[data-being-built]'), way).toHaveCount(2)
  }
})
