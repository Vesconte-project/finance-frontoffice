import type { AuditMetric, VariantEnvelope, AuditTest, DetailRowFilter, DetailTiming, ExecutionMode, RowFilterCode, RowFilterReason, TimingAt, TimingBar, TimingInput, TimingInstantField, TimingPart, TimingResolution, TimingRole, TimingStop } from './contract'
import { PART, placeTime } from '../when'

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

/* ---------- Block 1: the period used ---------- */

/**
 * Why "Period used" has no day count (FV-19: the mark and its reason after the range, never a
 * blank), or null when a count is served. The envelope's own reason, else why the envelope is missing.
 */
export function periodDaysWhy(envelope: VariantEnvelope | null | undefined, variantUnavailable: Readonly<Record<string, string>>): string | null {
  if (envelope?.effectivePeriod.tradingDays) return null
  if (envelope) return envelope.unavailable['effectivePeriod.tradingDays'] ?? 'not_recorded'
  return variantUnavailable.envelope ?? 'envelope_not_served'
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

/* ---------- L1, timing contract v2 (finance-backend `app/model_lab_timing.py`, version 2) ---------- */

const PART_WORDS: Readonly<Record<Exclude<TimingPart, 'night'>, string>> = { pre: PART.before_open, open: 'At the open', regular: PART.during, close: 'At the close', post: PART.after_close }
/** The night is after one close and before the next open: its hour says which of the two is near. */
const partWords = (part: TimingPart, clock: string | null) => (part !== 'night' ? PART_WORDS[part] : clock === null ? 'Outside the session' : clock < '12:00' ? PART.before_open : PART.after_close)
const RESOLUTION_WORDS: Readonly<Record<TimingResolution, string>> = { day: 'Date only', second: 'To the second', unknown: 'Time not known' }
export const INSTANT_WORDS: Readonly<Record<TimingInstantField, string>> = { measuredAt: 'Measured', publishedAt: 'Published', availableAt: 'Available', decidedAt: 'Decided', tradedAt: 'Traded' }
const FREQUENCY_UNITS: Readonly<Record<string, readonly [string, string]>> = { s: ['Second', 'second'], m: ['Minute', 'minute'], h: ['Hourly', 'hour'], d: ['Daily', 'day'], w: ['Weekly', 'week'] }
const BAR_SESSION_WORDS: Readonly<Record<TimingBar['session'], string>> = { regular: 'regular session', extended: 'extended hours', all: 'all hours' }
const BAR_CLOSE_WORDS: Readonly<Record<TimingBar['close'], string>> = { official: 'official close', last_trade: 'last trade as the close' }

/** The bar a run reads, in words: `1d` regular official → "Daily bars · regular session · official close". A frequency outside the backend's form is shown as written. */
export function barWords(bar: TimingBar): string {
  const m = /^([1-9][0-9]{0,3})(s|m|h|d|w)$/.exec(bar.frequency)
  const unit = m ? FREQUENCY_UNITS[m[2]] : undefined
  const every = m && unit ? (m[1] === '1' ? `${unit[0]} bars` : `${m[1]}-${unit[1]} bars`) : `Bars of ${bar.frequency}`
  return `${every} · ${BAR_SESSION_WORDS[bar.session]} · ${BAR_CLOSE_WORDS[bar.close]}`
}

/** What the session counts count: the stock's own rows (`session`) or bars. */
export const timeUnitWords = (unit: NonNullable<DetailTiming['timeUnit']>) => (unit === 'session' ? 'Sessions: the stock’s own trading days' : 'Bars')

export type ClockRow = Readonly<{
  field: TimingInstantField
  label: string
  /** The part of the session and the local clock with its zone, as served; null when neither is served. */
  when: string | null
  resolution: string
  /** A clock time with a date-only source is a convention, never a measured instant (backend `resolution` "day"). */
  convention: boolean
}>

/** The five instants of a v2 timing block, in chain order; null for a v1 block, which serves none. */
export function timingClocks(timing: DetailTiming): readonly ClockRow[] | null {
  const instants = timing.instants
  if (!instants) return null
  return (Object.keys(INSTANT_WORDS) as TimingInstantField[]).map((field) => {
    const c = instants[field]
    const clock = c.localTime && c.timezone && `${c.localTime}, ${placeTime(c.timezone)}`
    const when = [c.part ? partWords(c.part, c.localTime) : null, clock].filter(Boolean).join(' · ')
    return { field, label: INSTANT_WORDS[field], when: when || null, resolution: RESOLUTION_WORDS[c.resolution], convention: c.resolution === 'day' && c.localTime !== null }
  })
}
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
export const AUDIT_REASON_WORDS: Readonly<Record<string, string>> = {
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

/**
 * The values a row puts on its track: draws and the outer quantiles, observed, baseline and
 * chance, only as served. A rank correlation's track starts from zero, its axis origin: an end
 * printed as a number, never named or drawn as chance (the planted input's row serves none).
 */
function trackValues(t: AuditTest): number[] {
  const out: number[] = t.metric === 'spearman' ? [0] : []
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
 * against its neighbours. Padded a little so marks at the ends stay whole, except below a
 * rank correlation's zero origin when nothing is below it: the axis starts at exactly 0.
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
    const origin = k.endsWith(':spearman') && s.lo === 0
    scales.set(k, { lo: origin ? 0 : s.lo - pad, hi: s.hi + pad })
  }
  return scales
}

/** Whether a row ran: `ok`; the other served status is `not_available`. */
export const auditRan = (t: AuditTest) => t.status === 'ok'
