import { expect, test } from '@playwright/test'

// QASUSP and QAPAUSE* are wholly synthetic listings; no production data or identity.
// QAPAUSE's dates move with the clock (e2e/fixtures/ticker-page.mjs, pauseFixtureDates):
// last session two weekdays before the pause, the pause 20 days ago, the review 10 days ahead.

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
    // An old deep link must not restore a frozen current ranking, and no tab but Overview opens.
    await page.goto('/stocks/QASUSP/rankings')
    await expect(paused(page).getByRole('heading', { name: 'Current figures under review' })).toBeVisible()
    await expect(page.locator('[data-ticker-rankings]')).toHaveCount(0)
    await expect(page.locator('[data-ticker-price]')).toHaveCount(0)
    const nav = page.getByRole('navigation', { name: 'Ticker research' })
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/stocks/QASUSP')
    // Overview is the current page on every tab while paused; the name heads each one.
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1, name: 'Qa Suspended Company' })).toBeVisible()
    const rankings = nav.getByRole('button', { name: 'Rankings' })
    await expect(rankings).toHaveAttribute('aria-disabled', 'true')
    await expect(rankings).toHaveAccessibleDescription('Paused for review')
    await expect(nav.locator('a[href*="/stocks/QASUSP/"]')).toHaveCount(0)
    // The reason shows on a press (touch has no hover) and on keyboard focus, and pressing goes nowhere.
    // aria-disabled, so Playwright's actionability check refuses it; a reader's press still lands.
    await rankings.click({ force: true })
    await expect(page.locator('[data-paused-tip]')).toHaveText('Paused for review')
    await expect(page).toHaveURL(/\/stocks\/QASUSP\/rankings$/)
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-paused-tip]')).toHaveCount(0)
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
    await page.goto('/stocks/QAENDED/financials')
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
    const financials = nav.getByRole('button', { name: 'Financials' })
    await expect(financials).toHaveAccessibleDescription('Not tracked')
    await financials.click({ force: true })
    await expect(page.locator('[data-paused-tip]')).toHaveText('Not tracked')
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
test('a newly listed company offers only the ranges its history fills and says when its prices start', async ({ page }) => {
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
  await expect(page.locator('[data-overview-grade]')).not.toContainText(/\bF\b/)
  await expect(page.locator('main')).toContainText('Adjusted for splits and dividends')
})

test('a long history keeps every range and no start date; limited coverage keeps its partial score', async ({ page }) => {
  await page.goto('/stocks/QAPART')
  const range = page.getByRole('radiogroup', { name: 'Chart timeframe' })
  await expect(range.getByRole('radio')).toHaveCount(9)
  await expect(range.getByRole('radio', { name: '1Y', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('[data-chart-facts]')).not.toContainText('Prices since')
  // Limited coverage: the score stands on the dimensions observed, and says how many.
  await expect(page.locator('[data-overview-grade]')).toContainText('2 of 5 dimensions observed')
})

test('a score that could not be read is not known, not unscored', async ({ page }) => {
  // QAS's summary carries no scorecard (the read is unavailable to the page).
  await page.goto('/stocks/QAS')
  await expect(page.locator('[data-overview-grade] [data-missing-value][data-reason="Not known"]')).toBeVisible()
})
