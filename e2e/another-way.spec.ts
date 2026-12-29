import { expect, test, type Page } from '@playwright/test'

/** Figures that a source began to count in another way, on every kind of page (e2e/fixtures/instrument-breaks.mjs). */

/** Each page with how many dashed lines stand in its charts, and what it says of them. */
const PAGES: [path: string, marks: number, says: RegExp[]][] = [
  ['/yields/qa-anew', 2, [/Counted in another way since Jun 2, 2021\./, /After inflation: counted in another way since Mar 4, 2024\./]],
  ['/central-banks/qa-anew', 1, [/Counted in another way since Mar 1, 2019\./, /Less inflation: counted in another way since Feb 2023\./]],
  ['/economy/qa-anew', 1, [/Counted in another way since Mar 2026\./]],
  ['/economy/qa-anew-only', 0, [/Counted in another way since Mar 2026/]],
  ['/economy/qa-anew-lands', 0, [/Counted in another way/]],
  ['/countries/qa-anew', 1, [/Counted in another way since 2019\./]],
  ['/currencies/qa-anew', 1, [/Counted in another way since May 2, 2024\./]],
  ['/commodities/qa-anew/supply-demand', 4, [/Counted in another way since 2022\/23\. World without .+: counted in another way since 2018\/19\./]],
  ['/commodities/qa-anew/economy', 3, [/Counted in another way since Dec 2025\.|Contribution: counted in another way since Dec 2025\./, /counted in another way since Jan 2024\./, /counted in another way since May 2020\./]],
  ['/commodities/qa-anew-only/economy', 0, [/Counted in another way since Mar 2026/]],
]
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})
const WIDTHS = [1440, 1024, 768, 390, 320]

test('every page parts its lines there, says since when, and fits at every width', async ({ page }) => {
  test.setTimeout(120_000)
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await wider(page)
  for (const [path, marks, says] of PAGES) {
    expect((await page.goto(path))!.status(), path).toBe(200)
    await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
    await expect(page.locator('svg').filter({ visible: true }).locator('line[data-apart]'), path).toHaveCount(marks)
    await expect(page.getByRole('main'), path).not.toContainText(/didn[’']t load/)
    for (const words of says) await expect(page.getByRole('main'), path).toContainText(words)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path}, ${width} wide`).toBeLessThanOrEqual(0)
      const out = await page.locator('ul[aria-label="Way of counting"] li, [data-missing-value]').filter({ visible: true }).evaluateAll((all) => all.filter((one) => { const { left, right } = one.getBoundingClientRect(); return left < 0 || right > innerWidth }).map((one) => one.textContent))
      expect(out, `${path}, ${width} wide`).toEqual([])
    }
  }
  expect(seen).toEqual([])
})

test.describe('with a finger too', () => {
test.use({ hasTouch: true })
test('the first period of the new way is read with the keyboard, the pointer and a finger', async ({ page }) => {
  await page.goto('/countries/qa-anew')
  const study = page.locator('[data-research-chapter="study"]').filter({ visible: true }), years = study.getByRole('slider').first()
  const at = async () => (await years.getAttribute('aria-valuetext'))!
  await years.focus()
  await page.keyboard.press('End')
  for (let step = 0; step < 20 && !/2019/.test(await at()); step++) await page.keyboard.press('ArrowLeft')
  expect(await at()).toMatch(/2019.*counted in another way/i)
  await page.keyboard.press('ArrowLeft')
  expect(await at()).toMatch(/2018/)
  expect(await at()).not.toMatch(/another way|Not published/i)
  // Where the dashed line stands is the year itself: it takes no room between two years.
  for (const read of [(x: number, y: number) => page.mouse.move(x, y), (x: number, y: number) => page.touchscreen.tap(x, y)]) {
    await page.keyboard.press('End')
    await expect(years).not.toHaveAttribute('aria-valuetext', /2019/)
    const mark = (await study.locator('svg line[data-apart]').boundingBox())!
    await read(mark.x + 1, mark.y + mark.height / 2)
    await expect(years).toHaveAttribute('aria-valuetext', /2019.*counted in another way/i)
  }
})
})

for (const width of [1440, 390, 320]) {
  test(`figures of a new way that come late move no chapter, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await wider(page)
    await page.goto('/commodities/qa-anew-late/economy', { waitUntil: 'commit' })
    const tops = () => page.locator('[data-research-chapter]').filter({ visible: true }).evaluateAll(async (all) => { await document.fonts.ready; return all.map((node) => [(node as HTMLElement).dataset.researchChapter, Math.round(node.getBoundingClientRect().top + scrollY)]) })
    await expect(page.locator('[data-research-chapter="rules"]').filter({ visible: true })).toBeVisible()
    await expect(page.locator('[data-research-chapter="inflation"] [aria-busy="true"]').filter({ visible: true }).first()).toBeVisible()
    const before = await tops()
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.locator('[data-research-chapter="inflation"]').filter({ visible: true })).toContainText(/counted in another way since/i)
    expect(await tops()).toEqual(before)
  })
}
