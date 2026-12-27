import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/** What central banks decided, who voted how and the next meeting, on invented answers (e2e/fixtures/instrument-meetings.mjs). */

const TAB = (slug: string) => `/central-banks/${slug}/rate-changes`
const list = (page: Page, name: string) => page.getByRole('table', { name, exact: true }).filter({ visible: true })
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true }).filter({ visible: true })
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

for (const width of [1440, 768, 360, 320]) for (const colorScheme of width === 1440 || width === 360 ? ['light', 'dark'] as const : ['light'] as const) {
  test(`the decisions fit their page and move nothing, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await watched(page)
    for (const [slug, name, title] of [['qa-vote', 'Qa Vote Bank', 'Rate and votes'], ['qa-council', 'Qa Council Bank', 'Rate and meetings']]) {
      await open(page, TAB(slug))
      const chart = page.getByRole('slider', { name: `${title} of ${name}` }).filter({ visible: true })
      await expect(chart.locator('svg')).toBeVisible()
      for (const label of [`Decisions of ${name}`, `Coming meetings of ${name}`]) {
        await expect(list(page, label)).toBeVisible()
        // The card cuts what is wider than it, so the page never says so.
        expect(await list(page, label).evaluate((table) => table.getBoundingClientRect().width - table.parentElement!.getBoundingClientRect().width), `${label} is cut`).toBeLessThanOrEqual(0.5)
      }
      // No mark or figure of the drawing leaves it.
      expect(await chart.locator('svg').evaluate((svg) => { const frame = svg.getBoundingClientRect(); return [...svg.querySelectorAll('text, rect, path')].filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.left < frame.left - 1 || box.right > frame.right + 1 || box.bottom > frame.bottom + 1) }).length })).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), slug).toBeLessThanOrEqual(0)
      expect(await moved(page), `${slug} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('each meeting is read by the keyboard and by a tap, with its votes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 })
  await open(page, TAB('qa-vote'))
  const chart = page.getByRole('slider', { name: 'Rate and votes of Qa Vote Bank' })
  await expect(chart.locator('svg')).toBeVisible()
  await chart.focus()
  await page.keyboard.press('End')
  await expect(chart).toHaveAttribute('aria-valuetext', 'Dec 9, 2026: Decision Raised, Qa Reserve policy rate 4.125%, For 9, Against 0')
  await page.keyboard.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Nov 12, 2026: Decision Unchanged, .*For 9, Against 0, Absent 1$/)
  await expect(chart.getByText('Nov 12, 2026')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(chart.getByText('Nov 12, 2026')).toHaveCount(0)
  const box = (await chart.boundingBox())!
  await page.mouse.click(box.x + 14, box.y + box.height / 2)
  await expect(chart.getByText('Jan 27, 2021')).toBeVisible()
})

test('a long history opens on its last ten years, and all of it is a choice', async ({ page }) => {
  await open(page, TAB('qa-council'))
  const chart = page.getByRole('slider', { name: 'Rate and meetings of Qa Council Bank' }), ticks = async () => Number(await chart.getAttribute('aria-valuemax'))
  const short = await ticks(), places = () => chart.locator('svg line[class*="tick"]').evaluateAll((lines) => lines.map((line) => Number(line.getAttribute('x1'))))
  // The legend says that a tick can be several meetings where it is, whatever the range: 89 of ten years have no room on a phone.
  const meetings = page.getByRole('list', { name: 'Marks' }).getByText(/^Meeting/), SEVERAL = 'Meeting, or several close together'
  for (const [width, joined] of [[1440, false], [360, true], [320, true]] as const) {
    await page.setViewportSize({ width, height: 900 })
    await expect(meetings, `${width} wide`).toHaveText(joined ? SEVERAL : 'Meeting')
    // As many ticks as meetings, or fewer: once the chart is drawn.
    if (joined) await expect.poll(async () => { const { length } = await places(); return length > 0 && length <= short }, `${width} wide`).toBe(true)
    else await expect.poll(async () => (await places()).length, `${width} wide`).toBe(short + 1)
  }
  // The tick that stands for the meeting being read is the one lit, whichever of its meetings that is.
  await chart.focus()
  await page.keyboard.press('End')
  for (let step = 0; step < 12; step += 1) {
    const read = Number(await chart.locator('svg line[class*="crosshair"]').getAttribute('x1')), lit = await chart.locator('svg line[data-lit]').evaluateAll((lines) => lines.map((line) => Number(line.getAttribute('x1'))))
    expect(lit).toEqual([(await places()).filter((place) => place <= read).at(-1)])
    await page.keyboard.press('ArrowLeft')
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.getByRole('button', { name: 'All', exact: true }).or(page.getByRole('radio', { name: 'All', exact: true })).first().click()
  await expect.poll(ticks).toBeGreaterThan(short * 2)
  // On the narrowest phone the ticks of 27 years stay apart, and every meeting is still read.
  const apart = () => chart.locator('svg line[class*="tick"]').evaluateAll((lines) => lines.map((line) => Number(line.getAttribute('x1')))).then((all) => Math.min(...all.slice(1).map((place, at) => place - all[at])))
  const whole = await ticks()
  await page.setViewportSize({ width: 320, height: 900 })
  await expect.poll(() => chart.boundingBox().then((box) => box!.width)).toBeLessThan(320)
  await expect.poll(apart).toBeGreaterThanOrEqual(3)
  expect(await ticks()).toBe(whole)
  await open(page, TAB('qa-vote'))
  await expect(page.getByText('10Y', { exact: true })).toHaveCount(0)
})

test('the tab is called by what it has, and an answer that comes late does not rename it', async ({ page }) => {
  await open(page, '/central-banks/qa-vote')
  await expect(page.getByText('Jan 27, 2027')).toBeVisible()
  await tab(page, 'Decisions').first().click()
  await expect(page).toHaveURL(/\/central-banks\/qa-vote\/rate-changes$/)
  await expect(list(page, 'Decisions of Qa Vote Bank')).toBeVisible()
  await open(page, TAB('qa-union'))
  await expect(tab(page, 'Rate changes').first()).toBeVisible()
  await expect(list(page, 'Rate changes of Qa Union Bank')).toBeVisible()
})

for (const width of [1440, 360]) test(`a bank whose meetings come long after its page moves nothing, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await watched(page)
  await page.goto('/central-banks/qa-slow', { waitUntil: 'commit' })
  await expect(tab(page, 'Rate changes').first()).toBeVisible()
  await streamed(page)
  await expect(page.getByText('Jan 27, 2027')).toBeVisible()
  await expect(tab(page, 'Rate changes').first()).toBeVisible()
  await expect(tab(page, 'Decisions')).toHaveCount(0)
  expect(await moved(page)).toBeLessThan(0.05)
  // The name that came since is there with the next tab.
  await tab(page, 'Rate path').first().click()
  await expect(page).toHaveURL(/\/central-banks\/qa-slow\/path$/)
  await expect(tab(page, 'Decisions').first()).toBeVisible()
  await expect(tab(page, 'Rate changes')).toHaveCount(0)
  // The line stands under the open tab, whatever the names beside it became.
  const under = () => page.locator('[data-stock-research-nav]:visible').evaluate((row) => { const [here, line] = ['[data-active="true"]', '[data-ready="true"]'].map((one) => row.querySelector(one)!.getBoundingClientRect()); return Math.max(Math.abs(here.left - line.left), Math.abs(here.width - line.width)) })
  await expect.poll(under).toBeLessThan(1)
  await tab(page, 'Decisions').first().click()
  await expect(page).toHaveURL(/\/central-banks\/qa-slow\/rate-changes$/)
  await expect.poll(under).toBeLessThan(1)
  await page.goto(TAB('qa-slow'), { waitUntil: 'commit' })
  await expect(list(page, 'Decisions of Qa Slow Bank')).toBeVisible()
  await streamed(page)
  expect(await moved(page)).toBeLessThan(0.05)
})

test('a bank without meetings has the place that waits', async ({ page }) => {
  await open(page, '/central-banks/qa-union')
  await expect(page.getByRole('heading', { name: /^Next meeting/ }).filter({ visible: true })).toBeVisible()
  await expect(page.getByText('The day on which the bank next decides its rate.').filter({ visible: true })).toHaveCount(1)
})
