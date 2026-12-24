/**
 * The reader's companies in the order the reader asked for. In a ranking they stand in the order
 * they have among all the companies, and not only among themselves.
 */
import type { Catalogue } from '../companies/catalogue'
import { valueOf, type Company, type FigureKey } from '../companies/contract'
import { orderCompanies, type Direction, type Rule } from '../companies/order'
import type { WatchedFigure } from './figures'
import type { Ranking } from './ranking'

/**
 * A company as the reader saved it: by one of its listings. The name is null when the list does not
 * know it; one saved with the star of its own page has the name it goes by there.
 */
export type SavedCompany = { ticker: string; name: string | null; onItsPage?: string | null }

export type WatchedCompany = {
  ticker: string
  name: string
  /** Its figures, and its place among all the companies; null when it is not one of them. */
  company: Company | null
  place: number | null
}

export type ListOrder = { by: 'name' | 'added' | 'ranking' } | { by: 'figure'; key: FigureKey; direction: Direction }
export type Arranged = { rows: readonly WatchedCompany[]; missing: readonly WatchedCompany[] }

/** The company's own name, or its code when nothing knows one. */
export const nameOf = ({ ticker, name, onItsPage }: SavedCompany, catalogue: Catalogue | null) => name ?? catalogue?.find(ticker)?.name ?? onItsPage ?? ticker

export function withFigures(list: readonly SavedCompany[], catalogue: Catalogue | null): WatchedCompany[] {
  return list.map((saved) => {
    const { ticker } = saved
    const company = catalogue?.find(ticker) ?? null
    return { ticker, name: nameOf(saved, catalogue), company, place: company && catalogue!.placeOf(company.symbol) }
  })
}

/** Each company with figures once: two of its listings can be on the list. */
export const onceEach = (list: readonly WatchedCompany[]) =>
  list.filter(({ place }, index) => place !== null && list.findIndex((other) => other.place === place) === index)

/** The place that comes with a company is that of its main listing: for one saved by another, it is not known. */
export const placeKnown = ({ ticker, company }: WatchedCompany): Company | null =>
  company && ticker !== company.symbol ? { ...company, exchange: null, exchangeMic: null } : company

export const isSameOrder = (one: ListOrder, other: ListOrder) =>
  one.by === other.by && (one.by !== 'figure' || (other.by === 'figure' && one.key === other.key && one.direction === other.direction))

/** An order that is known without the figures. */
export const isPlain = ({ by }: ListOrder) => by === 'name' || by === 'added'

const BY_NAME: ListOrder = { by: 'name' }

/** What was asked for, while it still holds: a figure orders the list only from its own column, and a ranking while there is one. */
export function orderInUse(order: ListOrder, figures: readonly WatchedFigure[], ranking: Ranking | null): ListOrder {
  if (order.by === 'figure') return figures.some(({ key }) => key === order.key) ? order : BY_NAME
  if (order.by === 'ranking') return ranking && figures.length > 0 ? order : BY_NAME
  return order
}

/** The rules that place a company, or null where the name or the day it was added does. */
export function rulesIn(order: ListOrder, ranking: Ranking | null): readonly Rule[] | null {
  if (order.by === 'figure') return [{ key: order.key, direction: order.direction, weight: 1 }]
  return order.by === 'ranking' ? ranking : null
}

/** `list` comes with the last company added first. */
export function arrange(list: readonly WatchedCompany[], order: ListOrder, ranking: Ranking | null, catalogue: Catalogue | null): Arranged {
  if (order.by === 'added') return { rows: list, missing: [] }
  const byName = [...list].sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const rules = rulesIn(order, ranking)
  if (!rules || !catalogue) return { rows: byName, missing: [] }
  const positions = new Map(orderCompanies(catalogue.companies, catalogue.spreads, rules).rows.map(({ company, position }) => [company, position]))
  const positionOf = ({ company }: WatchedCompany) => (company ? positions.get(company) : undefined)
  return {
    // The sort is stable, so companies that share a position stay A to Z.
    rows: byName.filter((one) => positionOf(one) !== undefined).sort((a, b) => positionOf(a)! - positionOf(b)!),
    missing: byName.filter((one) => positionOf(one) === undefined),
  }
}

/** The figures an order counts that a company does not have and the list does not show. */
export function missingUnseen(company: Company | null, order: ListOrder, ranking: Ranking | null, figures: readonly WatchedFigure[]): FigureKey[] {
  if (!company || order.by !== 'ranking') return []
  return (ranking ?? []).flatMap(({ key }) => (valueOf(company, key) === null && !figures.some((figure) => figure.key === key) ? [key] : []))
}
