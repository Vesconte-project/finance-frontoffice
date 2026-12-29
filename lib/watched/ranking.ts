/**
 * "Your ranking" on the watchlist: the one `/companies` shows in this tab, or the saved one when
 * the tab has none. It is only read here. Its colours are the ones it was kept with.
 */
import { restoreChoice, rulesOf, type ChosenFigure } from '../companies/choice'
import type { FigureKey } from '../companies/contract'
import { readSaved, readWork } from '../companies/keep'
import type { Rule } from '../companies/order'
import type { WatchedFigure } from './figures'

export type RankingFigure = WatchedFigure & Rule
export type Ranking = readonly RankingFigure[]

function rankingOf(stored: readonly ChosenFigure[], offered: readonly FigureKey[], counted: readonly FigureKey[] = []): Ranking | null {
  const { choice } = restoreChoice(stored, offered, counted)
  const rules = rulesOf(choice)
  const ranking = rules.map((rule) => ({ ...rule, slot: choice.chosen.find((figure) => figure.key === rule.key)!.slot }))
  return ranking.length > 0 ? ranking : null
}

export function keptRanking(offered: readonly FigureKey[]): Ranking | null {
  const work = readWork()?.choice
  return (work ? rankingOf(work.chosen, offered, work.counted) : null) ?? rankingOf(readSaved() ?? [], offered)
}
