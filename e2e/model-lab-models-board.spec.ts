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

async function pageHeight(page: Page) {
  return page.evaluate(() => document.querySelector('[data-page-frame]')?.getBoundingClientRect().bottom ?? 0)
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
          expect(audit.states['models.result']).toBe('mixed')
        }
        if (board === 'panel-build') expect(audit.states['panel-build.who-can-join']).toBe(served)
        if (board === 'panel-today') {
          expect(audit.states['panel-today.today-preview']).toBe(facts === 'drawn' ? 'content' : 'being-built')
          if (viewport !== 'phone') expect(audit.states['panel-today.past-days']).toBe(served)
        }
        // One screen plus at most one fold (FV-35): 1800 px on a desktop, 1700 px on a phone.
        if (viewport === 'desktop') expect(await pageHeight(page)).toBeLessThanOrEqual(1800)
        if (viewport === 'phone') {
          expect(await pageHeight(page)).toBeLessThanOrEqual(1700)
          await expectNoOverflow(page)
          for (const [part, ids] of PHONE_PARTS[board] ?? []) {
            await page.goto(`${url}${url.includes('?') ? '&' : '?'}part=${part}`)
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
    for (const [part] of PHONE_PARTS[board] ?? []) {
      await page.goto(`${url}${url.includes('?') ? '&' : '?'}part=${part}`)
      await expectNoOverflow(page)
    }
  })
}
