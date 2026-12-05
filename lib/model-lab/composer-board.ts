import type { CapabilityAvailability, CapabilityBlock, CapabilityJob, FeatureEntry, FeatureFamily } from './capabilities'
import { REPORT_BLOCKS } from './run-report'

/*
 * The pure part of the round-3 composer boards (Composer1..7) that `composer-steps.ts` does
 * not hold: which result blocks a job's report shows, the catalogue bars of the Features step,
 * the selected-features rows, and the walk-forward schedule drawn from the served settings.
 * Everything here reads served fields; where the platform serves nothing the caller draws
 * "Being built" in place.
 */

/* ---------- Job: the report a job shows ---------- */

/** Report blocks the board's chips name, in report order; every `honesty.*` block folds into one "Checks" chip. */
const CHIP_BLOCKS = [
  'outcome.headline',
  'outcome.equity',
  'outcome.wins_losses',
  'outcome.time_to_outcome',
  'outcome.drawdowns',
  'tradability.costs',
  'prediction.predicted_vs_actual',
  'prediction.error_by_size',
  'risk_event.falls_caught',
  'risk_event.false_alarms',
  'risk_event.warning_time',
  'risk_event.calibration',
  'ranking.top_vs_bottom',
  'ranking.rank_ic',
  'ranking.turnover',
] as const

export type ReportChip = Readonly<{ id: string; title: string; availability: CapabilityAvailability | null }>

/**
 * "Report shows" (Composer1 table, Composer7 chips): the job's served `result_blocks` that the
 * board names, with each block's served availability, then one "Checks" chip when the job's
 * report holds any check block. `rest` counts the served blocks the chips leave out.
 */
export function reportChips(job: CapabilityJob, blocks: readonly CapabilityBlock[]): Readonly<{ chips: readonly ReportChip[]; rest: number }> {
  const byId = new Map(blocks.map((b) => [b.id, b] as const))
  const named = CHIP_BLOCKS.filter((id) => job.resultBlocks.includes(id))
  const chips: ReportChip[] = named.map((id) => ({ id, title: chipTitle(job, id), availability: byId.get(id)?.availability ?? null }))
  const checks = job.resultBlocks.filter((id) => id.startsWith('honesty.'))
  if (checks.length > 0) chips.push({ id: 'checks', title: 'Checks', availability: null })
  return { chips, rest: job.resultBlocks.length - named.length - checks.length }
}

function chipTitle(job: CapabilityJob, id: string): string {
  // The headline names what the job measures (Composer1: "Ahead of benchmark" for Beat).
  if (id === 'outcome.headline') return job.id === 'beat' ? 'Ahead of benchmark' : job.id === 'rise' ? 'Hit rate' : 'Headline'
  return REPORT_BLOCKS[id]?.title ?? id
}

/* ---------- Features: the catalogue bars ---------- */

/** The board's names for the catalogue's served sources (BE-40 `source`); an unknown source keeps its id, spaced. */
const SOURCE_WORDS: Readonly<Record<string, string>> = {
  technical: 'Technical',
  cross_sectional: 'Ranks across stocks',
  macro: 'Market and macro',
  return_metric: 'Return measures',
  entity_attribute: 'Company facts',
  composite: 'Composites',
  contextual: 'Context',
}

export type CatalogueRow = Readonly<{
  source: string
  label: string
  /** One tick per feature, in served order: `used` when this draft reads it, `open` when it can be chosen. */
  ticks: readonly Readonly<{ id: string; used: boolean; available: boolean }>[]
  available: number
  notYet: number
}>

/**
 * Composer4 "Catalogue": one row per served source, one tick per feature. "In this run" is
 * the composer's own choice (the base columns plus the chosen families' columns), never the
 * served `in_runs`, which says whether any run ever used it.
 */
export function catalogueRows(catalogue: readonly FeatureEntry[], inRun: ReadonlySet<string>): readonly CatalogueRow[] {
  const order: string[] = []
  const bySource = new Map<string, FeatureEntry[]>()
  for (const entry of catalogue) {
    const source = entry.source ?? 'other'
    if (!bySource.has(source)) {
      bySource.set(source, [])
      order.push(source)
    }
    bySource.get(source)!.push(entry)
  }
  return order.map((source) => {
    const entries = bySource.get(source)!
    const available = entries.filter((e) => e.availability.state === 'available').length
    return {
      source,
      label: SOURCE_WORDS[source] ?? source.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      ticks: entries.map((e) => ({ id: e.id, used: inRun.has(e.id), available: e.availability.state === 'available' })),
      available,
      notYet: entries.length - available,
    }
  })
}

/* ---------- Features: the selected rows ---------- */

export type SelectedFeature = Readonly<{
  id: string
  /** The family the column comes from; null for the base columns every run reads ("Always in"). */
  family: string | null
  /** The served description when the catalogue is served; null otherwise (the cell is Being built). */
  measures: string | null
}>

/** Composer4 "Selected features": the base columns, then each chosen family's served columns, with the catalogue's description when served. */
export function selectedFeatures(baseColumns: readonly string[], families: readonly FeatureFamily[], chosen: readonly string[], catalogue: readonly FeatureEntry[] | null): readonly SelectedFeature[] {
  const described = new Map((catalogue ?? []).map((e) => [e.id, e.description] as const))
  const rows: SelectedFeature[] = baseColumns.map((id) => ({ id, family: null, measures: described.get(id) ?? null }))
  for (const family of families) {
    if (!chosen.includes(family.id)) continue
    for (const id of family.columns) rows.push({ id, family: family.id, measures: described.get(id) ?? null })
  }
  return rows
}

/* ---------- Model: how it is tested ---------- */

export type WalkStep = Readonly<{ learnFrom: number; learnTo: number; testTo: number }>

export type WalkSchedule = Readonly<{
  /** Trading days on the axis: the history asked for, less the sealed months when kept apart. */
  days: number
  /** Trading days sealed at the end (the hold-out), 0 when none. */
  sealed: number
  steps: readonly WalkStep[]
  /** Every step the settings make; `steps` keeps the newest `cap` of them. */
  count: number
  learn: number
  test: number
  embargo: number
}>

/** Trading days in a year, as the platform counts its windows (`train` 1260 = 5 years). */
export const TRADING_DAYS_PER_YEAR = 252

/**
 * Composer5 "How it is tested": the walk-forward windows the served settings describe
 * (history years, learning window, test length, embargo, hold-out months). This is the
 * schedule those settings define, drawn before the run; the run's own folds are served after
 * it (`data.folds`). Rolling window, as the platform runs today. At most `cap` steps drawn.
 */
export function walkSchedule(args: Readonly<{ historyYears: number; train: number; test: number; embargo: number; holdoutMonths: number | null; cap?: number }>): WalkSchedule | null {
  const { historyYears, train, test, embargo, holdoutMonths, cap = 24 } = args
  if (![historyYears, train, test, embargo].every((n) => Number.isFinite(n) && n >= 0) || test <= 0 || train <= 0) return null
  const total = Math.round(historyYears * TRADING_DAYS_PER_YEAR)
  const sealed = holdoutMonths ? Math.round((holdoutMonths / 12) * TRADING_DAYS_PER_YEAR) : 0
  const days = total - sealed
  const steps: WalkStep[] = []
  for (let start = 0; start + train + embargo + test <= days; start += test) {
    steps.push({ learnFrom: start, learnTo: start + train, testTo: start + train + embargo + test })
  }
  if (steps.length === 0) return { days, sealed, steps, count: 0, learn: train, test, embargo }
  // Too many to read: keep the last `cap`, which end at the newest data.
  return { days, sealed, steps: steps.slice(-cap), count: steps.length, learn: train, test, embargo }
}
