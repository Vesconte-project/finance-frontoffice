import type { AuditMetric, AuditTest, DetailImportance, DetailRowFilter, ExecutionMode, RowFilterCode, RowFilterReason, TimingAt, TimingInput, TimingRole, TimingStop } from './contract'

/*
 * Run page blocks 5 (Why) and 7 (Data): how served rows are laid out, and their words.
 * Nothing here is a new figure. A median or a range places marks on a track; the
 * numbers printed are the served ones. Closed sets (checked by the parser) have words
 * for every member; only the backend's open text falls back to its own words.
 */

/** Open text as plain words when the page has none for it: `some_new_reason` → "some new reason". */
export function asWritten(code: string): string {
  return code.replace(/[_.]+/g, ' ').trim()
}

/* ---------- A2: one dot-and-range per input across folds ---------- */

export type InputRange = Readonly<{
  feature: string
  values: readonly number[]
  median: number
  min: number
  max: number
  /** `+` or `−` when every fold agrees, `±` when the sign flips; null when the source carries no sign. */
  sign: '+' | '−' | '±' | null
  /** Folds, from the last, whose sign differs from the median's; 0 when the weights carry no sign. */
  lostSignIn: number
}>

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/*
 * What each importance source measures (finance-ml-lab `extract_model_feature_importance`).
 * `coef_` is served as the coefficient's size (|coef|, averaged over classes), so neither
 * source carries a direction today. The sign column follows the source, never a negative
 * value turning up: a signed source would be added here once the engine serves one.
 */
const SOURCE_WORDS: Readonly<Record<string, string>> = {
  feature_importances_: 'the model’s own importance score',
  coef_: 'coefficient size',
}
export const SIGNED_SOURCES: ReadonlySet<string> = new Set()
export const sourceWords = (source: string) => SOURCE_WORDS[source] ?? asWritten(source)
/** Whether the page knows what a source measures; an unknown one gets "Not known" for its sign. */
export const knownSource = (source: string) => source in SOURCE_WORDS || SIGNED_SOURCES.has(source)

/**
 * Every input's weights across folds, the steadiest-and-largest first (by median).
 * Weights carry a sign only when every row's source is one that has a direction.
 */
export function inputRanges(rows: readonly DetailImportance[], signedSources: ReadonlySet<string> = SIGNED_SOURCES): { inputs: InputRange[]; folds: number; signed: boolean; sources: string[] } {
  const signed = rows.length > 0 && rows.every((r) => signedSources.has(r.source))
  const byFeature = new Map<string, { fold: number; value: number }[]>()
  for (const r of rows) byFeature.set(r.feature, [...(byFeature.get(r.feature) ?? []), { fold: r.foldIndex, value: r.importance }])
  const inputs = [...byFeature.entries()].map(([feature, cells]) => {
    const ordered = [...cells].sort((a, b) => a.fold - b.fold)
    const values = ordered.map((c) => c.value)
    const m = median(values)
    const pos = values.every((v) => v >= 0)
    const neg = values.every((v) => v <= 0)
    let lost = 0
    if (signed && m !== 0) {
      for (let k = values.length - 1; k >= 0 && Math.sign(values[k]) !== Math.sign(m); k--) lost++
    }
    return { feature, values, median: m, min: Math.min(...values), max: Math.max(...values), sign: signed ? (pos ? '+' : neg ? '−' : '±') : null, lostSignIn: lost } as InputRange
  })
  inputs.sort((a, b) => Math.abs(b.median) - Math.abs(a.median) || a.feature.localeCompare(b.feature))
  return { inputs, folds: new Set(rows.map((r) => r.foldIndex)).size, signed, sources: [...new Set(rows.map((r) => r.source))] }
}

/* ---------- L1: measured → published → used → traded ---------- */

export const STOPS = ['measured', 'published', 'used', 'traded'] as const
export type StopName = (typeof STOPS)[number]

export const STOP_WORDS: Readonly<Record<StopName, string>> = {
  measured: 'Measured',
  published: 'Published',
  used: 'Used',
  traded: 'Traded',
}

const AT_WORDS: Readonly<Record<TimingAt, string>> = { close: 'at the close', open: 'at the open', decision: 'at the decision' }
export const atWords = (at: TimingAt) => AT_WORDS[at]

export const ON_TRACK = ['measured', 'used', 'traded'] as const
export type TrackStop = (typeof ON_TRACK)[number]

/**
 * Where each placed moment sits, in sessions from the measured row (0). The served data
 * gives each moment a session and says close, open or decision, but not how those relate
 * in time within one session (lag 0 puts "used" in the same session as "measured"). So a
 * session keeps its moments in the served order, measured → used → traded, spaced evenly
 * inside it: never reordered, and two moments at the same time never cover each other.
 */
export function trackPlaces(stops: Readonly<Record<TrackStop, TimingStop | null>>): Partial<Record<TrackStop, number>> {
  const out: Partial<Record<TrackStop, number>> = {}
  const placed = ON_TRACK.filter((s) => stops[s])
  for (const s of placed) {
    const session = stops[s]!.session
    const same = placed.filter((o) => stops[o]!.session === session)
    out[s] = session + (same.indexOf(s) + 1) / (same.length + 1)
  }
  return out
}

export type TimingGroup = Readonly<{
  names: readonly string[]
  role: TimingRole
  stops: Readonly<Record<StopName, TimingStop | null>>
  /** The reason for each stop that is null. */
  missing: Readonly<Partial<Record<StopName, string>>>
}>

/** Inputs with the same four moments share one row, features before context; names keep the served order. */
export function timingGroups(inputs: readonly TimingInput[]): TimingGroup[] {
  const groups: { key: string; names: string[]; role: TimingRole; stops: Record<StopName, TimingStop | null>; missing: Partial<Record<StopName, string>> }[] = []
  for (const input of inputs) {
    const stops = { measured: input.measured, published: input.published, used: input.used, traded: input.traded }
    const missing: Partial<Record<StopName, string>> = {}
    for (const s of STOPS) if (!stops[s]) missing[s] = input.unavailable[s] ?? 'not_recorded'
    const key = JSON.stringify([input.role, STOPS.map((s) => (stops[s] ? [stops[s]!.session, stops[s]!.at] : missing[s]))])
    const found = groups.find((g) => g.key === key)
    if (found) found.names.push(input.name)
    else groups.push({ key, names: [input.name], role: input.role, stops, missing })
  }
  const rank = (role: TimingRole) => (role === 'feature' ? 0 : 1)
  return groups.sort((a, b) => rank(a.role) - rank(b.role)).map(({ names, role, stops, missing }) => ({ names, role, stops, missing }))
}

/** The last session any input reaches, at least one: the axis runs from session 0 to it. */
export function lastSession(groups: readonly TimingGroup[]): number {
  return Math.max(1, ...groups.flatMap((g) => STOPS.map((s) => g.stops[s]?.session ?? 0)))
}

const EXECUTION_WORDS: Readonly<Record<ExecutionMode, string>> = {
  signal_close: 'Same close as the signal',
  next_close: 'Next close',
  next_open: 'Next open',
}
export const executionWords = (mode: ExecutionMode) => EXECUTION_WORDS[mode]

const DECISION_WORDS: Readonly<Record<string, string>> = { observation_timestamp: 'When the row was observed' }
export const decisionWords = (policy: string) => DECISION_WORDS[policy] ?? asWritten(policy)

/* ---------- Q2: rows dropped by each filter ---------- */

const FILTER_WORDS: Readonly<Record<RowFilterCode, string>> = {
  feature_selection: 'Stocks in the run',
  incomplete_rows: 'Complete rows',
  test_windows: 'In a finished test window',
}
const FILTER_REASON_WORDS: Readonly<Record<RowFilterReason, string>> = {
  entity_not_in_run: 'stock not in this run',
  missing_feature_label_or_lag: 'an input, the outcome or the lag was missing',
  not_in_a_completed_test_window: 'outside every finished test window',
}
export const filterWords = (f: DetailRowFilter) => FILTER_WORDS[f.filter]
export const filterReasonWords = (f: DetailRowFilter) => FILTER_REASON_WORDS[f.reason]

/** The first count read and the last left, when both were served; never a sum of the drops. */
export function rowsEnds(rows: readonly DetailRowFilter[]): { first: number | null; last: number | null } {
  return { first: rows[0]?.rowsIn ?? null, last: rows[rows.length - 1]?.rowsOut ?? null }
}

/* ---------- The tests that tried to break it (leakage audit, data only) ---------- */

export function auditTestWords(t: AuditTest): string {
  switch (t.test) {
    case 'permutation':
      return 'Scores shuffled across days'
    case 'shuffled_labels':
      return 'Outcomes shuffled'
    case 'label_shift':
      return t.shiftDays !== null ? `Outcome moved ${t.shiftDays} ${t.shiftDays === 1 ? 'session' : 'sessions'}` : 'Outcome moved'
    case 'input_delay':
      return t.shiftDays !== null ? `Inputs ${t.shiftDays} ${t.shiftDays === 1 ? 'session' : 'sessions'} late` : 'Inputs late'
    case 'planted_future_input':
      return 'A future input planted'
  }
}

/* The engine's reasons today (finance-backend PLACEBO_REASONS). The field is open text: another code is shown as written. */
const AUDIT_REASON_WORDS: Readonly<Record<string, string>> = {
  not_walk_forward: 'Needs test windows',
  no_prediction_rows: 'No predictions to score',
  too_few_rows: 'Too few rows',
  metric_undefined: 'Score cannot be worked out',
  over_compute_budget: 'Too costly to run',
  refit_limit: 'Too many reruns needed',
  no_fold_fitted: 'No window could be trained',
  label_not_shiftable: 'Outcome cannot be moved',
  audit_not_available: 'Scan for future data could not run',
  engine_error: 'Failed while running',
  label_rebuilt_by_fitter: 'Outcome is rebuilt in each window',
}
export const auditReasonWords = (reason: string | null) => (reason ? AUDIT_REASON_WORDS[reason] ?? asWritten(reason) : 'No reason given')

const METRIC_WORDS: Readonly<Record<AuditMetric, string>> = { roc_auc: 'AUC', spearman: 'Rank correlation' }
export const metricWords = (metric: AuditMetric) => METRIC_WORDS[metric]

/**
 * Two questions, two scales. Tests that break the link (shuffle the scores or the
 * outcomes, move the outcome) are read against their null spread; tests that move the
 * inputs (late, or a future one planted) are read against the score as run.
 */
export type AuditGroup = 'null' | 'inputs'
export const auditGroup = (t: AuditTest): AuditGroup => (t.test === 'input_delay' || t.test === 'planted_future_input' ? 'inputs' : 'null')
export const AUDIT_GROUP_WORDS: Readonly<Record<AuditGroup, string>> = {
  null: 'The link to the outcome broken on purpose',
  inputs: 'The inputs moved in time',
}

/** Where chance sits on each score, by definition: the scale always reaches it, even on a row that serves no chance. */
const METRIC_CHANCE: Readonly<Record<AuditMetric, number>> = { roc_auc: 0.5, spearman: 0 }
export const metricChance = (metric: AuditMetric) => METRIC_CHANCE[metric]

/** The values a row puts on its track: draws and the outer quantiles, observed, baseline and chance. */
function trackValues(t: AuditTest): number[] {
  const out: number[] = t.metric ? [METRIC_CHANCE[t.metric]] : []
  for (const v of [t.observed, t.baseline, t.chance]) if (v !== null) out.push(v)
  if (t.null) {
    out.push(t.null.mean)
    if (t.null.quantiles) out.push(t.null.quantiles.q01, t.null.quantiles.q99)
    if (t.null.draws) out.push(...t.null.draws)
  }
  return out
}

export const scaleKey = (t: AuditTest) => `${auditGroup(t)}:${t.metric ?? ''}`

/**
 * One scale per group and score: the rows of a group share it, so a strip can be read
 * against its neighbours. Padded a little so marks at the ends stay whole.
 */
export function auditScales(tests: readonly AuditTest[]): Map<string, { lo: number; hi: number }> {
  const scales = new Map<string, { lo: number; hi: number }>()
  for (const t of tests) {
    if (!t.metric) continue
    const values = trackValues(t)
    if (!values.length) continue
    const prev = scales.get(scaleKey(t))
    scales.set(scaleKey(t), { lo: Math.min(prev?.lo ?? Infinity, ...values), hi: Math.max(prev?.hi ?? -Infinity, ...values) })
  }
  for (const [k, s] of scales) {
    const pad = Math.max(1e-6, (s.hi - s.lo) * 0.08)
    scales.set(k, { lo: s.lo - pad, hi: s.hi + pad })
  }
  return scales
}

/** Whether a row ran: `ok`; the other served status is `not_available`. */
export const auditRan = (t: AuditTest) => t.status === 'ok'
