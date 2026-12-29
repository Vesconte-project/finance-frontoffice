/**
 * The figures over the watchlist: up to five, A to Z, each with its colour. A figure of the
 * reader's ranking wears here the colour it has there, whenever it is chosen.
 */
import { MOST_FIGURES, SLOTS, type Slot } from '../companies/choice'
import type { FigureKey } from '../companies/contract'

export type WatchedFigure = { key: FigureKey; slot: Slot }

/** A figure of the ranking takes its colour there; the one that was wearing it takes the colour left behind. */
export function inRankingColours(figures: readonly WatchedFigure[], ranking: readonly WatchedFigure[]): readonly WatchedFigure[] {
  return ranking.reduce((now, { key, slot }) => {
    const left = now.find((figure) => figure.key === key)?.slot
    if (!left || left === slot) return now
    return now.map((figure) => (figure.key === key ? { ...figure, slot } : figure.slot === slot ? { ...figure, slot: left } : figure))
  }, figures)
}

export function withFigure(figures: readonly WatchedFigure[], key: FigureKey, ranking: readonly WatchedFigure[]): readonly WatchedFigure[] {
  if (figures.length >= MOST_FIGURES || figures.some((figure) => figure.key === key)) return figures
  const free = SLOTS.filter((slot) => !figures.some((figure) => figure.slot === slot))
  const slot = free.find((one) => !ranking.some((figure) => figure.slot === one)) ?? free[0]!
  const sorted = [...figures, { key, slot }].sort((a, b) => (a.key < b.key ? -1 : 1))
  return inRankingColours(sorted, ranking)
}

export const withoutFigure = (figures: readonly WatchedFigure[], key: FigureKey) => figures.filter((figure) => figure.key !== key)
