import { expect, type Locator, type Page } from '@playwright/test'
import { companyFiguresFixture } from './companies.mjs'

/* The ranking the reader builds (/companies), as its two browser specs work it. */

export type Direction = 'Higher' | 'Lower'
export type Pick = [name: string, direction: Direction, weight?: number]
export type Company = { symbol: string; otherSymbols: string[]; name: string; values: Record<string, { value: number | null; source: string | string[] | null; reason: string | null }> }

export const ANSWER = companyFiguresFixture() as { companies: Company[] }
/** The same answer, with another source in the place of Yahoo. */
export function fromAnother(answer: typeof ANSWER): typeof ANSWER {
  const named = (source: string | string[] | null) => (source === 'yahoo' ? 'Another source' : source === 'both' ? ['Another source', 'filings'] : source)
  return { ...answer, companies: answer.companies.map((one) => ({ ...one, values: Object.fromEntries(Object.entries(one.values).map(([key, value]) => [key, { ...value, source: named(value.source) }])) })) }
}
export const THREE: Pick[] = [['Net margin', 'Higher', 5], ['P/E', 'Lower', 3], ['Revenue growth', 'Higher', 2]]
export const TWO = THREE.slice(0, 2)
export const PHONE = { width: 390, height: 844 }
export const DESK = { width: 1440, height: 1000 }

export const figure = (page: Page, name: string) => page.getByRole('button', { name: `Choose ${name}`, exact: true })
export const remove = (page: Page, name: string) => page.getByRole('button', { name: `Remove ${name}`, exact: true })
export const direction = (page: Page, name: string, to: Direction) =>
  page.getByRole('radiogroup', { name: `${name}: which comes first` }).getByRole('radio', { name: new RegExp(`^${to}`) })
export const weight = (page: Page, name: string) => page.getByRole('textbox', { name: `${name}: weight` })
export const count = (page: Page) => page.locator('[data-list-heading] h2')
export const title = (page: Page) => page.getByRole('heading', { level: 1 })
export const rows = (page: Page) => page.locator('[data-list] ol').first().locator('> li')
export const company = (page: Page, symbol: string) => page.locator(`[data-company="${symbol}"]`)
export const symbols = (page: Page, many = 12) =>
  rows(page).evaluateAll((items, last) => items.slice(0, last).map((item) => item.getAttribute('data-company')!), many)
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

export async function open(page: Page, { viewport = DESK, still = true, figures = 8 } = {}) {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  if (figures !== 8) await page.route('**/api/companies/figures', (route) => route.fulfill({ json: companyFiguresFixture({ figures }) }))
  await page.setViewportSize(viewport)
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/companies')
  await expect(count(page)).toHaveText(`${ANSWER.companies.length} companies, A to Z`)
}

/** Chooses each figure with its direction, then types the weights. */
export async function build(page: Page, picks: readonly Pick[]) {
  for (const [name, to] of picks) {
    await figure(page, name).click()
    await direction(page, name, to).click()
  }
  for (const [name, , number] of picks) if (number !== undefined) await weight(page, name).fill(String(number))
  if (picks.length > 1) await weight(page, picks.at(-1)![0]).press('Enter')
  await expect(count(page)).toHaveText(/^\d+ compan(y|ies)$/)
}

/** The order by the rule itself, written apart from the page: pairs of companies, one by one. */
export function orderOf(picks: readonly [key: string, best: 1 | -1, weight: number][]) {
  const full = ANSWER.companies.filter(({ values }) => picks.every(([key]) => values[key]!.value !== null))
  const total = picks.reduce((sum, [, , each]) => sum + each, 0)
  const points = full.map(({ symbol, name, values }) => ({
    symbol,
    name,
    average: picks.reduce((sum, [key, best, each]) => {
      const others = ANSWER.companies.filter((other) => other.symbol !== symbol && other.values[key]!.value !== null)
      const behind = others.reduce((ahead, other) => {
        const gap = (values[key]!.value! - other.values[key]!.value!) * best
        return ahead + (gap > 0 ? 1 : gap === 0 ? 0.5 : 0)
      }, 0)
      return sum + (each / total) * ((100 * behind) / others.length)
    }, 0),
  }))
  return points.sort((a, b) => b.average - a.average || (a.name < b.name ? -1 : 1)).map(({ symbol }) => symbol)
}

/** Direction and weight of one figure never reach into the next one. */
export const crowded = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-figure][data-chosen]')].filter((figure) => {
  const edge = figure.getBoundingClientRect().right + 1
  return [...figure.querySelectorAll('[role="radiogroup"], input')].some((control) => control.getBoundingClientRect().right > edge)
}).map((figure) => figure.dataset.figure))
export const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Nothing stands over the first letters. */
export const uncovered = (locator: Locator) => locator.evaluate((element) => {
  const { left, top, height } = element.getBoundingClientRect()
  return [2, height - 2].every((down) => element.contains(document.elementFromPoint(left + 4, top + down)))
})
