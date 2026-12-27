/**
 * The sentences of the watchlist around its figures. The names, periods and reasons of the
 * figures are those of `/companies` (`lib/companies/figures.ts`), and the words of a state are in
 * `lib/state-copy.ts`.
 */
import type { Catalogue } from '../companies/catalogue'
import { valueOf, type FigureKey } from '../companies/contract'
import { FIGURE_WORDS } from '../companies/figures'
import { writeFigure, writeOwn, writeShare } from '../companies/format'
import { middleOf, shareOf, type Direction } from '../companies/order'
import { countCompanies, directionFirst } from '../companies/words'
import type { WatchedFigure } from './figures'
import { onceEach, type ListOrder, type WatchedCompany } from './order'
import type { Ranking } from './ranking'

export const TITLE = 'Watchlist'
export const LEDE = 'Choose up to five figures.'
export const YOUR_COMPANIES = 'Your companies'
export const YOUR_COMPANY = 'Your company'
export const EVERY_COMPANY = 'Every company with the figure'
export const MIDDLE_VALUE = 'The middle value'
/** On a phone the three stand on one line. */
export const KEYS_PHONE = { own: 'Yours', every: 'All companies' } as const
export const CHOOSE_FIGURES = 'Choose figures'
export const USE_RANKING = 'Use your ranking'
export const BUILD_RANKING = 'Build your ranking'
export const MISSING_HEADING = 'Missing a figure'
export const SHOW_ONE = 'Show your company'
export const TAKE_OUT = 'Remove from watchlist'
export const PRICE_YEAR = 'Price · 1Y'
export const SECTOR = 'Sector'
export const LISTED_IN = 'Listed in'
export const LOADING = 'Loading figures'
export const NOT_COUNTED = 'Not counted'
export const ORDER_NAME = { name: { label: 'A to Z' }, added: { label: 'Last added' }, ranking: { label: 'Your ranking' } } as const
/** The company is not one of those the site has figures for: a fund, or a new listing. */
export const NO_FIGURES = 'Figures not available'
export const NO_FIGURES_WHY = 'We have no figures for this company'

/** "How the order works", under the list in the order of the ranking. */
export const METHOD = [
  'It is the order of your ranking, for the companies on this list.',
  'Each figure gives a company a number from 0 to 100: the share of all other companies behind it, in your direction. Equal companies count half.',
  'Your weights average those numbers. The highest average comes first.',
  'Companies missing a figure are listed after the others.',
] as const

export const SOURCES = 'Figures from company filings and Yahoo Finance.'

/** What is the reader's in the list; null while nothing is chosen. */
export function ownChoice(figures: number, order: ListOrder): string | null {
  if (figures === 0) return null
  return order.by === 'ranking' || order.by === 'figure' ? 'You chose the figures and the order.' : 'You chose the figures.'
}

/** The side a sentence about a figure speaks of: the reader's own in the order of the ranking, and "higher" in every other. */
export const sideOf = (key: FigureKey, order: ListOrder, ranking: Ranking | null): Direction =>
  (order.by === 'ranking' && ranking?.find((rule) => rule.key === key)?.direction) || 'high'

/** What a screen reader hears when the list takes another order. */
export function orderAloud(order: ListOrder): string {
  if (order.by === 'figure') return `${FIGURE_WORDS[order.key].name}, ${directionFirst(order.direction).toLowerCase()}`
  return { name: 'A to Z', added: 'Last added first', ranking: 'In the order of your ranking' }[order.by]
}

export const shownAloud = (key: FigureKey, companies: number) => `${FIGURE_WORDS[key].name} shown for ${countCompanies(companies)}`
export const removedAloud = (name: string) => `${name} removed`
export const backAloud = (name: string) => `${name} is back`
export const addedAloud = (name: string) => `${name} added`
export const CLEARED = 'Figures cleared'
export const REMOVING = 'Removing…'
export const SAVING = 'Saving…'

/** "Also counts P/E 30%": the figures of the ranking that the list does not show. */
export function alsoCounts(ranking: Ranking, figures: readonly WatchedFigure[]): string | null {
  const unseen = ranking.filter(({ key }) => !figures.some((figure) => figure.key === key))
  if (unseen.length === 0) return null
  return `Also counts ${unseen.map((rule) => `${FIGURE_WORDS[rule.key].name} ${writeShare(shareOf(rule, ranking))}`).join(', ')}`
}

/** A crowd in one sentence: how many companies, the middle value, and the lowest and highest of the reader's own, by name. */
export function crowdAloud(catalogue: Catalogue, key: FigureKey, list: readonly WatchedCompany[]): string {
  const spread = catalogue.spreads[key]!
  const own = onceEach(list)
    .flatMap(({ name, company }) => {
      const value = company && valueOf(company, key)
      return value === null ? [] : [{ name, value }]
    })
    .sort((a, b) => a.value - b.value || a.name.localeCompare(b.name, 'en'))
  const who = (value: number) => {
    const [first, ...others] = own.filter((one) => one.value === value)
    return `${writeOwn(key, value)}, ${first!.name}${others.length > 0 ? ` and ${others.length} more` : ''}`
  }
  const { name } = FIGURE_WORDS[key]
  if (spread.length === 0) return `${name}, no company has it`
  const [low, high] = [own[0]?.value, own.at(-1)?.value]
  const yours = low === undefined || high === undefined ? 'None of yours has this figure' : low === high ? `Yours ${who(low)}` : `Yours from ${who(low)}, to ${who(high)}`
  return `${name}, ${countCompanies(spread.length)}, middle ${writeFigure(key, middleOf(spread))}. ${yours}`
}
