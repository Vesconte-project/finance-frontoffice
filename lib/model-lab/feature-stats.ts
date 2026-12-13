/*
 * The Feature Lab's evidence: the contract of the engine's artifact and its reader.
 *
 * The source of truth is the engine, finance-ml-lab `ml_lab/research/feature_evidence.py` and its
 * `docs/feature-evidence-artifact.md`: one JSON artifact per target, schema `ml_lab.feature_evidence`.
 * The design (Feature Lab design v2, unit F1) calls it "schema 2"; the engine has moved on since and
 * writes version 26, which is the version this reader takes. Anything else is refused, never guessed.
 *
 * There are no statistical classes, no adjusted p and no benchmark control. Each number
 * comes with its interval and its smallest detectable effect, and a null number comes with the
 * engine's reason for it (`nullReasons`), which a page says instead of drawing a value.
 *
 * The reader keeps what the catalogue and the dossier draw (F2, F3) and leaves the rest of the
 * artifact unread: the per-date side file, the conditions, the reference models, the pipeline check.
 * Keys are read as served (snake_case) and mapped field by field: feature names, group ids
 * (`group:ret_20d`) and family names are values and keys of the artifact, and stay as they are.
 *
 * The route (B1) is not built. What it will answer is recorded in ENG-590 and in the Feature Lab goal
 * check (station `scripts/goals/feature_lab/README.md`): the artifact under `artifact`, beside
 * response-level fields such as `exposure` (the exposure event the read wrote); with `target=` the
 * evidence for that target, without it the label-free map (`ml_lab.feature_map`, stage A), which this
 * reader does not take.
 */

import { ModelLabError } from './contract'
import { USE_LOCKED_REASON } from './feature-use'

/** The platform route that serves the artifact (finance-backend B1, ENG-590; not served yet). The one place the path lives. */
export const FEATURE_EVIDENCE_ROUTE = '/model-lab/features/evidence'

/** The evidence read for one target: the engine writes one artifact per target, and without a target the route serves the map. */
export function featureEvidencePath(target: EvidenceTarget): string {
  return `${FEATURE_EVIDENCE_ROUTE}?target=${encodeURIComponent(target)}`
}

export const EVIDENCE_SCHEMA = 'ml_lab.feature_evidence'
export const EVIDENCE_SCHEMA_VERSION = 26

export const EVIDENCE_TARGETS = ['forward_total_return', 'market_removed_return', 'forward_risk'] as const
export type EvidenceTarget = (typeof EVIDENCE_TARGETS)[number]

/** Field name to the engine's closed reason it is null (`insufficient_dates`, `too_few_batches`, `no_cross_section`, ...). */
export type NullReasons = Readonly<Record<string, string>>
export type Interval = Readonly<{ low: number; high: number }>
export type DateRange = Readonly<{ start: string; end: string }>

/** One horizon of a record: the link with its batch-means interval and the smallest effect this sample could detect. */
export type HorizonLink = Readonly<{
  horizon: number
  /** Mean over counted dates of the daily rank correlation, −1 to 1. */
  link: number | null
  /** The estimate the interval and the standard error belong to. */
  estimate: number | null
  standardError: number | null
  interval90: Interval | null
  smallestDetectableEffect: number | null
  blockLength: number | null
  nBatches: number | null
  nDatesCounted: number
  medianStocksPerDate: number | null
  nullReasons: NullReasons
}>

/** The paired block-shift band at the display horizon: the link the same input gets with its timing destroyed. */
export type ShiftBand = Readonly<{ horizon: number; nIndependentShifts: number; centre: number | null; band: Interval | null; nullReasons: NullReasons }>

export type FeatureMemory = Readonly<{ sessions: number | null; hardlyChangesOverTime: boolean | null; nullReasons: NullReasons }>

/** "Not admissible" is a fact, not a class: the input fails a blocking check. */
export type Admissibility = Readonly<{ notAdmissible: boolean; failed: readonly string[]; notEvaluated: readonly string[] }>

export type EvidenceRecord = Readonly<{
  /** A feature name, or a group id for a group's composite. */
  feature: string
  role: 'cross_sectional' | 'market_series'
  /** Null for a market series (no link, ever). */
  horizons: readonly HorizonLink[] | null
  featureMemory: FeatureMemory | null
  shiftBand: ShiftBand | null
  /** The display horizon's link per period, aligned to `periodStarts`; a null is a refused period (reason in `periodLinkNullReasons`). */
  periodLinks: readonly (number | null)[] | null
  /** A null period link's position, as text, to its reason. */
  periodLinkNullReasons: NullReasons
  admissibility: Admissibility
  nullReasons: NullReasons
}>

export type GroupMember = Readonly<{
  feature: string
  alikenessToLeader: number | null
  relationToLeader: number | null
  signToLeader: 1 | -1 | null
  /** Closed reasons the member is kept out of the composite; empty when it is in. */
  exclusions: readonly string[]
}>

/** The group's link shrunk towards its family, with the raw value beside it. */
export type GroupShrinkage = Readonly<{
  raw: number | null
  shrunk: number | null
  interval: Interval | null
  rankRange: Readonly<{ best: number; worst: number; of: number }> | null
  standsApart: boolean | null
  familyValue: number | null
  nullReasons: NullReasons
}>

export type EvidenceGroup = Readonly<{
  group: string
  leader: string
  family: string
  members: readonly GroupMember[]
  /** The series `evidence` is: the group id (its composite) or its one admissible member's name. */
  evidenceOf: string | null
  evidence: EvidenceRecord | null
  shrinkage: GroupShrinkage
  nullReasons: NullReasons
}>

/** The trust line's sample at the display horizon. */
export type Sufficiency = Readonly<{
  horizon: number
  medianStocksPerCountedDate: number | null
  nDatesCounted: number
  /** `too_few_stocks`, `too_little_history`; empty when neither applies. */
  shortfalls: readonly string[]
}>

/** The table-wide shrinkage: the pooled value and the bound on the spread between groups. */
export type TableShrinkage = Readonly<{
  pooled: Readonly<{ value: number; low: number; high: number }> | null
  /** Group id to the reason it is not in the table. */
  leftOut: Readonly<Record<string, string>>
  totalSpreadUpperBound: number | null
  cannotBeToldApart: boolean | null
  nullReasons: NullReasons
}>

export type FeatureEvidence = Readonly<{
  schemaVersion: number
  keySha256: string
  datasetId: string
  target: EvidenceTarget
  horizons: readonly number[]
  displayHorizon: number
  /** The dates the evidence reads: never inside the dark window. */
  evidencePeriod: readonly DateRange[]
  darkWindowMonths: number
  universe: Readonly<{ firstSession: string; lastSession: string; nEntities: number; medianMembersPerSession: number | null }>
  sufficiency: Sufficiency
  /** The family table's order, then `Unassigned`: the table's fixed order. */
  familyOrder: readonly string[]
  notGrouped: readonly Readonly<{ feature: string; reason: string }>[]
  features: readonly EvidenceRecord[]
  groups: readonly EvidenceGroup[]
  periodStarts: readonly string[]
  shrinkage: TableShrinkage
  /** The exposure event the read wrote (`exposure.event_id`); null when the response carries none. */
  exposureEventId: string | null
}>

/* ---------- the reader ---------- */

class Malformed extends Error {}

type Raw = Record<string, unknown>
const isRaw = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
const fail = (where: string): never => { throw new Malformed(where) }
const obj = (v: unknown, where: string): Raw => (isRaw(v) ? v : fail(where))
const arr = (v: unknown, where: string): unknown[] => (Array.isArray(v) ? v : fail(where))
const str = (v: unknown, where: string): string => (typeof v === 'string' && v !== '' ? v : fail(where))
const num = (v: unknown, where: string): number => (typeof v === 'number' && Number.isFinite(v) ? v : fail(where))
const int = (v: unknown, where: string): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : fail(where))
const orNull = <T>(read: (v: unknown, where: string) => T) => (v: unknown, where: string): T | null => (v === null ? null : read(v, where))
const bool = (v: unknown, where: string): boolean => (typeof v === 'boolean' ? v : fail(where))
const strs = (v: unknown, where: string): string[] => arr(v, where).map((s, i) => str(s, `${where}[${i}]`))
const date = (v: unknown, where: string): string => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : fail(where))

function reasons(v: unknown, where: string): NullReasons {
  const raw = obj(v, where)
  return Object.fromEntries(Object.entries(raw).map(([k, r]) => [k, str(r, `${where}.${k}`)]))
}

function interval(v: unknown, where: string): Interval {
  const raw = obj(v, where)
  const low = num(raw.low, `${where}.low`)
  const high = num(raw.high, `${where}.high`)
  return low <= high ? { low, high } : fail(where)
}

/** A field that is null only with a reason: the engine never leaves a number out silently. */
function reasoned<T>(raw: Raw, field: string, read: (v: unknown, where: string) => T, nulls: NullReasons, where: string): T | null {
  if (raw[field] !== null) return read(raw[field], `${where}.${field}`)
  return field in nulls ? null : fail(`${where}.${field}: null without a reason`)
}

function horizonLink(v: unknown, where: string): HorizonLink {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  const estimateField = str(raw.interval_estimate, `${where}.interval_estimate`)
  return {
    horizon: int(raw.horizon, `${where}.horizon`),
    link: reasoned(raw, 'link', num, nulls, where),
    estimate: reasoned(raw, estimateField, num, nulls, where),
    standardError: reasoned(raw, 'standard_error', num, nulls, where),
    interval90: reasoned(raw, 'interval_90', interval, nulls, where),
    smallestDetectableEffect: reasoned(raw, 'smallest_detectable_effect', num, nulls, where),
    blockLength: orNull(int)(raw.block_length, `${where}.block_length`),
    nBatches: orNull(int)(raw.n_batches, `${where}.n_batches`),
    nDatesCounted: int(raw.n_dates_counted, `${where}.n_dates_counted`),
    medianStocksPerDate: orNull(num)(raw.median_stocks_per_date, `${where}.median_stocks_per_date`),
    nullReasons: nulls,
  }
}

function shiftBand(v: unknown, where: string): ShiftBand {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  return {
    horizon: int(raw.horizon, `${where}.horizon`),
    nIndependentShifts: int(raw.n_independent_shifts, `${where}.n_independent_shifts`),
    centre: reasoned(raw, 'centre', num, nulls, where),
    band: reasoned(raw, 'band', interval, nulls, where),
    nullReasons: nulls,
  }
}

function featureMemory(v: unknown, where: string): FeatureMemory {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  return {
    sessions: reasoned(raw, 'sessions', int, nulls, where),
    hardlyChangesOverTime: reasoned(raw, 'hardly_changes_over_time', bool, nulls, where),
    nullReasons: nulls,
  }
}

function admissibility(v: unknown, where: string): Admissibility {
  const raw = obj(v, where)
  return { notAdmissible: bool(raw.not_admissible, `${where}.not_admissible`), failed: strs(raw.failed, `${where}.failed`), notEvaluated: strs(raw.not_evaluated, `${where}.not_evaluated`) }
}

function record(v: unknown, where: string): EvidenceRecord {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  const role = raw.role === 'cross_sectional' || raw.role === 'market_series' ? raw.role : fail(`${where}.role`)
  const periodSeries = reasoned(raw, 'period_series', obj, nulls, where)
  const periodLinkNullReasons = periodSeries === null ? {} : reasons(periodSeries.link_null_reasons, `${where}.period_series.link_null_reasons`)
  const periodLinks = periodSeries === null ? null : arr(periodSeries.links, `${where}.period_series.links`).map((x, i) =>
    x === null ? (String(i) in periodLinkNullReasons ? null : fail(`${where}.period_series.links[${i}]: null without a reason`)) : num(x, `${where}.period_series.links[${i}]`))
  return {
    feature: str(raw.feature, `${where}.feature`),
    role,
    horizons: reasoned(raw, 'horizons', (h, w) => arr(h, w).map((x, i) => horizonLink(x, `${w}[${i}]`)), nulls, where),
    featureMemory: reasoned(raw, 'feature_memory', featureMemory, nulls, where),
    shiftBand: reasoned(raw, 'shift_band', shiftBand, nulls, where),
    periodLinks,
    periodLinkNullReasons,
    // Every schema 26 record carries it, a market series' too (schema 25 had none and is refused).
    admissibility: admissibility(raw.admissibility, `${where}.admissibility`),
    nullReasons: nulls,
  }
}

function member(v: unknown, where: string): GroupMember {
  const raw = obj(v, where)
  const sign = raw.sign_to_leader
  return {
    feature: str(raw.feature, `${where}.feature`),
    alikenessToLeader: orNull(num)(raw.alikeness_to_leader, `${where}.alikeness_to_leader`),
    relationToLeader: orNull(num)(raw.relation_to_leader, `${where}.relation_to_leader`),
    signToLeader: sign === 1 ? 1 : sign === -1 ? -1 : sign === null ? null : fail(`${where}.sign_to_leader`),
    exclusions: strs(raw.exclusions, `${where}.exclusions`),
  }
}

function groupShrinkage(v: unknown, where: string): GroupShrinkage {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  const rank = reasoned(raw, 'rank_range', obj, nulls, where)
  return {
    raw: reasoned(raw, 'raw', num, nulls, where),
    shrunk: reasoned(raw, 'shrunk', num, nulls, where),
    interval: reasoned(raw, 'interval', interval, nulls, where),
    rankRange: rank === null ? null : { best: int(rank.best, `${where}.rank_range.best`), worst: int(rank.worst, `${where}.rank_range.worst`), of: int(rank.of, `${where}.rank_range.of`) },
    standsApart: reasoned(raw, 'stands_apart', bool, nulls, where),
    familyValue: reasoned(raw, 'family_value', num, nulls, where),
    nullReasons: nulls,
  }
}

function group(v: unknown, where: string): EvidenceGroup {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  return {
    group: str(raw.group, `${where}.group`),
    leader: str(raw.leader, `${where}.leader`),
    family: str(raw.family, `${where}.family`),
    members: arr(raw.members, `${where}.members`).map((m, i) => member(m, `${where}.members[${i}]`)),
    evidenceOf: reasoned(raw, 'evidence_of', str, nulls, where),
    evidence: reasoned(raw, 'evidence', record, nulls, where),
    shrinkage: groupShrinkage(raw.shrinkage, `${where}.shrinkage`),
    nullReasons: nulls,
  }
}

function tableShrinkage(v: unknown, where: string): TableShrinkage {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  const pooled = reasoned(raw, 'pooled', obj, nulls, where)
  const spread = reasoned(raw, 'total_spread', obj, nulls, where)
  const spreadNulls = spread === null ? {} : reasons(spread.null_reasons, `${where}.total_spread.null_reasons`)
  return {
    pooled: pooled === null ? null : { value: num(pooled.value, `${where}.pooled.value`), low: num(pooled.low, `${where}.pooled.low`), high: num(pooled.high, `${where}.pooled.high`) },
    leftOut: reasons(raw.left_out, `${where}.left_out`),
    totalSpreadUpperBound: spread === null ? null : reasoned(spread, 'upper_bound', num, spreadNulls, `${where}.total_spread`),
    cannotBeToldApart: reasoned(raw, 'within_family_cannot_be_told_apart', bool, nulls, where),
    nullReasons: nulls,
  }
}

/**
 * The artifact as served, read strictly: another schema or version, a missing field, or a null
 * without its reason is refused (`null`), so a page never draws half an artifact.
 */
export function parseFeatureEvidence(body: unknown, exposureEventId: string | null = null): FeatureEvidence | null {
  try {
    const raw = obj(body, 'artifact')
    if (raw.schema !== EVIDENCE_SCHEMA || raw.schema_version !== EVIDENCE_SCHEMA_VERSION) return null
    // The engine writes no `kind` on evidence; the goal check expects the served artifact to say `evidence` (never `map`).
    if (raw.kind !== undefined && raw.kind !== 'evidence') return null
    const key = obj(raw.key, 'key')
    if (key.schema_version !== EVIDENCE_SCHEMA_VERSION) return null
    const lens = obj(raw.lens, 'lens')
    const target = EVIDENCE_TARGETS.find((t) => t === key.target) ?? fail('key.target')
    if (lens.target !== target) fail('lens.target')
    const horizons = arr(key.horizons, 'key.horizons').map((h, i) => int(h, `key.horizons[${i}]`))
    const displayHorizon = int(lens.display_horizon, 'lens.display_horizon')
    if (!horizons.includes(displayHorizon)) fail('lens.display_horizon')
    const evidencePeriod = arr(key.evidence_period, 'key.evidence_period').map((r, i) => {
      const range = obj(r, `key.evidence_period[${i}]`)
      return { start: date(range.start, `key.evidence_period[${i}].start`), end: date(range.end, `key.evidence_period[${i}].end`) }
    })
    if (evidencePeriod.length === 0) fail('key.evidence_period')
    const universe = obj(raw.universe, 'universe')
    const sufficiency = obj(raw.sufficiency, 'sufficiency')
    const layer = obj(raw.group_layer, 'group_layer')
    const grid = obj(raw.period_grid, 'period_grid')
    const periodStarts = arr(grid.starts, 'period_grid.starts').map((d, i) => date(d, `period_grid.starts[${i}]`))
    const features = arr(raw.features, 'features').map((f, i) => record(f, `features[${i}]`))
    const groups = arr(raw.groups, 'groups').map((g, i) => group(g, `groups[${i}]`))
    // The alignments a page relies on: period links on the period grid, every scored record at the display horizon,
    // a group's evidence its own composite or one of its members, the trust line at the display horizon.
    for (const r of [...features, ...groups.flatMap((g) => (g.evidence ? [g.evidence] : []))]) {
      if (r.periodLinks && r.periodLinks.length !== periodStarts.length) fail(`${r.feature}: period links off the grid`)
      if (r.horizons && !r.horizons.some((h) => h.horizon === displayHorizon)) fail(`${r.feature}: no display horizon`)
      if (r.horizons && r.horizons.some((h) => !horizons.includes(h.horizon))) fail(`${r.feature}: a horizon not scored`)
    }
    for (const g of groups) {
      if (g.evidenceOf !== null && g.evidenceOf !== g.group && !g.members.some((m) => m.feature === g.evidenceOf)) fail(`${g.group}: evidence of an outsider`)
      if (g.evidence && g.evidence.feature !== g.evidenceOf) fail(`${g.group}: evidence of another series`)
    }
    if (int(sufficiency.horizon, 'sufficiency.horizon') !== displayHorizon) fail('sufficiency.horizon')
    return {
      schemaVersion: EVIDENCE_SCHEMA_VERSION,
      keySha256: str(raw.key_sha256, 'key_sha256'),
      datasetId: str(key.dataset_id, 'key.dataset_id'),
      target,
      horizons,
      displayHorizon,
      evidencePeriod,
      darkWindowMonths: int(lens.dark_window_months, 'lens.dark_window_months'),
      universe: {
        firstSession: date(universe.first_session, 'universe.first_session'),
        lastSession: date(universe.last_session, 'universe.last_session'),
        nEntities: int(universe.n_entities, 'universe.n_entities'),
        medianMembersPerSession: orNull(num)(universe.median_members_per_session, 'universe.median_members_per_session'),
      },
      sufficiency: {
        horizon: int(sufficiency.horizon, 'sufficiency.horizon'),
        medianStocksPerCountedDate: orNull(num)(sufficiency.median_stocks_per_counted_date, 'sufficiency.median_stocks_per_counted_date'),
        nDatesCounted: int(sufficiency.n_dates_counted, 'sufficiency.n_dates_counted'),
        shortfalls: strs(sufficiency.shortfalls, 'sufficiency.shortfalls'),
      },
      familyOrder: strs(layer.family_order, 'group_layer.family_order'),
      notGrouped: arr(layer.not_grouped, 'group_layer.not_grouped').map((n, i) => {
        const entry = obj(n, `group_layer.not_grouped[${i}]`)
        return { feature: str(entry.feature, `group_layer.not_grouped[${i}].feature`), reason: str(entry.reason, `group_layer.not_grouped[${i}].reason`) }
      }),
      features,
      groups,
      periodStarts,
      shrinkage: tableShrinkage(raw.shrinkage, 'shrinkage'),
      exposureEventId,
    }
  } catch (error) {
    if (error instanceof Malformed) return null
    throw error
  }
}

/** What a page reads: served, not served (no route yet, or none for the publication), locked to a plan (403), or failed. */
export type FeatureEvidenceRead =
  | Readonly<{ kind: 'served'; evidence: FeatureEvidence }>
  | Readonly<{ kind: 'not-served' }>
  | Readonly<{ kind: 'locked'; reason: string }>
  | Readonly<{ kind: 'failed'; error: ModelLabError }>

/** A read's outcome as a page state, never thrown. The route is behind the same check as "Used by", so the lock says the same. */
export async function readFeatureEvidence(read: () => Promise<FeatureEvidence | null>): Promise<FeatureEvidenceRead> {
  try {
    const evidence = await read()
    return evidence ? { kind: 'served', evidence } : { kind: 'not-served' }
  } catch (error) {
    const e = error instanceof ModelLabError ? error : new ModelLabError('upstream')
    if (e.code === 'not-found') return { kind: 'not-served' }
    if (e.code === 'forbidden') return { kind: 'locked', reason: USE_LOCKED_REASON }
    return { kind: 'failed', error: e }
  }
}

/**
 * The route's answer for one target: `{artifact, exposure, ...}` (ENG-590, goal check). The artifact must be the
 * evidence for the target asked; a map, another target or a bare artifact is refused (`null`).
 */
export function parseEvidenceResponse(body: unknown, target: EvidenceTarget): FeatureEvidence | null {
  if (!isRaw(body) || !isRaw(body.artifact)) return null
  // ENG-590: every response writes one exposure event, but B1 serves fixtures before the X3 tables exist, and an event
  // is the backend's record, not something the page draws. So a missing event is read as null, never as a refusal;
  // the goal check, not this reader, holds the route to it (`A1.exposure_event`). A malformed one is refused.
  const exposure = body.exposure
  if (exposure !== undefined && exposure !== null && !(isRaw(exposure) && typeof exposure.event_id === 'string' && exposure.event_id !== '')) return null
  const evidence = parseFeatureEvidence(body.artifact, isRaw(exposure) ? (exposure.event_id as string) : null)
  return evidence && evidence.target === target ? evidence : null
}
