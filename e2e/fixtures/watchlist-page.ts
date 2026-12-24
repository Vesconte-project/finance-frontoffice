import { expect, type Page } from '@playwright/test'
import type { FigureKey } from '../../lib/companies/contract'
import { SAMPLE_WATCHLISTS } from '../../lib/qa/watchlist-sample'
import { ANSWER, DESK, type Company } from './companies-page'

/* The watchlist over made-up companies (/qa/watchlist), as its browser spec works it. */

export const SAVED = SAMPLE_WATCHLISTS.many
export const NAMES = SAVED.map(({ name }) => name!).sort((a, b) => a.localeCompare(b, 'en'))
/** What /companies keeps: net margin 5, P/E 3, revenue growth 2, each with its colour. */
export const RANKING = [
  { key: 'netMargin', slot: 1, direction: 'high', typed: '5' },
  { key: 'priceToEarnings', slot: 2, direction: 'low', typed: '3' },
  { key: 'revenueGrowth', slot: 3, direction: 'high', typed: '2' },
] as const
export const KEPT = 'vesconte:companies-saved'

export const list = (page: Page) => page.getByRole('table', { name: 'Your companies' })
export const row = (page: Page, ticker: string) => list(page).locator(`[data-company="${ticker}"]`)
export const names = (page: Page) => list(page).locator('[data-company]').evaluateAll((rows) => rows.map((one) => one.querySelector('[role="rowheader"] button span span')!.textContent))
export const columns = (page: Page) => page.locator('[data-column]').evaluateAll((all) => all.map((one) => one.getAttribute('data-column')))
export const order = (page: Page, by: 'A to Z' | 'Last added' | 'Your ranking') => page.getByRole('radiogroup', { name: 'Order', exact: true }).getByRole('radio', { name: by })
export const show = (page: Page, figure: string) => page.getByRole('button', { name: `Show ${figure}`, exact: true })

export const companyOf = (ticker: string): Company => ANSWER.companies.find(({ symbol }) => symbol === ticker)!
export const valueOf = (ticker: string, key: FigureKey) => companyOf(ticker).values[key]!.value

type Opened = {
  sample?: keyof typeof SAMPLE_WATCHLISTS
  /** What this browser keeps of /companies. */
  ranking?: readonly object[] | null
  viewport?: { width: number; height: number }
  still?: boolean
}

export async function openWatchlist(page: Page, { sample = 'many', ranking = RANKING, viewport = DESK, still = true }: Opened = {}) {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.setViewportSize(viewport)
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' })
  // Once: a refresh finds what the page left.
  await page.addInitScript(([key, kept]) => {
    if (window.localStorage.getItem('spec') === null && kept) window.localStorage.setItem(key!, kept)
    window.localStorage.setItem('spec', '')
  }, [KEPT, ranking && JSON.stringify(ranking)])
  await page.goto(`/qa/watchlist?list=${sample}`)
  if (sample !== 'none') await expect(page.locator('[data-watchlist-stage] [data-figures]')).not.toHaveAttribute('data-figures', 'loading')
}
