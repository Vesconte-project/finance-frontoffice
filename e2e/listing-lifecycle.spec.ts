import { expect, test, type BrowserContext } from '@playwright/test'
import { hydrated } from './fixtures/hydrated'

// QASUSP and QAPAUSE* are wholly synthetic listings; no production data or identity.
// QAPAUSE's dates move with the clock (e2e/fixtures/ticker-page.mjs, pauseFixtureDates):
// last session two weekdays before the pause, the pause 20 days ago, the review 10 days ahead.

/** Our score stands on the Overview while the companies' figures are closed. */
const withOurScore = (context: BrowserContext, url: string) =>
  context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url }])

const paused = (page: import('@playwright/test').Page) => page.locator('[data-suspended-ticker]')

for (const width of [390, 1366, 1920]) {
  test(`suspended ticker keeps its dated history and no current figures at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto('/stocks/QASUSP')
    const panel = paused(page).locator('[data-prompt-panel]').first()
    await expect(panel.getByRole('heading', { name: 'Current figures under review' })).toBeVisible()
    await expect(panel.locator('[data-prompt-status]')).toHaveText('Paused')
    // English only, no source or internal reason, month-first dates.
    await expect(paused(page)).not.toHaveAttribute('lang', 'pt')
    for (const text of ['Dados', 'fornecedor', 'invalid_source_data', '2026-09-23', '2026-11-12']) {
      await expect(page.locator('main')).not.toContainText(text)
    }
    const timeline = page.locator('[data-pause-timeline]')
    await expect(timeline.locator('[data-event="paused"]')).toContainText('Sep 23, 2026')
    await expect(timeline.locator('[data-event="review"]')).toContainText('Nov 12, 2026')
    // The review has passed while the listing is still paused: today comes after it.
    await expect(timeline.locator('li').last()).toHaveAttribute('data-event', 'today')
    await expect(page.locator('[data-suspended-history]')).toBeVisible()
    await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
    await expect(page.locator('[data-ticker-paused]')).toBeVisible()
    await expect(page.locator('[data-display-currency]')).toHaveCount(0)
    await expect(page.locator('[data-lead-stat]')).toContainText('on Sep 23, 2026')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const line = page.locator('[data-suspended-history] path[pathLength="1"]')
    await expect(line).toHaveCSS('stroke-dashoffset', '0px')
    await expect(page.locator('[data-chart-paused-tail]')).toHaveCount(1)
    await page.screenshot({ path: testInfo.outputPath(`synthetic-suspended-${width}.png`), fullPage: true })
    // Every tab stays open (FV-22): Financials shows its reported years, the header keeps the pause,
    // and nothing on it reads as a current price.
    const nav = page.getByRole('navigation', { name: 'Ticker research' })
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/stocks/QASUSP')
    await expect(nav.locator('[aria-disabled], [data-disabled]')).toHaveCount(0)
    await nav.getByRole('link', { name: 'Financials' }).click()
    await expect(page).toHaveURL(/\/stocks\/QASUSP\/financials$/)
    await expect(nav.getByRole('link', { name: 'Financials' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { name: 'Where each dollar of sales goes' })).toBeVisible()
    await expect(paused(page)).toHaveCount(0)
    await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
    await expect(page.locator('[data-ticker-paused]')).toBeVisible()
    // Events keeps the events that happened until the last session, month first.
    await page.goto('/stocks/QASUSP/events')
    await expect(page.getByRole('heading', { name: 'Events on the price' })).toBeVisible()
    await expect(page.locator('main')).not.toContainText(/\b20\d\d-\d\d-\d\d\b/)
    // The ranking, which reads as current, carries its own date.
    await page.goto('/stocks/QASUSP/rankings')
    await expect(page.locator('[data-ticker-rankings]')).toContainText(/data as of [A-Z][a-z]{2} \d{1,2}, 20\d\d/)
    await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
  })
}

test('a review still ahead hangs from a dashed line; the header names the pause', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAPAUSE')
  const timeline = page.locator('[data-pause-timeline]')
  await expect(timeline.locator('li')).toHaveCount(4)
  await expect(timeline.locator('li').nth(2)).toHaveAttribute('data-event', 'today')
  await expect(timeline.locator('[data-event="review"]')).toHaveAttribute('data-ahead', 'true')
  await expect(page.locator('[data-ticker-paused]')).toContainText(/Paused since [A-Z][a-z]{2} \d{1,2}/)
  // The range control offers shorter ranges only because the history is longer than them.
  const range = page.getByRole('radiogroup', { name: 'Price history range' })
  await expect(range.getByRole('radio')).toHaveText(['1Y', '5Y', 'ALL'])
  await expect(range.getByRole('radio', { name: 'ALL' })).toHaveAttribute('aria-checked', 'true')
  // The dashed zone runs from the last session to today on the axis's time scale: thin at ALL, wider at 1Y.
  const zoneWidth = () => page.locator('[data-chart-paused-tail] rect').evaluate((rect) => rect.getBoundingClientRect().width)
  const atAll = await zoneWidth()
  await range.getByRole('radio', { name: '1Y' }).click()
  await expect.poll(zoneWidth).toBeGreaterThan(atAll * 2)
})

test('a paused phone header keeps the word, not the day', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/stocks/QAPAUSE')
  await expect(page.locator('[data-ticker-paused]')).toHaveText('Paused', { useInnerText: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('a suspended listing whose history fails keeps the pause and offers a retry', async ({ page }) => {
  await page.goto('/stocks/QAPAUSEFAIL')
  await expect(paused(page).getByRole('heading', { name: 'Current figures under review' })).toBeVisible()
  await expect(paused(page).getByRole('heading', { name: 'QAPAUSEFAIL prices didn’t load' })).toBeVisible()
  await expect(paused(page).getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.locator('[data-pause-timeline] [data-event="last-session"] [data-missing-value]')).toBeVisible()
  await expect(page.locator('[data-suspended-history]')).toHaveCount(0)
})

test('a suspended listing with no stored history shows the pause alone', async ({ page }) => {
  await page.goto('/stocks/QAPAUSENONE')
  const panel = paused(page).locator('[data-prompt-panel]').first()
  await expect(panel.getByRole('heading', { name: 'Current figures under review' })).toBeVisible()
  await expect(page.locator('[data-research-chapter="price-history"]')).toHaveCount(0)
  await expect(page.locator('[data-pause-timeline]')).toBeVisible()
  // No stored history: the pause keeps its days, with no last session to mark unknown.
  await expect(page.locator('[data-pause-timeline] [data-event="last-session"]')).toHaveCount(0)
})

// No summary is served for unmodelled tickers: never infer an active lifecycle.
test('missing lifecycle summary does not expose a current ranking', async ({ page }) => {
  await page.goto('/stocks/QAUNKNOWN/rankings')
  await expect(page.getByRole('heading', { name: 'QAUNKNOWN didn’t load' })).toBeVisible()
  await expect(page.locator('[data-ticker-rankings]')).toHaveCount(0)
  await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
  await expect(page.locator('[data-display-currency]')).toHaveCount(0)
})

// QAENDED (registry inactive) and QAREMOVED (removed) are not tracked any more: they are
// not refreshed, and the contract gives no date or reason. History only, dated by its sessions.
const ended = (page: import('@playwright/test').Page) => page.locator('[data-ended-ticker]')

for (const width of [390, 1440]) {
  test(`a listing that is not tracked shows its history up to the last session at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto('/stocks/QAENDED')
    const panel = ended(page).locator('[data-prompt-panel]').first()
    await expect(panel.getByRole('heading', { level: 2, name: 'No longer updated' })).toBeVisible()
    await expect(panel.locator('[data-prompt-status]')).toHaveText('Not tracked')
    await expect(page.getByRole('heading', { level: 1, name: 'Qa Retired Holdings Inc.' })).toBeVisible()
    // Its coverage, month first: first and last session, then today. No source state on screen.
    const timeline = page.locator('[data-pause-timeline]')
    await expect(timeline).toHaveAttribute('aria-label', 'Coverage')
    await expect(timeline.locator('li')).toHaveCount(3)
    await expect(timeline.locator('[data-event="last-session"]')).toContainText('Jul 31, 2026')
    await expect(timeline.locator('[data-event="first-session"]')).toContainText(/[A-Z][a-z]{2} \d{1,2}, 2016/)
    for (const text of ['inactive', '2026-07-31', 'Dados']) await expect(page.locator('main')).not.toContainText(text)
    await expect(page.locator('[data-lead-stat]')).toContainText('on Jul 31, 2026')
    await expect(page.locator('[data-chart-paused-tail]')).toContainText('Not tracked')
    // The header names the state in the price's place; no current price, no other tab opens.
    await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
    await expect(page.locator('[data-ticker-ended]')).toHaveText('Not tracked', { useInnerText: true })
    const nav = page.getByRole('navigation', { name: 'Ticker research' })
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    await expect(nav.locator('[aria-disabled], [data-disabled]')).toHaveCount(0)
    // Financials and Events open, with the history they have; the state stays in the header.
    await page.goto('/stocks/QAENDED/financials')
    await expect(page.getByRole('heading', { name: 'Where each dollar of sales goes' })).toBeVisible()
    await expect(ended(page)).toHaveCount(0)
    await expect(page.locator('[data-ticker-ended]')).toHaveText('Not tracked', { useInnerText: true })
    await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
    await page.goto('/stocks/QAENDED/events')
    await expect(page.getByRole('heading', { name: 'Events on the price' })).toBeVisible()
    await expect(page.locator('[data-ticker-ended]')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('a removed listing with no stored history shows its state and coverage alone', async ({ page }) => {
  await page.goto('/stocks/QAREMOVED')
  await expect(ended(page).getByRole('heading', { name: 'No longer updated' })).toBeVisible()
  await expect(page.locator('[data-research-chapter="price-history"]')).toHaveCount(0)
  // Nothing is stored, so there are no sessions to date: no coverage card of unknowns.
  await expect(page.locator('[data-pause-timeline]')).toHaveCount(0)
  await expect(page.locator('[data-ticker-ended]')).toBeVisible()
})

// QANEW's history starts about four months before its last session (e2e/fixtures/ticker-page.mjs).
test('a newly listed company offers only the ranges its history fills and says when its prices start', async ({ page, context, baseURL }) => {
  await withOurScore(context, baseURL!)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QANEW')
  const range = page.getByRole('radiogroup', { name: 'Chart timeframe' })
  await expect(range.getByRole('radio')).toHaveText(['1D', '5D', '1M', '3M', 'ALL'])
  await expect(range.getByRole('radio', { name: 'ALL', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('[data-chart-facts]')).toContainText(/Prices since\s*[A-Z][a-z]{2} \d{1,2}, 20\d\d/)
  // Absences in our language: a score not built is the missing mark, technicals an inline state.
  await expect(page.locator('[data-overview-grade] [data-missing-value][data-reason="Not scored"]')).toBeVisible()
  for (const text of ['ajustado', 'Unavailable']) await expect(page.locator('main')).not.toContainText(text)
  // The whole history is in the daily year: ALL draws every session, and the technical board has its readings.
  await expect(page.locator('#signals [data-technical-board]')).toBeVisible()
  // An average the bars cannot give is the missing mark in its place; the board says the day of its prices.
  const board = page.locator('#signals [data-technical-board]')
  await expect(board.getByRole('row', { name: /^200 days/ }).locator('[data-missing-value][data-reason="Not calculated"]').first()).toBeVisible()
  await expect(board.locator('[data-technical-date]')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, 20\d\d$/)
  await expect(page.locator('[data-overview-grade]')).not.toContainText(/\bF\b/)
  await expect(page.locator('main')).toContainText('Adjusted for splits and dividends')
})

test('a long history keeps every range and no start date; limited coverage keeps its partial score', async ({ page, context, baseURL }) => {
  await withOurScore(context, baseURL!)
  await page.goto('/stocks/QAPART')
  const range = page.getByRole('radiogroup', { name: 'Chart timeframe' })
  await expect(range.getByRole('radio')).toHaveCount(9)
  await expect(range.getByRole('radio', { name: '1Y', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('[data-chart-facts]')).not.toContainText('Prices since')
  // Limited coverage: the score stands on the dimensions observed, and says how many.
  await expect(page.locator('[data-overview-grade]')).toContainText('2 of 5 dimensions observed')
})

test('a score that could not be read is not known, not unscored', async ({ page, context, baseURL }) => {
  await withOurScore(context, baseURL!)
  // QAS's summary carries no scorecard (the read is unavailable to the page).
  await page.goto('/stocks/QAS')
  await expect(page.locator('[data-overview-grade] [data-missing-value][data-reason="Not known"]')).toBeVisible()
})

test('a short history shows the technical readings it can calculate, or says it cannot', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QANEW')
  const timeframe = page.getByRole('radiogroup', { name: 'Technical timeframe' })
  // Weekly bars: this history is too short for a 30-week average.
  await timeframe.getByRole('radio', { name: '1W', exact: true }).click()
  await expect(page.locator('#signals [data-technical-board]')).toHaveCount(0)
  await expect(page.locator('#signals').getByRole('heading', { name: 'Not enough price history' })).toBeVisible()
  await expect(page.locator('[data-key-readings] [data-missing-value]').first()).toBeVisible()
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`what the server sends late is what the reader keeps, and nothing draws it again, motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    // The start of the sign-in changes what is over every page, and then React may draw again what is still on its way. That is Clerk's.
    await page.route(/\/npm\/@clerk\//, (route) => route.abort())
    await page.addInitScript(() => {
      const boards = '#signals [data-technical-board]', kept = window as unknown as { most: number; sent: WeakSet<Element> }
      kept.most = 0
      kept.sent = new WeakSet()
      new MutationObserver(() => {
        const found = [...document.querySelectorAll<HTMLElement>(boards)]
        kept.most = Math.max(kept.most, found.length)
        for (const board of found) if (board.closest('div[hidden][id^="S:"]')) kept.sent.add(board)
      }).observe(document, { childList: true, subtree: true })
    })
    // Its summary comes after the page is live.
    await page.goto('/stocks/QAWAIT')
    await expect(page.locator('#signals [data-technical-board]').filter({ visible: true }).first()).toBeVisible()
    await expect(page.locator('div[hidden][id^="S:"]')).toHaveCount(0)
    expect(await page.evaluate(() => {
      const { most, sent } = window as unknown as { most: number; sent: WeakSet<Element> }
      return { most, sent: [...document.querySelectorAll('#signals [data-technical-board]')].map((board) => sent.has(board)) }
    })).toEqual({ most: 1, sent: [true] })
  })
}

test('a pressed average or reading draws its history beside what was pressed, and nothing is open before', async ({ page }) => {
  // Playwright scrolls the page itself, which a smooth scroll still under way would undo.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/stocks/QAS')
  const section = page.locator('#signals'), history = section.locator('[data-technical-history]')
  await expect(section.locator('[data-technical-board]')).toBeVisible()
  await expect(section.locator('[data-technical-key][aria-pressed="true"]')).toHaveCount(0)
  await expect(history).toHaveCount(0)
  for (const [key, name] of [['average50', 'Average of 50 days'], ['rsi14', 'RSI, 14 days']] as const) {
    const row = section.locator(`[data-technical-key="${key}"]`)
    await row.click()
    await expect(history.getByRole('heading', { name, exact: true })).toBeInViewport()
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(row).toBeInViewport()
  }
  await history.getByRole('button', { name: 'Close the history' }).click()
  await expect(history).toHaveCount(0)
  await expect(section.locator('[data-technical-key="rsi14"]')).toBeFocused()
})

test('a history that covers nothing leaves the page where it is', async ({ page }) => {
  // With the usual motion: the history rises into its place, and the page does not follow it.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAS')
  const section = page.locator('#signals'), history = section.locator('[data-technical-history]'), row = section.locator('[data-technical-key="average50"]')
  await expect(section.locator('[data-technical-board]')).toBeVisible()
  await row.evaluate((element) => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - 250, behavior: 'instant' }))
  const still = () => page.evaluate(async () => {
    const before = window.scrollY
    await new Promise((done) => setTimeout(done, 250))
    return window.scrollY === before
  })
  await expect.poll(still).toBe(true)
  const before = await page.evaluate(() => window.scrollY)
  // Pressed without Playwright's own scrolling.
  await row.dispatchEvent('click')
  await expect(history).toBeVisible()
  await history.evaluate((element) => Promise.all(element.closest('[data-chapter-dock]')!.getAnimations({ subtree: true }).map((animation) => animation.finished)))
  await expect.poll(still).toBe(true)
  await expect(history).toBeInViewport({ ratio: 1 })
  await expect(row).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(before)
})

test('with a history open the keyboard reaches its chart next, and no row it stops at is under it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAS')
  const section = page.locator('#signals'), history = section.locator('[data-technical-history]'), first = section.locator('[data-technical-key="average10"]')
  // A key pressed before the script of the page is there has nothing that hears it.
  await hydrated(page)
  await first.press('Enter')
  await page.keyboard.press('Tab')
  await expect(history.getByRole('slider')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(first).toBeFocused()
  await page.keyboard.press('Tab')
  const reached: string[] = []
  for (let stop = 0; stop < 40 && reached.at(-1) !== 'cci20'; stop += 1) {
    await page.keyboard.press('Tab')
    // The pixel at the row's name belongs to the row, not to the history over it.
    await expect.poll(() => page.evaluate(() => {
      const row = document.activeElement!, { left, top, height } = row.getBoundingClientRect(), there = document.elementFromPoint(left + 8, top + height / 2)
      return row.contains(there) || !!there?.contains(row)
    })).toBe(true)
    const key = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.technicalKey)
    if (key) reached.push(key)
  }
  expect(reached).toContain('average200')
  expect(reached).toContain('middle26')
  expect(reached).toContain('rsi14')
  await page.keyboard.press('Escape')
  await expect(history).toHaveCount(0)
  await expect(first).toBeFocused()
})

test('a newly listed company expands its chart to the same ranges and the same daily bars', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QANEW')
  await page.getByRole('button', { name: 'Expand chart', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'QANEW', exact: true })
  await expect(dialog).toBeVisible()
  const group = dialog.getByRole('radiogroup', { name: 'Chart range' })
  // Only the ranges the history fills, opening on the overview's range.
  await expect(group.getByRole('radio')).toHaveText(['1M', '3M', 'ALL'])
  await expect(group.getByRole('radio', { name: 'ALL', exact: true })).toHaveAttribute('aria-checked', 'true')
  const chart = dialog.locator('[data-expanded-chart-canvas]')
  await expect(chart).toHaveAttribute('data-price-resolution', 'daily')
  expect(Number(await chart.getAttribute('data-visible-price-count'))).toBeGreaterThan(60)
})

test('a listing reinstated after a long suspension is not read as newly listed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAREINST')
  const range = page.getByRole('radiogroup', { name: 'Chart timeframe' })
  // Its complete history starts years before the daily year: every range stays, and no start date.
  await expect(range.getByRole('radio')).toHaveCount(9)
  await expect(page.locator('[data-chart-facts]')).not.toContainText('Prices since')
})

// A paused or not-tracked listing shows the last session's figures, never "today" (FV-22):
// Valuation says "last session", Financials and Events end on a month-first "Last reported" day,
// and a not-tracked listing's Next earnings is a missing value, not a feature being built.
for (const ticker of ['QASUSP', 'QAENDED']) {
  test(`${ticker} Valuation, Financials and Events read as the last session, not as current`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/stocks/${ticker}/valuation`)
    await expect(page.locator('[data-valuation]')).toBeVisible()
    const valuation = (await page.locator('[data-valuation]').innerText()).toLowerCase()
    expect(valuation).not.toMatch(/\btoday\b|today’s|today's/)
    await expect(page.locator('[data-lead-stat]').first()).toContainText(/P\/E at the last session · [A-Z][a-z]{2} \d{1,2}, 20\d\d/)
    await expect(page.locator('[data-valuation]')).toContainText(/at the last session/)
    expect(await page.locator('main').innerText()).not.toMatch(/\b20\d\d-\d\d-\d\d\b/)
    if (ticker === 'QASUSP') {
      const block = page.locator('#price-assumes')
      await block.getByRole('spinbutton', { name: 'Annual earnings per share growth', exact: true }).fill('10')
      await block.getByRole('spinbutton', { name: 'Future P/E', exact: true }).fill('20')
      await block.getByRole('spinbutton', { name: 'Return you require per year', exact: true }).fill('10')
      await block.getByRole('spinbutton', { name: 'Years from now', exact: true }).fill('5')
      await expect(block).toContainText('Scenario value at the last session · 5 years')
      await expect(block).not.toContainText(/\btoday\b/i)
    }
    for (const tab of ['financials', 'events']) {
      await page.goto(`/stocks/${ticker}/${tab}`)
      await expect(page.locator('[data-last-reported]')).toHaveText(/^Last reported [A-Z][a-z]{2} \d{1,2}, 20\d\d$/)
    }
    if (ticker === 'QAENDED') {
      const next = page.locator('#next-event')
      await expect(next.locator('[data-missing-value]')).toContainText('Not tracked')
      await expect(next.locator('[data-being-built]')).toHaveCount(0)
    }
  })
}
