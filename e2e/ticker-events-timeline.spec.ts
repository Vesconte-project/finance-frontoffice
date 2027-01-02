import { expect, test, type Page } from './fixtures/test'

/**
 * The Events tab (synthetic QAS fixtures from the backend stub): the next results
 * with what is left until them, events on the price, results drawn against the
 * estimate, and filings with plain names.
 */

const capture = process.env.PLAYWRIGHT_CAPTURE

function trackErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

async function noHorizontalOverflow(page: Page) {
  const { client, scroll } = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(scroll).toBeLessThanOrEqual(client + 1)
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`the events tab reads as a timeline (${viewport.width}px)`, async ({ page }) => {
    const errors = trackErrors(page)
    await page.setViewportSize(viewport)
    await page.goto('/stocks/QAS/events')

    // Next results: a compact card in the timeline's side column, with what is left until its hour.
    await expect(page.locator('#timeline #next-event[data-next-event]')).toBeVisible()
    await expect(page.locator('#next-event')).toContainText(/, 20\d\din (2 days|\d\d hours)[A-Z][a-z]+day · 16:30, New York time · expected day/)
    // Its day changed, and its report has a last one. The reading beside the chart does not say it again.
    const card = page.locator('#next-event'), first = page.locator('[data-timeline-reading]')
    await expect(card.locator('[data-event-change]')).toHaveText(/^The expected day changed\. It was .+, and we have no figure from that day\. We saw the change on .+20\d\d$/)
    await expect(card.locator('[data-event-last-day]')).toHaveText(/^By the rule of the United States, the report for the period that ended on .+ has to be filed by .+ · 7 days left$/)
    await expect(first.locator('[data-event-notes]')).toHaveText('After the close')
    // Where its day was before stays marked while it is open.
    await expect(page.locator('[data-timeline-passed]').filter({ visible: true })).toHaveCount(1)

    // Events on the price, with a reading for the chosen one.
    const timeline = page.locator('[data-event-timeline]')
    await expect(timeline).toBeVisible()
    const plot = timeline.locator(`[data-chart-variant="${viewport.width >= 900 ? 'wide' : 'compact'}"]`)
    await expect(plot.getByRole('button').first()).toBeVisible()
    await expect(page.locator('[data-timeline-reading]')).toBeVisible()

    // Only dividends: every marker left is a dividend.
    await timeline.getByRole('button', { name: /^Ex-dividend date/ }).first().click()
    const kinds = await plot.getByRole('button').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-category')))
    expect(kinds.length).toBeGreaterThan(0)
    expect(new Set(kinds)).toEqual(new Set(['dividends']))

    // A past event says what was reported about it, and results the move that they can have made.
    const reading = page.locator('[data-timeline-reading]')
    const pastMarker = plot.locator('button[data-state="out"]').last()
    await pastMarker.click()
    await expect(pastMarker).toHaveAttribute('aria-pressed', 'true')
    await expect(reading).toHaveText('Ex-dividend dateDividendAug 9, 2026 · ex-dividend date: whoever buys from this day on does not get itAmount per share$0.203FrequencyQuarterly')
    await timeline.getByRole('button', { name: /^Results/ }).first().click()
    await pastMarker.click()
    await expect(reading).toHaveText('ResultsResults for 2026Q3Jul 30, 2026 · 16:30, New York timeAfter the close−10.0% close of Jul 30 to close of Jul 31It was expected on Jul 28, 202620:30 UTC · XNYS · hour given by the source · read on Jul 30, 2026 · day changed 1 timePeriod2026Q3EPS reported2EPS estimate1.8Current report ↗')

    // Results whose day passed without a figure are not among those that happened: they touch no price.
    await plot.locator('button[data-state="due"]').click()
    await expect(reading).toHaveText('ResultsResults for 2026Q4Expected Nov 17, 2026 · we have no figure yetthe source gives no hour')

    // The word on the line of today is whole.
    const word = await plot.getByText('Today', { exact: true }).boundingBox()
    const drawn = await plot.boundingBox()
    expect((word?.x ?? 0) >= (drawn?.x ?? 0) && (word?.x ?? 0) + (word?.width ?? 0) <= (drawn?.x ?? 0) + (drawn?.width ?? 0) + 0.5).toBe(true)

    // One line for each document, though two of them have the same form and title.
    const documents = page.locator('[data-event-documents] li')
    await expect(documents).toHaveCount(5)
    await expect(documents.filter({ hasText: /Quarterly report/ })).toHaveText([/Filed Aug 3/, /Filed May 4/])
    await expect(documents.first()).toHaveText(/Filed Aug 14Notice of a late quarterly report/)
    // The day ends before the name of the document begins.
    expect(await documents.evaluateAll((rows) => rows.filter((row) => {
      const day = document.createRange()
      day.selectNodeContents(row.querySelector('time')!)
      return day.getBoundingClientRect().right > row.querySelector('strong')!.getBoundingClientRect().left
    }).length)).toBe(0)

    // Wide: the reading sits beside the chart, not under it.
    if (viewport.width >= 900) {
      const chart = await plot.boundingBox()
      const reading = await page.locator('[data-timeline-reading]').boundingBox()
      expect(reading?.x ?? 0).toBeGreaterThan((chart?.x ?? 0) + (chart?.width ?? 0) - 1)
    }

    // Results against estimate are drawn.
    await expect(page.locator('[data-earnings-measure="eps"]')).toBeVisible()

    await noHorizontalOverflow(page)
    if (capture) await page.screenshot({ path: `test-results/events-tab-${viewport.width}.png`, fullPage: true })
    expect(errors).toEqual([])
  })
}

test('reduced motion keeps the events tab at rest', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stocks/QAS/events')
  const actual = page.locator('[data-earnings-measure="eps"] [data-chart-variant="wide"] circle').last()
  await expect(actual).toBeAttached()
  // Read until the page settles: the route navigates its frame twice on load,
  // and a node read during the second navigation reports an empty animation name.
  await expect.poll(() => actual.evaluate((node) => getComputedStyle(node).animationName)).toBe('none')
})

test('every reader has the same line of an event, wherever they are', async ({ browser }) => {
  const lines: string[] = []
  for (const timezoneId of ['Asia/Tokyo', 'America/New_York', 'Pacific/Pago_Pago']) {
    const context = await browser.newContext({ timezoneId })
    const page = await context.newPage()
    const errors = trackErrors(page)
    await page.goto('/stocks/QAS/events')
    await expect(page.locator('#next-event time')).toBeVisible()
    // Only what is left moves with the clock.
    lines.push(await page.locator('[data-event-timeline]').evaluate((node) => [...node.querySelectorAll('time, button[aria-label]')].map((item) => `${item.getAttribute('datetime')} ${item.getAttribute('aria-label')} ${item.textContent}`).join('\n')))
    expect(errors).toEqual([])
    await context.close()
  }
  expect(lines[0]).toContain('16:30, New York time')
  expect(new Set(lines).size).toBe(1)
})

test('results that came without an hour say so, and no hour is made up', async ({ page }) => {
  const errors = trackErrors(page)
  await page.goto('/stocks/QASUSP/events')
  await expect(page.locator('[data-event-timeline]')).toBeVisible()
  await page.locator('[data-event-timeline] button[data-category="earnings"]:visible').last().click()
  await expect(page.locator('[data-timeline-reading]')).toHaveText(/^ResultsQASUSP quarterly results \(fixture 8\)Aug 13, 2026 · hour not knownthe source gives no hour$/)
  await expect(page.locator('[data-event-timeline]')).not.toContainText(/\d\d:\d\d|UTC|New York time/)
  expect(errors).toEqual([])
})

for (const width of [1440, 390, 320]) {
  test(`a result whose day is of another source than its figures says which, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/stocks/QAS/events')
    const timeline = page.locator('[data-event-timeline]'), reading = page.locator('[data-timeline-reading]')
    const plot = timeline.locator(`[data-chart-variant="${width >= 900 ? 'wide' : 'compact'}"]`), results = plot.locator('button[data-state="out"]')
    await expect(plot.getByRole('button').first()).toBeVisible()
    await timeline.getByRole('button', { name: /^Results/ }).first().click()
    // The one before the last: its day is of a filing.
    await results.nth(-2).click()
    await expect(reading).toContainText('Results for 2026Q2')
    await expect(reading.locator('[data-timeline-facts] > div').last()).toHaveText('Day fromUS Securities and Exchange Commission (SEC)')
    const out = await reading.evaluate((box) => [...box.querySelectorAll('dt, dd')].filter((one) => one.scrollWidth > one.clientWidth + 1 || one.getBoundingClientRect().right > box.getBoundingClientRect().right + 1).map((one) => one.textContent))
    expect(out).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    // The last one has both of the same source.
    await results.last().click()
    await expect(reading).toContainText('Results for 2026Q3')
    await expect(reading).not.toContainText('Day from')
  })
}
