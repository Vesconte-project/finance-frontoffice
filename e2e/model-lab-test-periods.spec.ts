import { expect, test, type Locator, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * ENG-1570 on the synthetic fixtures (`periods=` scenario): how many test periods of a run were
 * scored and why the others were left out, in the run panel, the list of periods and a set (the opened
 * hold-out is in `model-lab-holdout.spec.ts`). An older backend serves none of it, and the page then
 * shows nothing about it.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SINGLE = `/lab/runs/${fixtureId('test:one-2')}`
const SET = `/lab/runs/${fixtureId('results:set-1')}?tab=variants`
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, path: string, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(`role=investor;plan=internal;detail=v2;${state}`), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
}

/** The open tip, whole: nothing of the page or of a table that scrolls cuts it. */
async function expectWhole(page: Page) {
  const tip = page.getByRole('tooltip')
  await expect(tip).toHaveCount(1)
  const cut = await tip.evaluate((element) => {
    const r = element.getBoundingClientRect()
    const at = (x: number, y: number) => document.elementFromPoint(x, y)
    // The tip lets the pointer through, so it is made solid to ask what is drawn at its corners.
    ;(element as HTMLElement).style.pointerEvents = 'auto'
    const corners = [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3]].filter(([x, y]) => !element.contains(at(x, y))).length
    ;(element as HTMLElement).style.pointerEvents = ''
    return { corners, outside: r.left < 0 || r.top < 0 || r.right > document.documentElement.clientWidth || r.bottom > window.innerHeight }
  })
  expect(cut).toEqual({ corners: 0, outside: false })
}

/** The page under the finger: the very centre of a mark, where a neighbour's larger touch area could be. */
async function tapCentre(page: Page, mark: Locator) {
  await mark.scrollIntoViewIfNeeded()
  const box = (await mark.boundingBox())!
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
}

test('the run panel counts the scored periods and says why the others were left out', async ({ page }) => {
  await open(page, SINGLE, 'periods=left-out')
  const row = page.locator('[data-panel-row="periods"]')
  await expect(row).toContainText('8 of 12')
  await expect(row.locator('[data-periods-left-out="4"]')).toContainText('4 left out')
  await expect(row.locator('[data-left-out-reason]').first()).toHaveText(/^One outcome never happened on the learning days\.\s*2$/)
  // A code this site does not know is never shown.
  await expect(row).toContainText('The reason was not recorded.')
  await expect(page.locator('body')).not.toContainText('a_reason_of_a_newer_worker')

  await open(page, SINGLE, 'periods=all')
  await expect(row).toContainText('12 of 12')
  await expect(row.locator('[data-periods-left-out]')).toHaveCount(0)

  await open(page, SINGLE, 'periods=missing')
  await expect(row.locator('[data-missing-value]')).toContainText('Not recorded')

  await open(page, SINGLE, 'periods=absent')
  await expect(page.locator('[data-panel-row="days"]')).toBeVisible()
  await expect(row).toHaveCount(0)
})

test('the list of periods keeps a left-out period, with its reason a tap away', async ({ page }) => {
  await open(page, `${SINGLE}?tab=checks&evidence=folds`, 'periods=left-out')
  const marks = page.getByRole('button', { name: /^Fold \d+ score: Not scored\./ })
  await expect(marks).toHaveCount(4)
  await marks.nth(2).click()
  await expect(page.getByRole('tooltip')).toContainText('One outcome happened only once in the learning days.')
  await page.mouse.move(0, 0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  // One row each in the table for the four left out; the last of them failed after it was scored, and none of its numbers is shown.
  const table = page.locator('[data-fold-table]')
  await expect(table.locator('[data-fold-not-scored]')).toHaveCount(4)
  await expect(table.locator('[data-fold-not-scored="3"]')).toContainText('Not scored')
  await expect(table.locator('[data-fold-not-scored="3"]')).not.toContainText('0.')
  // The one whose outcomes are still to come keeps its numbers in sample, with one mark for the others.
  await expect(table.locator('[data-fold-pending="11"]')).toHaveText(/Not calculated/)
  await expect(table.locator('tr', { has: page.locator('[data-fold-pending="11"]') })).toContainText('Accuracy0.')
  await expect(page.getByRole('button', { name: 'Fold 12 base rate out of sample: Not calculated. No outcome has happened yet on its test days.' })).toHaveCount(1)
  // The table scrolls sideways, and the first row's reason is still drawn whole.
  const first = table.getByRole('button', { name: /^Fold 1 scores: Not scored\./ })
  await first.hover()
  await expect(page.getByRole('tooltip')).toContainText('One outcome never happened on the learning days.')
  await expectWhole(page)
})

for (const width of [320, 390, 820]) {
  test(`a tap on a mark opens its own reason, whole, at ${width} px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true })
    const page = await context.newPage()
    await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
    await open(page, `${SINGLE}?tab=checks&evidence=folds`, 'periods=left-out')
    const marks = page.locator('[data-fold-pairs], [data-fold-table], [data-base-rates]').locator('[data-missing-value] button')
    // Five periods without a score, in each of the three places, and the row counts of the three that never trained.
    await expect(marks).toHaveCount(18)
    for (const mark of await marks.all()) {
      await tapCentre(page, mark)
      await expect(mark).toHaveAttribute('aria-describedby', /.+/)
      // The accessible name is "what: word. reason"; the tip says the word and the reason, when there is one.
      const [, word, reason] = (await mark.getAttribute('aria-label'))!.match(/: ([^.]+)(?:\. (.+))?$/)!
      await expect(page.getByRole('tooltip')).toHaveCount(1)
      await expect(page.getByRole('tooltip')).toContainText(word)
      if (reason) await expect(page.getByRole('tooltip')).toContainText(reason)
      await expectWhole(page)
    }
    await context.close()
  })
}

test('a tap near the edge of a step’s mark opens the reason of that step', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await open(page, `${SINGLE}?tab=checks`, 'periods=left-out')
  const marks = page.locator('[data-base-rate-steps] [data-missing-value] button')
  await expect(marks).toHaveCount(5)
  for (const mark of await marks.all()) {
    await mark.scrollIntoViewIfNeeded()
    const box = (await mark.boundingBox())!
    for (const x of [box.x + 2, box.x + box.width - 2]) {
      await page.touchscreen.tap(x, box.y + box.height / 2)
      await expect(mark).toHaveAttribute('aria-describedby', /.+/)
      await expect(page.getByRole('tooltip')).toHaveCount(1)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('tooltip')).toHaveCount(0)
    }
  }
  await context.close()
})

test('a set says on how many periods each variant was scored and why one failed', async ({ page }) => {
  await open(page, SET, 'periods=left-out;set=partial')
  const grid = page.locator('[data-setting-grid]')
  await expect(grid.locator('[data-grid-cell="v001"] [data-grid-periods]')).toHaveText('8/128 of 12 test periods scored')
  await expect(grid.locator('[data-grid-periods-key]')).toHaveText('Last line: test periods scored / planned')
  await expect(page.locator('[data-failed-variant="v002"]')).toContainText('One outcome never happened on the learning days.')
  // The failed cell is in the first row, where the grid's own box has no room for its reason.
  await grid.locator('[data-grid-cell="empty"]').getByRole('button').hover()
  await expect(page.getByRole('tooltip')).toContainText('One outcome never happened on the learning days.')
  await expectWhole(page)
  await open(page, SET, 'periods=absent;set=partial')
  // An older backend sends where it stopped and no reason; a variant that failed after its training has none.
  await expect(page.locator('[data-failed-variant="v002"]')).toContainText('The simulation could not be completed.')
  await expect(page.locator('[data-grid-periods], [data-grid-periods-key]')).toHaveCount(0)
  await open(page, SET, 'periods=all;set=partial')
  await expect(page.locator('[data-failed-variant="v002"]')).toContainText('The simulation could not be completed.')
})

test('the counts do not make the grid of a set wider', async ({ page }) => {
  const width = async (state: string) => {
    await open(page, SET, state)
    await expect(page.locator('[data-setting-grid]')).toBeVisible()
    return page.locator('[data-setting-grid] table').evaluate((table) => table.parentElement!.scrollWidth)
  }
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    const without = await width('periods=absent')
    expect(await width('periods=left-out'), `${viewport.width} px`).toBe(without)
  }
})

for (const width of [1280, 320]) {
  test(`Compare with a run that was removed says so on its own card, and never on the other one, at ${width} px`, async ({ page }) => {
    const [kept, gone] = [fixtureId('test:one-2'), `${fixtureId('results:set-expired')}:v001`]
    const card = (tag: 'A' | 'B') => page.locator(`[data-compare-side="${tag}"]`)
    await page.setViewportSize({ width, height: 900 })
    for (const [runs, there, removed] of [[`${kept},${gone}`, 'A', 'B'], [`${gone},${kept}`, 'B', 'A']] as const) {
      await open(page, `/lab/compare?runs=${runs}`, 'periods=left-out')
      const [says, left] = [card(removed).locator('[data-side-periods]'), card(there).locator('[data-side-periods]')]
      // The word that is seen, not only the name a screen reader hears.
      await expect(says.getByText('Removed', { exact: true })).toBeVisible()
      await expect(left.getByText('Not compared', { exact: true })).toBeVisible()
      await expect(card(there)).not.toContainText('Removed')
      await expect(left.getByRole('button')).toHaveAccessibleName(`${there}, test periods: Not compared. The other run was removed, so nothing is compared.`)
      // Its points went with it: they were recorded, and are said as removed too.
      await expect(card(removed)).not.toContainText('Not recorded')
      await expect(page.locator('[data-periods-differ]')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      if (process.env.PLAYWRIGHT_CAPTURE === '1' && process.env.CAPTURE_DIR) await page.locator('ol[aria-label="Runs compared"]').screenshot({ path: `${process.env.CAPTURE_DIR}/compare-removed-${removed}-${width}.png` })
    }
  })

  test(`Compare counts the scored periods of both runs, and says in one sentence when they are not the same, at ${width} px`, async ({ page }) => {
    const COMPARE = `/lab/compare?runs=${fixtureId('test:one-2')},${fixtureId('results:set-1')}:v007`
    const side = (tag: 'A' | 'B') => page.locator(`[data-compare-side="${tag}"] [data-side-periods]`)
    const differ = page.locator('[data-periods-differ]')
    await page.setViewportSize({ width, height: 900 })
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await open(page, COMPARE, 'periods=left-out')
    await expect(side('A')).toHaveText('Test periods 8 of 12')
    await expect(side('B')).toHaveText('Test periods 12 of 12')
    // One sentence with the numbers, on every tab.
    for (const tab of ['', '&tab=measures', '&tab=checks']) {
      if (tab) await open(page, `${COMPARE}${tab}`, 'periods=left-out')
      await expect(differ).toHaveText('A had 8 of 12 test periods scored, and B 12 of 12.')
    }
    await fits()
    if (process.env.PLAYWRIGHT_CAPTURE === '1' && process.env.CAPTURE_DIR) await page.screenshot({ path: `${process.env.CAPTURE_DIR}/compare-periods-${width}.png`, fullPage: true })
    // The same count on both sides needs no sentence.
    await open(page, COMPARE, 'periods=all')
    for (const tag of ['A', 'B'] as const) await expect(side(tag)).toHaveText('Test periods 12 of 12')
    await expect(differ).toHaveCount(0)
    // A run whose periods were never recorded says so; an older backend serves none of it and nothing is said.
    await open(page, COMPARE, 'periods=missing')
    for (const tag of ['A', 'B'] as const) await expect(side(tag).locator('[data-missing-value]')).toContainText('Not recorded')
    await expect(differ).toHaveCount(0)
    await fits()
    await open(page, COMPARE, 'periods=absent')
    await expect(page.locator('[data-compare-side="A"]')).toBeVisible()
    await expect(page.locator('[data-side-periods], [data-periods-differ]')).toHaveCount(0)
  })
}
