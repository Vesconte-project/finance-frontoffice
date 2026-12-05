import { expect, test, type Page } from '@playwright/test'
import { BOARD_VIEWPORTS, auditBoardElements, requiredAt, type BoardPage, type BoardViewport, type FoundElement } from '../lib/model-lab/board-elements'

/*
 * The board-element guard (FV-36) on the Models unit's pages: Models, PanelBuild, PanelToday and
 * RatingsVsModels. Every registered element is drawn at its board size, as content or as
 * "Being built", at 1440, 820 and 390 px, with the facts drawn (fixtures) and not served
 * (production today); on phones every part of the page fits and nothing is clipped at 390 or 320. Same audit as e2e/model-lab-board-elements.spec.ts; these pages have no
 * per-row elements.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function foundElements(page: Page): Promise<FoundElement[]> {
  return page.locator('[data-board-element]').evaluateAll((nodes) =>
    nodes.filter((n) => n.checkVisibility()).map((n) => {
      const box = n.getBoundingClientRect()
      return {
        id: n.getAttribute('data-board-element') ?? '',
        beingBuilt: n.hasAttribute('data-being-built'),
        text: (n.textContent ?? '').trim(),
        drawing: !!n.querySelector('svg, canvas'),
        width: box.width,
        height: box.height,
        row: null,
      }
    }),
  )
}

async function expectBoard(page: Page, board: BoardPage, viewport: BoardViewport) {
  const audit = auditBoardElements(board, await foundElements(page), {}, viewport)
  expect(audit.checked).toBe(requiredAt(board, viewport).length)
  expect({ missing: audit.missing, blank: audit.blank, wrongSize: audit.wrongSize, unknown: audit.unknown, placeholder: audit.placeholder, notes: audit.notes }).toEqual({ missing: [], blank: [], wrongSize: [], unknown: [], placeholder: [], notes: [] })
  return audit
}

const PAGES: readonly (readonly [BoardPage, string, string])[] = [
  ['models', '/lab/models', 'Models'],
  ['panel-build', '/lab/models/panel', 'Unsaved panel'],
  ['panel-today', '/lab/models/panel?view=today', 'Unsaved panel'],
  ['ratings', '/lab/models/ratings', 'Ratings vs models'],
]

/** On a phone each page shows one part at a time (`?part=`); the other parts and what they draw. */
const PHONE_PARTS: Readonly<Partial<Record<BoardPage, readonly (readonly [string, readonly string[]])[]>>> = {
  models: [['plan', ['models.live-slots', 'models.how-runs']], ['ratings', ['models.ratings']]],
  'panel-build': [['members', ['panel-build.members']], ['rule', ['panel-build.rule']]],
  'panel-today': [['past', ['panel-today.past-days']], ['live', ['panel-today.before-live']]],
  ratings: [['afterwards', ['ratings.afterwards', 'ratings.luck']], ['time', ['ratings.agreement', 'ratings.learned']]],
}

/** Nothing drawn past either edge of the page and no sideways scroll (FV-35, phones at 390 and 320). */
async function expectNoOverflow(page: Page) {
  const out = await page.evaluate(() => {
    const width = window.innerWidth
    const frame = document.querySelector('[data-page-frame]')
    const clipped = [...(frame?.querySelectorAll('*') ?? [])]
      .filter((n) => n instanceof HTMLElement || n instanceof SVGSVGElement)
      .filter((n) => (n as HTMLElement).checkVisibility?.() !== false)
      .map((n) => ({ n, box: n.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0 && (box.right > width + 1 || box.left < -1))
      .filter(({ n }) => !n.closest('.sr-only'))
      .map(({ n, box }) => `${n.tagName.toLowerCase()}${n.getAttribute('data-board-element') ? `[${n.getAttribute('data-board-element')}]` : ''} ${Math.round(box.left)}..${Math.round(box.right)}`)
    return { clipped: clipped.slice(0, 8), scroll: document.documentElement.scrollWidth - width }
  })
  expect(out).toEqual({ clipped: [], scroll: 0 })
}

/** Where the page frame ends, from the top of the document: its y plus its height (FV-35 counts the whole page, folds included). */
async function pageHeight(page: Page) {
  return page.evaluate(() => {
    const box = document.querySelector('[data-page-frame]')?.getBoundingClientRect()
    return box ? box.y + window.scrollY + box.height : Number.POSITIVE_INFINITY
  })
}

/** FV-35: 1800 px from the md width up, 1700 px on a phone. */
const LIMIT = (width: number) => (width < 768 ? 1700 : 1800)

/** No two visible header cells of a table draw over each other, and each cell's content stays inside it. */
async function expectHeadersApart(page: Page, table: string) {
  const out = await page.evaluate((selector) => {
    const cells = [...document.querySelectorAll(`${selector} thead th`)].filter((n) => (n as HTMLElement).checkVisibility())
    const boxes = cells.map((c) => c.getBoundingClientRect())
    const overlaps: string[] = []
    for (let i = 0; i < cells.length; i++) {
      for (const child of cells[i].querySelectorAll('*')) {
        const b = child.getBoundingClientRect()
        if (b.width > 0 && (b.right > boxes[i].right + 1 || b.left < boxes[i].left - 1)) overlaps.push(`${cells[i].textContent?.trim().slice(0, 20)}: content ${Math.round(b.left)}..${Math.round(b.right)} outside ${Math.round(boxes[i].left)}..${Math.round(boxes[i].right)}`)
      }
      for (let j = i + 1; j < cells.length; j++) if (boxes[i].right > boxes[j].left + 1 && boxes[j].right > boxes[i].left + 1) overlaps.push(`${i} and ${j} intersect`)
    }
    return { count: cells.length, overlaps }
  }, table)
  expect(out.count).toBeGreaterThan(1)
  expect(out.overlaps).toEqual([])
}

// The fixtures draw the full design from made-up facts (`daily=drawn`, `join=on`); production
// today serves neither (`daily=off`, `join=off`), so the same slots read Being built.
for (const facts of ['drawn', 'production'] as const) {
  const state = facts === 'drawn' ? 'lineup=board;plan=internal' : 'lineup=board;daily=off;join=off'
  for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
    for (const [board, url, title] of PAGES) {
      test(`${board} at ${BOARD_VIEWPORTS[viewport]} px, facts ${facts}, draws its board's elements at their sizes`, async ({ page }) => {
        await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE }])
        await page.setViewportSize({ width: BOARD_VIEWPORTS[viewport], height: 900 })
        await page.goto(url)
        await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
        const audit = await expectBoard(page, board, viewport)
        const served = facts === 'drawn' ? 'content' : 'being-built'
        if (board === 'models') {
          if (viewport !== 'phone') expect(audit.states['models.live-slots']).toBe(served)
          expect(audit.states['models.today']).toBe(served)
          expect(audit.states['models.outcomes']).toBe(served)
          // Below lg one row per job shows (then "Show all"), so the not-served result is folded away there.
          if (viewport === 'desktop') expect(audit.states['models.result']).toBe('mixed')
        }
        if (board === 'panel-build') expect(audit.states['panel-build.who-can-join']).toBe(served)
        if (board === 'panel-today') {
          expect(audit.states['panel-today.today-preview']).toBe(facts === 'drawn' ? 'content' : 'being-built')
          if (viewport !== 'phone') expect(audit.states['panel-today.past-days']).toBe(served)
        }
        // One screen plus at most one fold (FV-35): 1800 px at 1440, 1700 px on a phone; Models also at 820.
        if (viewport !== 'tablet' || board === 'models') expect(await pageHeight(page)).toBeLessThanOrEqual(LIMIT(BOARD_VIEWPORTS[viewport]))
        if (board === 'panel-today' && facts === 'drawn') await expectHeadersApart(page, '[data-board-element="panel-today.today-preview"]')
        if (viewport === 'phone') {
          await expectNoOverflow(page)
          for (const [part, ids] of PHONE_PARTS[board] ?? []) {
            await page.goto(`${url}${url.includes('?') ? '&' : '?'}part=${part}`)
            await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
            for (const id of ids) {
              const el = page.locator(`[data-board-element="${id}"]`).filter({ visible: true }).first()
              await expect(el, `${id} on ?part=${part}`).toBeVisible()
              expect(((await el.textContent()) ?? '').trim().length, `${id} has words`).toBeGreaterThan(0)
            }
            expect(await pageHeight(page), `?part=${part} height`).toBeLessThanOrEqual(1700)
            await expectNoOverflow(page)
          }
        }
      })
    }
  }
}

// The narrowest phone the site supports: still one column, nothing clipped, no sideways scroll.
for (const [board, url, title] of PAGES) {
  test(`${board} at 320 px keeps every part inside the page`, async ({ page }) => {
    await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('lineup=board;plan=internal'), url: BASE }])
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(url)
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
    await expectNoOverflow(page)
    expect(await pageHeight(page)).toBeLessThanOrEqual(1700)
    if (board === 'panel-today') await expectHeadersApart(page, '[data-board-element="panel-today.today-preview"]')
    for (const [part] of PHONE_PARTS[board] ?? []) {
      await page.goto(`${url}${url.includes('?') ? '&' : '?'}part=${part}`)
      await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
      await expectNoOverflow(page)
      expect(await pageHeight(page), `?part=${part} height`).toBeLessThanOrEqual(1700)
    }
  })
}

// A long job (`lineup=many`: seven beat models) stays within the length at every width: one row
// per job below the lg width, two from lg up, then "Show all N".
for (const width of [320, 390, 820, 1440]) {
  for (const facts of ['drawn', 'production'] as const) {
    test(`models with seven models in one job at ${width} px, facts ${facts}, caps the rows and stays within ${LIMIT(width)} px`, async ({ page }) => {
      const state = facts === 'drawn' ? 'lineup=many;plan=internal' : 'lineup=many;daily=off;join=off'
      await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE }])
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/lab/models')
      const beat = page.locator('[data-job-group="beat"]')
      await expect(beat).toContainText('7 kept')
      await expect(beat.locator('[data-model-row]').filter({ visible: true })).toHaveCount(width < 1024 ? 1 : 2)
      await expect(beat.locator('[data-show-all]')).toHaveText('Show all 7')
      expect(await pageHeight(page)).toBeLessThanOrEqual(LIMIT(width))
      if (width < 768) await expectNoOverflow(page)
      await beat.locator('[data-show-all]').click()
      await expect(page).toHaveURL(/all=beat/)
      await expect(page.locator('[data-job-group="beat"] [data-model-row]').filter({ visible: true })).toHaveCount(7)
      await page.locator('[data-job-group="beat"] [data-show-fewer]').click()
      await expect(page).not.toHaveURL(/all=beat/)
      await expect(page.locator('[data-job-group="beat"] [data-model-row]').filter({ visible: true })).toHaveCount(width < 1024 ? 1 : 2)
    })
  }
}
