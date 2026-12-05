import type { ThesisSummary } from './contract'
import { thesisFamily } from './lab-home'
import type { ModelSummary } from './models'
import type { JoinGroup, JoinModel, PanelJoin } from './panel-join'
import { MODEL_OPTIONS } from './params'
import { BENCHMARK_OPTIONS } from './thesis-sentence'
import { percent } from './runs-view'

/*
 * One kept model's row on the Models page (round-3 Models board), from three served reads
 * made once each: `/models`, `/theses` (the thesis line) and, when served, BE-42
 * who-can-join. Nothing is fetched per model.
 *
 * The thesis line's numbers are its latest completed single-variant run (finance-backend
 * `summary_performance`). They are this model's own numbers only when that run IS the model's
 * run (`thesis.testId === model.testId`; a single-variant run has one variant). Otherwise the
 * result stays "Being built": it is never borrowed from another run.
 *
 * UNITS: `returnAfterCosts` and `benchmarkReturn` are PERCENT and `excessPoints` POINTS, as
 * served. Format with `percent` (`runs-view.ts`), never `pct` (which takes a fraction).
 */

export type ModelResult = Readonly<{
  returnAfterCosts: number
  benchmarkReturn: number | null
  excessPoints: number | null
  sparkline: Readonly<{ thesis: readonly number[]; benchmark: readonly number[] }> | null
  benchmark: string
}>

export type ModelRowView = Readonly<{
  model: ModelSummary
  /** The thesis's family, for the mark ("Momentum"), from the served sentence. */
  family: string
  /** The model kind ("Gradient boosting"), only from this model's own run. */
  kind: string | null
  horizonDays: number | null
  assets: readonly string[] | null
  result: ModelResult | null
}>

const MODEL_NAME: ReadonlyMap<string, string> = new Map(MODEL_OPTIONS)

/** "SPY" from the sentence's benchmark choice (`S&P 500 (SPY)`), or "benchmark" when it names no symbol. */
export function benchmarkSymbol(thesis: Pick<ThesisSummary, 'sentence'> | null | undefined): string {
  const hint = BENCHMARK_OPTIONS.find((o) => o.key === thesis?.sentence?.benchmark)?.hint ?? ''
  return /\(([A-Z]{2,5})\)/.exec(hint)?.[1] ?? 'benchmark'
}

export function joinModels(join: PanelJoin | null): ReadonlyMap<string, JoinModel> {
  return new Map(join?.state === 'available' ? join.models.map((m) => [m.id, m]) : [])
}

export function modelRow(model: ModelSummary, thesis: ThesisSummary | undefined, joined: JoinModel | undefined): ModelRowView {
  const own = !!thesis && !!thesis.testId && thesis.testId === model.testId
  const kinds = own ? thesis.models ?? null : null
  const horizons = own ? thesis.horizons ?? null : null
  const result: ModelResult | null =
    own && thesis.returnAfterCosts !== null
      ? {
          returnAfterCosts: thesis.returnAfterCosts,
          benchmarkReturn: thesis.benchmarkReturn,
          excessPoints: thesis.excessPoints ?? null,
          sparkline: thesis.sparkline,
          benchmark: benchmarkSymbol(thesis),
        }
      : null
  return {
    model,
    family: thesisFamily(thesis),
    kind: kinds?.length === 1 ? MODEL_NAME.get(kinds[0]) ?? null : null,
    // BE-42's fact first (the kept run's own draft), then this model's own run.
    horizonDays: joined?.horizonDays ?? (horizons?.length === 1 ? horizons[0] : null),
    assets: joined?.stocks?.assets ?? (own ? thesis.assets : null),
    result,
  }
}

/** The largest who-can-join group of a job, the one its panel row describes. */
export function panelGroup(join: PanelJoin | null, job: string | null): JoinGroup | null {
  if (join?.state !== 'available' || !job) return null
  return join.groups.find((g) => g.job === job) ?? null
}

/** Rows whose statement or stocks hold the search, case blind. */
export function searchRows(rows: readonly ModelRowView[], query: string | null | undefined): readonly ModelRowView[] {
  const q = query?.trim().toLowerCase()
  if (!q) return rows
  return rows.filter((r) => r.model.statement.toLowerCase().includes(q) || (r.assets ?? []).some((a) => a.toLowerCase().includes(q)))
}

/** "+11.7 pts": points ahead of the benchmark, as served (points, never rescaled). */
export const pointsText = (points: number): string => `${percent(points).replace('%', '')} pts`
