import { expect, test, type Page } from '@playwright/test'
import { impliedOn, yieldOn } from './fixtures/instrument-rates.mjs'
import { DRAWN, heightOf } from './fixtures/late-room'

/** The pages of government bonds and central banks on a backend's answers (e2e/fixtures/instrument-rates.mjs). */

const band = (page: Page) => page.locator('[data-instrument-band]')
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
/** With the hidden ones too: to say how many there are, that one is hidden, or what a page without JavaScript was sent. */
const anywhere = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => anywhere(page, id).filter({ visible: true })
const waiting = (page: Page) => page.locator('[data-being-built]')
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}
const land = (line: string, date: string) => `${yieldOn('yields:qa-land', line, date)!.toFixed(2)}%`

/** Each page with how many of its blocks wait. */
const PAGES = [['/yields/qa-land', 0], ['/yields/qa-land/curve', 0], ['/yields/united-states/stocks', 2], ['/yields/qa-land/stocks', 3], ['/yields/qa-coast', 6], ['/yields/qa-older', 6], ['/yields/qa-coast/curve', 2], ['/central-banks/qa-reserve', 2], ['/central-banks/qa-union', 5], ['/central-banks/qa-union/rate-changes', 0], ['/central-banks/qa-still', 4], ['/central-banks/qa-once', 6], ['/central-banks/qa-calm', 5]] as const
for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page fits, stands still and has its figures, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen = troubles(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      const kept = window as unknown as { moved: number }
      kept.moved = 0
      new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
    })
    for (const [path, waits] of PAGES) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(waiting(page), path).toHaveCount(waits)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      await expect(page.locator('meta[name="robots"][content*="noindex"]'), path).toHaveCount(0)
      await expect(band(page).locator('[data-being-built-badge]'), path).toHaveCount(0)
      expect(await overflow(page), path).toBeLessThanOrEqual(0)
      await page.waitForTimeout(300)
      expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('the maturity in the address changes the band and every block, on each tab', async ({ page }) => {
  await page.goto('/yields/qa-land')
  await expect(band(page).locator('[data-instrument-value]')).toContainText(land('10y', '2026-12-22'))
  await band(page).getByRole('button', { name: 'Maturity: 10-year' }).click()
  await page.getByRole('link', { name: '2-year', exact: true }).click()
  await page.waitForURL(/\/yields\/qa-land\?maturity=2y$/, DRAWN)
  await expect(band(page).locator('[data-instrument-value]')).toContainText(land('2y', '2026-12-22'))
  await expect(page.getByRole('heading', { name: '2-year yield', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: '2-year yield, daily change' })).toBeVisible()
  await page.getByRole('link', { name: 'Curve', exact: true }).first().click()
  await page.waitForURL(/\/yields\/qa-land\/curve\?maturity=2y$/, DRAWN)
  await expect(band(page).locator('[data-instrument-value]')).toContainText(land('2y', '2026-12-22'))
})

test('the yields by country open short on a phone, with the page’s own marked, and each name opens its country', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/yields/qa-land')
  const list = chapter(page, 'countries').getByRole('list', { name: '10-year yield by country' }), rows = list.getByRole('listitem')
  await expect(rows).toHaveCount(7)
  await expect(list.locator('[aria-current="true"]')).toHaveText(/^Qa North3\.81%$/)
  await expect(rows.last()).toHaveText(/^Qa Place 7Aug 20263\.77%$/)
  await chapter(page, 'countries').getByRole('button', { name: 'Show all 19' }).click()
  await expect(rows).toHaveCount(19)
  await rows.first().getByRole('link').click()
  await expect(page).toHaveURL(/\/countries\/qa-place-4$/)
})

const gapPlace = (page: Page) => chapter(page, 'countries').locator('[data-instrument-panel]').filter({ hasText: 'yield, points' }).filter({ visible: true })
const against = (page: Page) => page.getByRole('combobox', { name: 'Country' })

test('another country takes the place of the gap, in the address too, and only the chosen one is asked for', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { if (request.url().includes('/yield-gap')) asked.push(new URL(request.url()).searchParams.get('against')!) })
  await page.goto('/yields/qa-land')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Gap to the euro area')
  await against(page).selectOption('iceland')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa North minus Qa Iceland')
  await expect(gapPlace(page)).toContainText('Above zero, the first country pays more.')
  await expect(page).toHaveURL(/\?gap=iceland$/)
  await against(page).selectOption('euro-area')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Gap to the euro area')
  await expect(page).not.toHaveURL(/gap=/)
  await against(page).selectOption('iceland')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa North minus Qa Iceland')
  expect(asked).toEqual(['country:iceland'])
  await page.goto('/yields/qa-land?gap=qa-place-1')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa North minus Qa Place 1')
  await expect(against(page)).toHaveValue('qa-place-1')
})

for (const width of [1440, 360]) test(`a gap that is late, cannot be drawn or fails moves nothing, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/yields/qa-land?gap=iceland')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa North minus Qa Iceland')
  const height = await chapter(page, 'countries').evaluate((place) => place.getBoundingClientRect().height)
  const stands = async (what: string) => expect(Math.abs(await chapter(page, 'countries').evaluate((place) => place.getBoundingClientRect().height) - height), what).toBeLessThanOrEqual(1)
  await against(page).selectOption('qa-place-5')
  await expect(chapter(page, 'countries').locator('[aria-busy="true"]')).toHaveCount(1)
  await expect(gapPlace(page).getByRole('heading'), 'the one that is drawn keeps its name').toHaveText('Qa North minus Qa Iceland')
  await stands('while it is read')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa North minus Qa Place 5')
  await stands('late')
  for (const [key, said] of [['qa-place-7', 'Too few shared months'], ['romania', 'in about 4 minutes'], ['qa-place-4', 'Qa North minus Qa Place 4 didn’t load']]) {
    await against(page).selectOption(key)
    await expect(gapPlace(page), key).toContainText(said)
    await stands(key)
    expect(await overflow(page), key).toBeLessThanOrEqual(0)
  }
  const again = page.waitForRequest((request) => request.url().includes('qa-place-4'))
  await gapPlace(page).getByRole('button', { name: 'Try again' }).click()
  await again
  await expect(gapPlace(page)).toContainText('didn’t load')
})

test('the choice of a country keeps the focus of the keyboard, and what then stands is said', async ({ page }) => {
  await page.goto('/yields/qa-land')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Gap to the euro area')
  const said = chapter(page, 'countries').getByRole('status').filter({ hasText: /minus|Gap to/ })
  await expect(said, 'nothing as the page opens').toHaveCount(0)
  // The list is disabled until the page answers to the reader, and a disabled one takes no focus.
  await expect(against(page)).toBeEnabled()
  await against(page).focus()
  for (const [key, title] of [['iceland', 'Qa North minus Qa Iceland'], ['euro-area', 'Gap to the euro area'], ['qa-place-7', 'Qa North minus Qa Place 7']]) {
    await against(page).selectOption(key)
    await expect(gapPlace(page).getByRole('heading')).toHaveText(title)
    await expect(against(page), key).toBeFocused()
    await expect(said).toContainText(title)
  }
  await expect(said).toContainText('Too few shared months')
  await against(page).selectOption('qa-place-5')
  await expect(chapter(page, 'countries').locator('[aria-busy="true"]')).toHaveCount(1)
  await expect(chapter(page, 'countries').locator('[aria-busy="true"] select, [aria-busy="true"] [role="status"]')).toHaveCount(0)
})

test('a country held back by the limit is asked for again when it is chosen again', async ({ page }) => {
  let asked = 0
  page.on('request', (request) => { if (request.url().includes('romania')) asked += 1 })
  await page.goto('/yields/qa-land')
  for (const times of [1, 2]) {
    await against(page).selectOption('romania')
    await expect(gapPlace(page)).toContainText('in about 4 minutes')
    await expect.poll(() => asked).toBe(times)
    await against(page).selectOption('iceland')
    await expect(gapPlace(page).getByRole('heading').first()).toHaveText('Qa North minus Qa Iceland')
  }
})

for (const width of [1440, 360]) test(`the gap to the euro area is drawn before the countries come, and they move nothing, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/yields/qa-tardy', { waitUntil: 'commit' })
  const place = chapter(page, 'countries'), tall = () => place.evaluate((all) => all.getBoundingClientRect().height)
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Gap to the euro area', { timeout: 4000 })
  await expect(against(page)).toBeDisabled()
  await expect(place.getByRole('list', { name: '10-year yield by country' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const height = await tall()
  await expect(against(page)).toBeEnabled({ timeout: 10_000 })
  expect(Math.abs(await tall() - height)).toBeLessThanOrEqual(1)
  await against(page).selectOption('iceland')
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa Place 9 minus Qa Iceland')
})

for (const width of [320, 390, 560, 1024, 1440]) test(`each of 18 countries has its name on the wheel, and no name covers a ball or another, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/yields/qa-land')
  const wheel = chapter(page, 'related').locator('[data-relationship-orbit]')
  await wheel.scrollIntoViewIfNeeded()
  await expect(wheel.locator('a[aria-label]').filter({ visible: true })).toHaveCount(18)
  // Once everything has come in.
  await expect.poll(() => wheel.evaluate((all) => {
    const seen = (part: Element) => part.getClientRects().length > 0, box = (part: Element) => part.getBoundingClientRect()
    const balls = [...all.querySelectorAll('[data-orbit-ball]')].filter(seen).map((ball) => ({ of: ball.getAttribute('data-orbit-ball'), box: box(ball) }))
    const names = [...all.querySelectorAll('a[aria-label]')].filter(seen).map((ball) => { const name = ball.querySelector('span')!; return { of: name.textContent, box: box(name), shown: getComputedStyle(name).opacity === '1' } })
    const centre = [...all.querySelectorAll('[data-orbit-centre]')].filter(seen).map((name) => ({ of: 'the centre', box: box(name), shown: true }))
    // Every ball has taken its place.
    if (all.getAnimations({ subtree: true }).some((one) => one.playState !== 'finished' && one.effect?.getComputedTiming().iterations === 1)) return ['still coming in']
    // The ground of a name may reach its own ball, which is round, but its letters may not.
    const touches = (name: DOMRect, ball: DOMRect) => Math.hypot(...([[name.left + 4, name.right - 4, ball.left + ball.width / 2], [name.top + 3, name.bottom - 3, ball.top + ball.height / 2]] as const).map(([low, high, middle]) => middle - Math.min(Math.max(middle, low), high))) < ball.width / 2
    const covers = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
    return [
      ...(balls.length === 18 ? [] : [`${balls.length} balls`]),
      ...names.filter(({ shown }) => !shown).map(({ of }) => `${of} has no name`),
      ...names.filter((name) => name.box.left < 0 || name.box.right > innerWidth).map(({ of }) => `${of} runs over the edge`),
      ...[...names, ...centre].flatMap((name, index, every) => [
        ...balls.filter((ball) => (ball.of === name.of ? touches : covers)(name.box, ball.box)).map((ball) => `${name.of} covers the ball of ${ball.of}`),
        ...every.slice(index + 1).filter((other) => covers(name.box, other.box)).map((other) => `${name.of} covers ${other.of}`),
      ]),
    ]
  })).toEqual([])
  // The name of the centre stands where the drawing is large enough to keep it off the balls.
  await expect(wheel.locator('[data-orbit-centre]').filter({ visible: true })).toHaveCount(width === 1440 ? 1 : 0)
})

test('the related bonds open the pages of countries, by pointer and by key', async ({ page }) => {
  await page.goto('/yields/qa-land')
  const rows = chapter(page, 'related').getByRole('listitem').filter({ hasText: 'pts' })
  await expect(rows).toHaveCount(8)
  await expect(chapter(page, 'related')).toContainText('How alike the yields moved from month to month, Oct 2021 to Oct 2026.')
  await rows.first().getByRole('link').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/countries\/[a-z0-9-]+$/)
})

for (const width of [1440, 768, 360]) test(`a gap and related bonds that come late move nothing over them, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/yields/qa-slow', { waitUntil: 'commit' })
  // The whole chapter, both of its blocks: how tall it is once its styles and fonts are here, and once all has come.
  const tall = (waits: boolean) => page.evaluate((busy) => { const place = document.querySelector('[data-research-chapter="countries"]'); return document.fonts.status === 'loaded' && place && Boolean(place.querySelector('[data-instrument-panel][aria-busy="true"]')) === busy ? place.getBoundingClientRect().height : 0 }, waits).catch(() => 0)
  let kept = 0
  await expect.poll(async () => (kept = await tall(true)), { intervals: [50] }).toBeGreaterThan(300)
  await expect(gapPlace(page).getByRole('heading')).toHaveText('Qa Place 2 minus Qa Hungary', { timeout: 15_000 })
  expect(Math.abs(await tall(false) - kept)).toBeLessThanOrEqual(2)
  await expect(chapter(page, 'related').getByRole('listitem').filter({ hasText: 'pts' })).toHaveCount(8, { timeout: 15_000 })
})

test('two dates of the curve live in the address, and a link opens on them', async ({ page }) => {
  await page.goto('/yields/qa-land/curve')
  const slider = page.getByRole('slider', { name: 'Date', exact: true })
  const steps = await page.evaluate(() => window.history.length)
  await slider.focus()
  for (let step = 0; step < 12; step += 1) await page.keyboard.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Dec 2025')
  await expect(page).toHaveURL(/date=2025-12/)
  await page.getByRole('combobox', { name: 'Compare' }).first().selectOption({ label: '10 years ago' })
  await expect(page).toHaveURL(/compare=10Y/)
  expect(await page.evaluate(() => window.history.length), 'no step to go back through').toBe(steps)
  await page.goto(page.url())
  await expect(slider).toHaveAttribute('aria-valuetext', 'Dec 2025')
  await expect(page.getByText(/Chosen date, Dec 2025/).filter({ visible: true })).toBeVisible()
  await expect(page.getByText(/10 years ago, Dec 21, 2016/).first()).toBeVisible()
  // The rates that the curve implies stand beside the same day.
  await expect(chapter(page, 'ahead').getByText(/10 years ago, Dec 21, 2016/).first()).toBeVisible()
  // The last date is how the page opens, so it is not written.
  await slider.focus()
  await page.keyboard.press('End')
  await expect(page).not.toHaveURL(/date=/)
})

test('the implied rates are read step by step, and a past day without them says why', async ({ page }) => {
  await page.goto('/yields/qa-gaps/curve')
  const ahead = chapter(page, 'ahead'), steps = ahead.getByRole('slider', { name: 'Implied 1-year rates' }), rate = (line: string, date: string) => `${impliedOn('yields:qa-gaps', line, date)!.toFixed(2)}%`
  await steps.focus()
  await page.keyboard.press('End')
  await expect(steps).toHaveAttribute('aria-valuetext', `Years 8 to 10: Last close, Dec 22, 2026, ${rate('10y', '2026-12-22')}; A month ago, Nov 20, 2026, ${rate('10y', '2026-11-20')}`)
  await ahead.getByRole('combobox', { name: 'Compare' }).selectOption({ label: '5 years ago' })
  await expect(page).toHaveURL(/compare=5Y/)
  await expect(ahead.getByText(/No rates on Dec 22, 2021: a maturity has no yield that day\./)).toBeVisible()
  await expect(steps).toHaveAttribute('aria-valuetext', `Years 8 to 10: Last close, Dec 22, 2026, ${rate('10y', '2026-12-22')}`)
})

for (const width of [1440, 768, 360]) test(`the implied rates and the yields by country come in a place as tall as they are, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/yields/qa-slow/curve', { waitUntil: 'commit' })
  const kept = await heightOf(page, 'ahead', true)
  await expect(chapter(page, 'ahead').getByRole('slider', { name: 'Implied 1-year rates' })).toBeVisible({ timeout: 10_000 })
  expect(Math.abs(await heightOf(page, 'ahead', false) - kept)).toBeLessThanOrEqual(4)
  await page.goto('/yields/qa-slow', { waitUntil: 'commit' })
  const room = await heightOf(page, 'countries', true)
  await expect(chapter(page, 'countries').getByRole('list', { name: '10-year yield by country' })).toBeVisible({ timeout: 10_000 })
  expect(Math.abs(await heightOf(page, 'countries', false) - room)).toBeLessThanOrEqual(2)
})

test('a date pressed in the field draws its curve, by touch and by key', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage()
  await page.goto('/yields/qa-land/curve')
  const field = page.getByRole('slider', { name: 'Yield by maturity since 1985' }), pressed = chapter(page, 'field').getByText(/^Pressed date,/).first()
  await expect(pressed).toHaveText('Pressed date, Jun 2007')
  // The field is drawn by the server, and answers once the page's scripts have come.
  await expect(async () => {
    await field.scrollIntoViewIfNeeded()
    const box = (await field.boundingBox())!
    await page.touchscreen.tap(box.x + box.width * 0.4, box.y + box.height / 3)
    await expect(pressed).not.toHaveText('Pressed date, Jun 2007', { timeout: 1000 })
  }).toPass()
  await expect(page).toHaveURL(/at=\d{4}-\d{2}/)
  await field.focus()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(pressed).toHaveText('Pressed date, Dec 22, 2026')
  await context.close()
})

test('what a rise in yields does to a price, and how long a bond is held, are choices of the address', async ({ page }) => {
  await page.goto('/yields/qa-land/curve')
  await chapter(page, 'risk').getByRole('radio', { name: '+2 pts' }).click()
  await chapter(page, 'risk').getByRole('radio', { name: 'Held 3 years' }).click()
  await expect(page).toHaveURL(/\?rise=2&held=3$/)
  await page.reload()
  await expect(chapter(page, 'risk').getByRole('radio', { name: '+2 pts' })).toBeChecked()
  await expect(chapter(page, 'risk').getByRole('radio', { name: 'Held 3 years' })).toBeChecked()
  await chapter(page, 'risk').getByRole('radio', { name: '+1 pts' }).click()
  await expect(page).toHaveURL(/\?held=3$/)
})

test('a cycle of the bank is chosen by its side and its month', async ({ page }) => {
  await page.goto('/central-banks/qa-reserve')
  const cycles = chapter(page, 'turns')
  await expect(cycles.getByText('Points since before the first cut')).toBeVisible()
  await cycles.getByRole('radio', { name: 'Rises' }).click()
  await expect(cycles.getByText('Points since before the first rise')).toBeVisible()
  await cycles.getByRole('combobox', { name: 'Cycle' }).selectOption({ label: 'Jun 2004' })
  await expect(page).toHaveURL(/\?turn=rises&cycle=2004-06-30$/)
  // A side without that round opens on its newest.
  await cycles.getByRole('radio', { name: 'Cuts' }).click()
  await expect(cycles.getByRole('combobox', { name: 'Cycle' })).toHaveValue('2024-09-19')
})

test('a reading by the quarter says its quarter beside the day that is read', async ({ page }) => {
  await page.goto('/central-banks/qa-calm')
  await page.getByRole('button', { name: /^Inflation Q3 2026/ }).click()
  const chart = page.getByRole('slider', { name: 'Policy rate', exact: true })
  await page.locator('[data-instrument-hero]').getByRole('radio', { name: '10Y', exact: true }).click()
  await chart.focus()
  await page.keyboard.press('Home')
  await expect(page.locator('[data-instrument-hero]')).toContainText(/Inflation Q[1-4] \d{4}/)
})

test('a rate between two moves reads the one in force, by keyboard', async ({ page }) => {
  await page.goto('/central-banks/qa-reserve')
  const chart = page.getByRole('slider', { name: 'Policy rate', exact: true })
  await expect(chart).toHaveAttribute('aria-valuetext', 'Dec 21, 2026: 4.125%')
  await chart.focus()
  for (let step = 0; step < 4; step += 1) await page.keyboard.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-valuetext', 'Nov 1, 2026: 3.875%')
})

test('the banks open short, and all of them on request', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/central-banks/qa-reserve')
  await expect(page.getByRole('grid', { name: 'Rate moves by bank' }).getByRole('rowheader')).toHaveText(['Qa Reserve', 'Qa Union Bank', 'Qa Still Bank', 'Qa Once Bank'])
  await page.getByRole('table', { name: 'Policy rates of other central banks' }).getByRole('link', { name: 'Qa Still Bank' }).click()
  await expect(page).toHaveURL(/\/central-banks\/qa-still$/)
  await expect(band(page).locator('time').first()).toHaveText('Oct 19, 2026')
  await expect(page.getByText('The rate has not gone a point one way and then a point the other since Aug 2019, so there are no rounds to compare.')).toBeVisible()
})

test('figures that come after the band are said in it when they come', async ({ page }) => {
  await page.goto('/central-banks/qa-late', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Late Bank')
  await expect(chapter(page, 'study').locator('[aria-busy="true"]')).toBeVisible()
  await expect(chapter(page, 'study').getByText('3.65%').first()).toBeVisible({ timeout: 10_000 })
  await expect(band(page).locator('[data-instrument-value]')).toContainText('3.65%')
})

test('a limit, a failure, a refusal and a broken answer keep the page and say what happened', async ({ page }) => {
  await page.goto('/central-banks/qa-limit')
  await expect(page.getByText(/More pages like this open in about 4 minutes/)).toHaveCount(1)
  for (const [slug, words] of [['qa-down', 'Qa Down Bank didn’t load'], ['qa-broken', 'Qa Broken Bank didn’t load'], ['qa-refused', 'Qa Refused Bank']]) {
    await page.goto(`/central-banks/${slug}`)
    await expect(chapter(page, 'study').getByText(words).first(), slug).toBeVisible()
    await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' }), slug).toBeVisible()
    // The other blocks have answers of their own.
    await expect(page.getByRole('grid', { name: 'Rate moves by bank' }), slug).toBeVisible()
  }
  await page.goto('/yields/qa-partial')
  await expect(page.getByText('Change in yields didn’t load')).toBeVisible()
  await expect(page.getByRole('slider', { name: '10-year yield', exact: true })).toBeVisible()
})

test('over the limit no heading stands over nothing', async ({ page }) => {
  for (const [path, goes] of [['/yields/qa-limit', ['pay', 'month']], ['/yields/qa-limit/curve', ['field', 'risk', 'maturities']]] as const) {
    await page.goto(path)
    await expect(page.getByText(/More pages like this open in about 4 minutes/), path).toHaveCount(1)
    await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
    for (const id of goes) { await expect(anywhere(page, id), `${path} ${id}`).toHaveCount(1); await expect(anywhere(page, id), `${path} ${id}`).toBeHidden() }
  }
  // The yields by country are another answer, and this one came.
  await page.goto('/yields/qa-limit')
  await expect(chapter(page, 'countries').getByRole('list', { name: '10-year yield by country' })).toBeVisible()
  await page.goto('/yields/qa-land')
  for (const id of ['pay', 'countries', 'month']) await expect(chapter(page, id), id).toBeVisible()
})

test('a place that waits is low, also beside the list of banks', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/yields/qa-coast')
  const heights = await waiting(page).evaluateAll((places) => places.map((place) => [place.closest('[data-research-chapter]')?.id ?? place.closest('[data-research-chapter]')?.getAttribute('data-research-chapter'), Math.round(place.getBoundingClientRect().height)] as const))
  // A chapter where all waits has nothing to be as tall as.
  for (const [id, height] of heights) if (id === 'countries') expect(height).toBeLessThan(320)
  expect(heights.length).toBe(6)
  await page.goto('/central-banks/qa-reserve')
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-being-built]')].find((place) => place.textContent!.includes('Next meeting'))!.getBoundingClientRect().height)).toBeLessThan(300)
})

test('an answer that never comes is said not to have loaded, and the rest of the page stands', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/central-banks/qa-stuck', { waitUntil: 'commit' })
  await expect(page.getByRole('grid', { name: 'Rate moves by bank' })).toBeVisible()
  await expect(chapter(page, 'study').getByText('Qa Stuck Bank didn’t load').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Stuck Bank')
})

test('without JavaScript the page has its name, its figure and what waits', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage()
  await page.goto('/yields/qa-land')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Land government bond yields')
  await expect(band(page).locator('[data-instrument-value]')).toContainText(land('10y', '2026-12-22'))
  expect((await page.goto('/central-banks/qa-reserve'))!.status()).toBe(200)
  await expect(band(page).locator('[data-instrument-value]')).toContainText('4.125%')
  await context.close()
})

test('the search opens a curve and a bank, and says nothing waits before the page does', async ({ page }) => {
  for (const [typed, name, address] of [['qa coast', 'Qa Coast government bond yields', '/yields/qa-coast'], ['qa union', 'Qa Union Bank', '/central-banks/qa-union']]) {
    await page.goto('/countries')
    await page.getByRole('combobox').first().fill(typed)
    const row = page.getByRole('option').filter({ hasText: name }).first()
    await expect(row).not.toContainText('Being built')
    await row.click()
    await expect(page).toHaveURL(new RegExp(`${address}$`))
  }
})
