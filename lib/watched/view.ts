/** The list as it is drawn: the figures over it, the order in use, and each company in its place. */
import type { Catalogue } from '../companies/catalogue'
import type { WatchedFigure } from './figures'
import { arrange, orderInUse, withFigures, type Arranged, type ListOrder, type SavedCompany, type WatchedCompany } from './order'
import type { Ranking } from './ranking'

export type Watched = {
  /** The reader's companies, the last one added first. */
  saved: readonly SavedCompany[]
  /** Null while the reader has not changed them: they are those of the ranking. */
  figures: readonly WatchedFigure[] | null
  order: ListOrder
  ranking: Ranking | null
}

export type WatchView = Arranged & {
  companies: readonly WatchedCompany[]
  figures: readonly WatchedFigure[]
  order: ListOrder
}

/** `catalogue` is null until the figures are here: the names, the figures chosen and the order asked for are known before them. */
export function viewOf({ saved, figures, order, ranking }: Watched, catalogue: Catalogue | null): WatchView {
  const shown = (figures ?? ranking ?? []).filter(({ key }) => !catalogue || catalogue.keys.includes(key))
  const companies = withFigures(saved, catalogue)
  const inUse = orderInUse(order, shown, ranking)
  return { companies, figures: shown, order: inUse, ...arrange(companies, inUse, ranking, catalogue) }
}

/** Every row of the list, those that miss a figure after the others. */
export const linesOf = ({ rows, missing }: Arranged) => [...rows, ...missing]

export function hasSameLines(one: Arranged, other: Arranged): boolean {
  const [lines, others] = [linesOf(one), linesOf(other)]
  return one.rows.length === other.rows.length && lines.length === others.length && lines.every(({ ticker }, index) => ticker === others[index]!.ticker)
}
