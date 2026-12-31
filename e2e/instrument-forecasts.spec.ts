import { expect, test, type Page } from '@playwright/test'

/** What was expected of an indicator and of a bank's rate, on a backend's answers (e2e/fixtures/instrument-forecasts.mjs). */

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const waiting = (page: Page) => page.locator('[data-being-built]')
const panel = (page: Page, title: string | RegExp) => page.locator('[data-instrument-panel]').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
const tabs = (page: Page) => page.getByRole('navigation').getByRole('link', { name: 'Forecasts', exact: true })
const moved = (page: Page) => page.evaluate(() => (window as unknown as { moved: number }).moved)
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}
const watchMoves = (page: Page) => page.addInitScript(() => {
  const kept = window as unknown as { moved: number }
  kept.moved = 0
  new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
})

/** Each page with how many of its blocks wait. */
const PAGES = [['/economy/qa-jobs/expected', 0], ['/economy/qa-prices/expected', 0], ['/economy/qa-union/expected', 0], ['/economy/qa-gap/expected', 0], ['/central-banks/qa-reserve/path', 2], ['/central-banks/qa-union/path', 2], ['/central-banks/qa-asked/path', 2], ['/central-banks/qa-still/path', 5], ['/central-banks/qa-once/path', 5]] as const
for (const width of [1440, 768, 360, 320]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`the forecasts fit and stand still, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen = troubles(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await watchMoves(page)
    for (const [path, waits] of PAGES) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(waiting(page), path).toHaveCount(waits)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      expect(await overflow(page), path).toBeLessThanOrEqual(0)
      await page.waitForTimeout(300)
      expect(await moved(page), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('the year chosen changes its history alone, and says what followed', async ({ page }) => {
  await page.goto('/economy/qa-jobs/expected')
  const history = page.locator('#forecasts-1 [data-instrument-panel]').nth(1), chart = history.getByRole('slider')
  await expect(chart).toHaveAttribute('aria-label', /: expected for 2025, by edition$/)
  await expect(history).toContainText(/What followed: \d\.\d%, our average of the months, with an early estimate\./)
  await history.getByRole('combobox', { name: 'Year' }).selectOption('2027')
  await expect(chart).toHaveAttribute('aria-label', /: expected for 2027, by edition$/)
  await expect(history).toContainText('2027 has not ended.')
  await page.locator('#forecasts-1').getByRole('combobox', { name: 'Measure' }).selectOption({ label: 'PCE inflation without food and energy' })
  await expect(chart).toHaveAttribute('aria-label', /^PCE inflation without food and energy, fourth quarter to fourth quarter: expected for 2026/)
})

test('fourteen editions are read one by one by keyboard, by touch and in a table, on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/central-banks/qa-reserve/path')
  const history = panel(page, 'Expected rate history'), chart = history.getByRole('slider'), reading = chart.locator('[data-chart-reading]')
  await expect(chart).toHaveAttribute('aria-valuemax', '13')
  await chart.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(reading).toContainText('Dec 2025')
  await page.keyboard.press('ArrowLeft')
  await expect(reading).toContainText('Sep 2025')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Sep 2025: Median \d\.\d%, Central range .* What followed \d\.\d+%$/)
  await page.keyboard.press('Home')
  await expect(reading).toContainText('Sep 2022')
  await page.keyboard.press('Escape')
  await expect(reading).toHaveCount(0)
  const box = (await chart.boundingBox())!
  await page.mouse.click(box.x + 8, box.y + box.height / 2)
  await expect(reading).toContainText('Sep 2022')
  await history.getByText('Table', { exact: true }).click()
  await expect(history.getByRole('row')).toHaveCount(15)
  await expect(history.getByRole('columnheader')).toHaveText(['Edition', 'Median', 'Central range', 'Lowest to highest', 'What followed'])
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('whose they are stands right under the title and before anything else, on a phone too', async ({ page }) => {
  for (const width of [1440, 360, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/economy/qa-prices/expected')
    const title = (await page.getByRole('heading', { name: 'Participants of the committee' }).boundingBox())!, credit = (await page.getByText('Source: Qa Reserve Board, Summary of Projections.').first().boundingBox())!, choice = (await page.getByRole('combobox', { name: 'Measure' }).boundingBox())!
    expect(credit.y - title.y - title.height, String(width)).toBeLessThan(24)
    expect(credit.y, String(width)).toBeLessThan(choice.y + choice.height)
    expect(credit.y + credit.height, String(width)).toBeLessThan(width > 768 ? choice.y + choice.height : choice.y)
    expect(credit.y + credit.height, String(width)).toBeLessThan(800)
  }
})

test('a survey of the rate is chosen by who and by which dates, on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/central-banks/qa-asked/path')
  const now = panel(page, 'Expected rate path'), chart = now.getByRole('slider'), history = panel(page, 'Expected rate history')
  await expect(now).toContainText('Policy rate, end of the year, edition of Dec 2026')
  for (const block of [now, history]) await block.getByRole('combobox', { name: 'Forecast' }).selectOption({ label: 'Survey, by meeting' })
  await expect(now).toContainText('Policy rate, after each meeting, edition of Dec 2026')
  await expect(now).toContainText('Qa Exchange Office: survey of market expectations.')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Longer run: Median \d\.\d%, Middle half of the answers \d\.\d% to \d\.\d%$/)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  await expect(history.getByRole('combobox', { name: 'Meeting' })).toBeVisible()
  await expect(history).toContainText('Older meetings are left out.')
  // It opens on the last meeting whose rate is known.
  await expect(history).toContainText(/What followed: \d\.\d+%, the rate after the meeting of Dec 10, 2026\./)
  await expect(now).toContainText('Meetings held since are left out.')
  await now.getByRole('combobox', { name: 'Forecast' }).selectOption({ label: 'Committee, by year' })
  await expect(now).toContainText('Policy rate, end of the year, edition of Dec 2026')
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('the names under the columns never touch, on the smallest phones too', async ({ page }) => {
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/central-banks/qa-asked/path', '/central-banks/qa-reserve/path', '/economy/qa-jobs/expected']) {
      await page.goto(path)
      await expect(page.locator('svg text[data-column-name]').first()).toBeVisible()
      if (path.includes('qa-asked')) for (const title of ['Expected rate path', 'Expected rate history']) await panel(page, title).getByRole('combobox', { name: 'Forecast' }).selectOption({ label: 'Survey, by meeting' })
      const gaps = await page.locator('svg:has(text[data-column-name])').evaluateAll((all) => all.flatMap((svg) => {
        const boxes = [...svg.querySelectorAll('text[data-column-name]')].map((text) => text.getBoundingClientRect())
        return boxes.flatMap((box, at) => boxes.slice(at + 1).filter((other) => Math.abs(other.top - box.top) < 4).map((other) => Math.max(other.left - box.right, box.left - other.right)))
      }))
      expect(gaps.length, path).toBeGreaterThan(0)
      expect(Math.min(...gaps), `${path} at ${width}`).toBeGreaterThanOrEqual(2)
    }
  }
})

test('past paths open on the last edition whose years all ended, and the slider goes through the others', async ({ page }) => {
  await page.goto('/central-banks/qa-reserve/path')
  const past = panel(page, 'Past paths'), slider = past.locator('input[type="range"]')
  await expect(past).toContainText('Edition, Jun 2023')
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(past).toContainText('Edition, Sep 2023')
  // The table has the edition on show beside the newest one.
  await past.getByText('Table', { exact: true }).click()
  await expect(past.getByRole('row', { name: /^2024 Edition Sep 2023/ })).toBeVisible()
  await expect(past.getByRole('row', { name: /^2027 Newest edition Dec 2026/ })).toBeVisible()
})

test('past paths by meeting go in steps, and stop at a meeting whose rate is not known', async ({ page }) => {
  await page.goto('/central-banks/qa-asked/path')
  const past = panel(page, 'Past paths'), happened = past.locator('[data-happened]')
  // By year each value is joined to the next, as before.
  await expect(happened).toHaveCount(1)
  expect(await happened.getAttribute('d')).toMatch(/^M[^M]*L[^MHV]*$/)
  await past.getByRole('combobox', { name: 'Forecast' }).selectOption({ label: 'Survey, by meeting' })
  await expect(happened).toHaveCount(2)
  for (const line of await happened.all()) expect(await line.getAttribute('d')).toMatch(/^M[\d. ]+(H[\d.]+V[\d.]+)+$/)
  // Nothing is drawn from the day of the unknown one to the next, and the rate before it holds until that day.
  const [first, next] = await happened.evaluateAll((lines) => lines.map((line) => { const { x, width } = (line as SVGPathElement).getBBox(); return [x, x + width] }))
  expect(next[0]).toBeGreaterThan(first[1] + 2)
  expect(await past.locator('g[class*="expected"][data-order="0"] path').getAttribute('d')).toMatch(/^M[\d. ]+(H[\d.]+V[\d.]+)+$/)
})

for (const width of [1440, 360]) test(`days after a meeting the rate before it holds until that day, and is not read as the one it left, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/central-banks/qa-met/path')
  const past = panel(page, 'Past paths'), chart = past.getByRole('slider', { name: /^Past paths/ })
  await expect(chart).toHaveAttribute('aria-valuetext', /^Oct 29, 2026: What followed \d/)
  await expect(past.locator('svg text').filter({ hasText: 'Dec 10, 2026' })).toHaveCount(1)
  const [line, divide] = await Promise.all([past.locator('[data-happened]').last(), past.locator('line[class*="divide"]')].map((one) => one.evaluate((drawn) => { const { x, width: wide } = (drawn as SVGGraphicsElement).getBBox(); return x + wide })))
  expect(Math.abs(line - divide)).toBeLessThan(0.2)
  await chart.focus()
  // The first key opens the reading where the chart rests.
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Dec 10, 2026: What followed Not known, Newest edition \d/)
  await past.getByText('Table', { exact: true }).click()
  await expect(past.getByRole('row', { name: /^Oct 29, 2026 What followed/ })).toBeVisible()
  await expect(past.getByRole('row', { name: /^Dec 10, 2026 What followed Happened Not known/ })).toHaveCount(1)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

for (const width of [1440, 360]) test(`a pointer on past paths by meeting reads the step under it, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/central-banks/qa-asked/path')
  const past = panel(page, 'Past paths'), chart = past.getByRole('slider', { name: /^Past paths/ }), text = () => chart.getAttribute('aria-valuetext')
  await past.getByRole('combobox', { name: 'Forecast' }).selectOption({ label: 'Survey, by meeting' })
  await expect(past.locator('[data-happened]')).toHaveCount(2)
  await chart.scrollIntoViewIfNeeded()
  const frame = (await chart.locator('svg').first().boundingBox())!, ends = await past.locator('[data-happened]').evaluateAll((lines) => lines.map((line) => { const { x, width: wide } = (line as SVGPathElement).getBBox(); return [x, x + wide] }))
  const at = (x: number) => page.mouse.move(frame.x + x, frame.y + frame.height / 2)
  // Nearer to the unknown meeting than to January it is still the rate of January.
  await at(ends[0][1] - 6)
  await expect.poll(text).toMatch(/^Jan 29, 2026: What followed \d/)
  // From that day to the next one nobody knows the rate, up to its end.
  for (const x of [ends[0][1] - 3, ends[0][1] + 3, ends[1][0] - 6]) { await at(x); await expect.poll(text, String(x)).toMatch(/^Mar 19, 2026: What followed Not known/) }
  // On a dot it is that one, on both of its sides, and at the right edge the last date.
  for (const x of [ends[1][0] - 3, ends[1][0] + 3]) { await at(x); await expect.poll(text, String(x)).toMatch(/^Apr 30, 2026: What followed \d/) }
  const area = (await chart.locator('svg > rect').last().boundingBox())!
  await page.mouse.move(area.x + area.width - 1, area.y + area.height / 2)
  await expect.poll(text).toMatch(/^Dec 10, 2027: Newest edition \d/)
  // The edition being read lies over what followed, and what followed over the other editions.
  const order = await chart.locator('svg').first().evaluate((svg) => [...svg.querySelectorAll('path')].flatMap((path) => { const of = path.closest('g[class]')?.getAttribute('class') ?? ''; return path.hasAttribute('data-happened') ? ['happened'] : /past/.test(of) ? ['edition'] : /faint/.test(of) ? ['others'] : /expected/.test(of) ? ['newest'] : [] }))
  expect(order.filter((one, place) => one !== order[place - 1])).toEqual(['others', 'happened', 'edition', 'newest'])
})

test('a tab stands where there are forecasts and nowhere else', async ({ page }) => {
  // One of these pages is late on purpose.
  test.setTimeout(60_000)
  await page.goto('/economy/qa-jobs')
  await expect(tabs(page).first()).toBeVisible()
  await tabs(page).first().click()
  await expect(page).toHaveURL(/\/economy\/qa-jobs\/expected$/)
  await expect(page.getByRole('heading', { name: 'Qa Reserve Board: participants of the committee' })).toBeVisible()
  for (const slug of ['qa-past', 'qa-brief']) {
    await page.goto(`/economy/${slug}`)
    await expect(page.locator('[data-instrument-band]')).toBeVisible()
    await expect(tabs(page)).toHaveCount(0)
  }
  await page.goto('/economy/qa-brief/expected')
  await expect(page).toHaveURL(/\/economy\/qa-brief$/)
})

test('each way the answer can fail is said in its place', async ({ page }) => {
  await page.goto('/central-banks/qa-limit/path')
  await expect(page.getByText(/in about 4 minutes/)).toHaveCount(1)
  await page.goto('/central-banks/qa-down/path')
  await expect(page.getByRole('button', { name: /try again|retry/i })).toHaveCount(3)
  await page.goto('/central-banks/qa-stuck/path')
  await expect(waiting(page)).toHaveCount(5)
  await page.goto('/economy/qa-year/expected?known=2025-12-31')
  await expect(page.getByText('None of these forecasts was known on Dec 31, 2025.')).toBeVisible()
  await page.goto('/economy/qa-jobs/expected?known=2024-10-01')
  await expect(page.getByRole('heading', { name: 'Expected in Sep 2024' })).toBeVisible()
})

for (const width of [1440, 360]) {
  test(`an answer five seconds late moves nothing, ${width} wide`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height: 900 })
    await watchMoves(page)
    for (const [path, title] of [['/central-banks/qa-late/path', 'Expected rate path'], ['/economy/qa-waits/expected?known=2026-12-20', 'Qa Reserve Board: participants of the committee']] as const) {
      await page.goto(path, { waitUntil: 'commit' })
      await expect(page.locator('[data-instrument-panel][aria-busy="true"]').first()).toBeVisible()
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible({ timeout: 15_000 })
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
      await page.waitForTimeout(400)
      expect(await moved(page), path).toBeLessThan(0.05)
    }
  })
}
