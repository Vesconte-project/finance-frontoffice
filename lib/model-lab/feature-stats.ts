/*
 * The Feature Lab's evidence: the contract of the engine's artifact and its reader.
 *
 * The source of truth is the engine, finance-ml-lab `ml_lab/research/feature_evidence.py` and its
 * `docs/feature-evidence-artifact.md`: one JSON artifact per target, schema `ml_lab.feature_evidence`.
 * The design (Feature Lab design v2, unit F1) calls it "schema 2"; the engine has moved on since, and this
 * reader takes the one version in `EVIDENCE_SCHEMA_VERSION`. Anything else is refused, never guessed.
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
 * The route (B1, finance-backend `app/feature_evidence_routes.py`) answers the artifact under `artifact`, beside
 * response-level fields such as `exposure` (the exposure event the read wrote); with `target=` the
 * evidence for that target, without it the label-free map (`ml_lab.feature_map`, stage A), which has its
 * own reader at the end of this file (`parseMapResponse`): a map is never read as evidence, nor evidence as a map.
 */

import { ModelLabError } from './contract'
import { USE_LOCKED_REASON } from './feature-use'

/** The platform route that serves the artifact (finance-backend B1, ENG-590). The one place the path lives. */
export const FEATURE_EVIDENCE_ROUTE = '/model-lab/features/evidence'

/** The evidence read for one target: the engine writes one artifact per target, and without a target the route serves the map. */
export function featureEvidencePath(target: EvidenceTarget): string {
  return `${FEATURE_EVIDENCE_ROUTE}?target=${encodeURIComponent(target)}`
}

export const EVIDENCE_SCHEMA = 'ml_lab.feature_evidence'
export const EVIDENCE_SCHEMA_VERSION = 27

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

/** The table-wide shrinkage: the pooled value and the bound on the spread between the groups of one family. */
export type TableShrinkage = Readonly<{
  pooled: Readonly<{ value: number; low: number; high: number }> | null
  /** Group id to the reason it is not in the table. */
  leftOut: Readonly<Record<string, string>>
  /** One bound for every family together: it is what `cannotBeToldApart` is said of. */
  withinFamilySpreadUpperBound: number | null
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
    // Every record carries it, a market series' too; one without it is refused.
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
  const spread = reasoned(raw, 'within_family_spread', obj, nulls, where)
  const spreadNulls = spread === null ? {} : reasons(spread.null_reasons, `${where}.within_family_spread.null_reasons`)
  return {
    pooled: pooled === null ? null : { value: num(pooled.value, `${where}.pooled.value`), low: num(pooled.low, `${where}.pooled.low`), high: num(pooled.high, `${where}.pooled.high`) },
    leftOut: reasons(raw.left_out, `${where}.left_out`),
    withinFamilySpreadUpperBound: spread === null ? null : reasoned(spread, 'upper_bound', num, spreadNulls, `${where}.within_family_spread`),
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

type ReadFailure = Readonly<{ kind: 'not-served' }> | Readonly<{ kind: 'locked'; reason: string }> | Readonly<{ kind: 'failed'; error: ModelLabError }>

/** A read of the evidence route as a page state, never thrown: the evidence and the map read the same way. */
async function readRoute<T>(read: () => Promise<T | null>): Promise<Readonly<{ kind: 'served'; value: T }> | ReadFailure> {
  try {
    const value = await read()
    return value ? { kind: 'served', value } : { kind: 'not-served' }
  } catch (error) {
    const e = error instanceof ModelLabError ? error : new ModelLabError('upstream')
    if (e.code === 'not-found') return { kind: 'not-served' }
    if (e.code === 'forbidden') return { kind: 'locked', reason: USE_LOCKED_REASON }
    return { kind: 'failed', error: e }
  }
}

/** A read's outcome as a page state, never thrown. The route is behind the same check as "Used by", so the lock says the same. */
export async function readFeatureEvidence(read: () => Promise<FeatureEvidence | null>): Promise<FeatureEvidenceRead> {
  const outcome = await readRoute(read)
  return outcome.kind === 'served' ? { kind: 'served', evidence: outcome.value } : outcome
}

/**
 * The route's answer for one target: `{artifact, exposure, ...}` (ENG-590, goal check). The artifact must be the
 * evidence for the target asked; a map, another target or a bare artifact is refused (`null`).
 */
export function parseEvidenceResponse(body: unknown, target: EvidenceTarget): FeatureEvidence | null {
  const wrapped = unwrap(body)
  if (!wrapped) return null
  const evidence = parseFeatureEvidence(wrapped.artifact, wrapped.exposureEventId)
  return evidence && evidence.target === target ? evidence : null
}

/** The route's wrapper `{artifact, exposure}`: the artifact and the exposure event the read wrote, or `null` when malformed. */
function unwrap(body: unknown): { artifact: Raw; exposureEventId: string | null } | null {
  if (!isRaw(body) || !isRaw(body.artifact)) return null
  // ENG-590: every response writes one exposure event, but B1 serves fixtures before the X3 tables exist, and an event
  // is the backend's record, not something the page draws. So a missing event is read as null, never as a refusal;
  // the goal check, not this reader, holds the route to it (`A1.exposure_event`). A malformed one is refused.
  const exposure = body.exposure
  if (exposure === undefined || exposure === null) return { artifact: body.artifact, exposureEventId: null }
  return isRaw(exposure) && typeof exposure.event_id === 'string' && exposure.event_id !== '' ? { artifact: body.artifact, exposureEventId: exposure.event_id } : null
}

/* ---------- the label-free map (engine `ml_lab.feature_map` 1, ENG-741; stage A, ENG-784) ---------- */

/*
 * The map is what the route serves without `target`: groups of look-alike inputs with "Same as", the units, each
 * input's data health and the trust line, and no number computed from a return. The engine's `run_feature_map` writes
 * it and its `check_map` reads it; this reader holds the same contract (finance-ml-lab `MAP_FIELDS`, `MAP_LISTS`,
 * `MAP_NULLABLE`, `MAP_LINK_FIELDS`, `MAP_KEY_FIELDS`, at the commit that `fixtures/feature-map.ts` names): every
 * record carries exactly its fields, and no field anywhere is a link to a return. A map of another version is
 * refused until this contract is read again.
 * It is label-free, not price-free: `priceReads` names the price columns it reads, each with the caveat a page shows.
 */

/** The map read: the same route as the evidence, without a target. */
export function featureMapPath(): string {
  return FEATURE_EVIDENCE_ROUTE
}

export const MAP_SCHEMA = 'ml_lab.feature_map'
export const MAP_SCHEMA_VERSION = 1

const MAP_KEY_FIELDS = ['dataset_id', 'universe_hash', 'evidence_period', 'method_version', 'schema_version'] as const
export const MAP_ADMISSIBILITY_CHECKS = ['same_on_cut_data', 'unit_free', 'has_cross_section', 'point_in_time_source'] as const
const DECLARED_CHECK_FIELDS = ['blocking', 'passed', 'failures', 'declared', 'null_reasons'] as const
/** The engine's `MAP_FIELDS`: every field a map record carries, no more and no fewer (the lens blocks from `MAP_LENS_SETTINGS`). */
const MAP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  '': ['schema', 'schema_version', 'kind', 'label_free', 'price_free', 'price_reads', 'not_in_map', 'feature_selection', 'key', 'key_sha256',
    'lens', 'units', 'universe', 'trust_line', 'features', 'declarations_not_matched', 'group_layer', 'groups'],
  'price_reads[]': ['column', 'read_for', 'caveat'],
  feature_selection: ['mode', 'label_columns', 'excluded_as_labels'],
  key: MAP_KEY_FIELDS,
  lens: ['rule', 'version', 'universe', 'market', 'evidence_period', 'dark_window_months', 'min_stocks_per_date', 'min_counted_dates_for_link',
    'sufficiency', 'groups', 'admissibility'],
  'lens.market': ['entity'],
  'lens.admissibility': ['blocking', ...MAP_ADMISSIBILITY_CHECKS],
  universe: ['universe_hash', 'first_session', 'last_session', 'n_sessions', 'n_entities', 'n_sessions_with_members', 'median_members_per_session', 'null_reasons'],
  trust_line: ['median_stocks_per_date', 'n_sessions_used', 'n_months_used', 'first_session_used', 'last_session_used', 'shortfalls', 'null_reasons'],
  'features[]': ['feature', 'role', 'health', 'admissibility'],
  'features[].health': ['n_lens_rows', 'n_rows_with_value', 'share_with_value', 'n_rows_infinite', 'first_session', 'last_session',
    'median_stocks_with_value', 'n_dates_with_enough_stocks', 'n_dates_without_spread', 'null_reasons'],
  'features[].admissibility': ['not_admissible', 'failed', 'not_evaluated', 'not_in_map', 'checks', 'null_reasons'],
  'features[].admissibility.checks': MAP_ADMISSIBILITY_CHECKS,
  'features[].admissibility.checks.same_on_cut_data': DECLARED_CHECK_FIELDS,
  'features[].admissibility.checks.point_in_time_source': DECLARED_CHECK_FIELDS,
  'features[].admissibility.checks.unit_free': ['blocking', 'passed', 'failures', 'link_to_price', 'link_to_volume', 'link_to_traded_value',
    'max_link_to_price', 'max_link_to_volume', 'declared_raw_units', 'null_reasons'],
  'features[].admissibility.checks.has_cross_section': ['blocking', 'passed', 'failures', 'n_dates_with_enough_stocks', 'n_dates_without_spread',
    'flat_share_line', 'null_reasons'],
  declarations_not_matched: ['same_on_cut_data', 'unit_free', 'point_in_time_source'],
  group_layer: ['group_id_prefix', 'family_order', 'unassigned_features', 'not_grouped'],
  'group_layer.not_grouped[]': ['feature', 'reason'],
  'groups[]': ['group', 'leader', 'family', 'members', 'composite_members', 'null_reasons'],
  'groups[].members[]': ['feature', 'alikeness_to_leader', 'relation_to_leader', 'sign_to_leader', 'sign_agreement', 'relation_early',
    'relation_late', 'n_dates_early', 'n_dates_late', 'exclusions', 'null_reasons', 'same_as'],
  'groups[].composite_members': ['n_admissible_members', 'min_members_present'],
}
/** The engine's `MAP_LISTS`: lists of objects, never null. */
const MAP_LISTS = new Set(['price_reads', 'features', 'groups', 'group_layer.not_grouped', 'groups[].members'])
/** The engine's `MAP_NULLABLE`: the only record that may be null. */
const MAP_NULLABLE = new Set(['groups[].composite_members'])
/** The engine's `MAP_LINK_FIELDS`: names a map never carries, at any depth (a link to a return or anything computed from one). */
const MAP_LINK_FIELDS = new Set(['target', 'horizons', 'display_horizon', 'link', 'links', 'mean_ic', 'icir', 'tstat', 'tstat_newey_west',
  'tstat_subseries', 'interval_90', 'batch_estimate', 'standard_error', 'smallest_detectable_effect', 'interval_estimate', 'horizon_curve',
  'timing_point', 'same_day_link', 'next_day_link', 'comparison_links', 'largest_link', 'liquid_half', 'period_series', 'period_grid',
  'shift_band', 'implausible_effect', 'evidence', 'evidence_of', 'shrunk', 'shrinkage', 'rank_range', 'reference_model', 'reference_models',
  'conditions', 'pipeline_check', 'daily_series', 'dates_dropped'])

/** The engine's `_map_unexpected_fields`: every record carries exactly its fields, every list of records is a list of objects. */
function checkMapFields(node: unknown, path: string): void {
  if (MAP_LISTS.has(path)) {
    for (const item of arr(node, path)) checkMapFields(obj(item, `${path}[]`), `${path}[]`)
  } else if (path in MAP_FIELDS) {
    if (node === null && MAP_NULLABLE.has(path)) return
    const raw = obj(node, path || 'artifact')
    const allowed = MAP_FIELDS[path]
    if (Object.keys(raw).length !== allowed.length || !allowed.every((name) => name in raw)) fail(`${path || 'artifact'}: not the map's fields`)
    for (const name of allowed) checkMapFields(raw[name], path ? `${path}.${name}` : name)
  } else if (Array.isArray(node)) {
    for (const item of node) checkMapFields(item, `${path}[]`)
  }
}

/** The engine's `_map_link_fields`: no field at any depth, the open parts included (units, lens blocks, null reasons), is a link. */
function checkNoLinkFields(node: unknown, where: string): void {
  if (Array.isArray(node)) node.forEach((item, i) => checkNoLinkFields(item, `${where}[${i}]`))
  else if (isRaw(node)) for (const [name, value] of Object.entries(node)) {
    if (MAP_LINK_FIELDS.has(name)) fail(`${where}.${name}: a link field in a map`)
    checkNoLinkFields(value, `${where}.${name}`)
  }
}

export type MapFeatureHealth = Readonly<{
  nLensRows: number
  nRowsWithValue: number
  /** Lens rows with a finite value over all lens rows, 0 to 1. */
  shareWithValue: number | null
  nRowsInfinite: number
  firstSession: string | null
  lastSession: string | null
  medianStocksWithValue: number | null
  nDatesWithEnoughStocks: number
  nDatesWithoutSpread: number
  nullReasons: NullReasons
}>

/** The map's admissibility: only the checks that read no return. `notAdmissible` null means a blocking check reads returns and is not in the map. */
export type MapAdmissibility = Readonly<{
  notAdmissible: boolean | null
  failed: readonly string[]
  notEvaluated: readonly string[]
  /** The checks the map never computes, because each reads a return. */
  notInMap: readonly string[]
  nullReasons: NullReasons
}>

export type MapFeature = Readonly<{
  feature: string
  role: 'cross_sectional' | 'market_series'
  health: MapFeatureHealth
  admissibility: MapAdmissibility
}>

export type MapMember = Readonly<{
  feature: string
  alikenessToLeader: number | null
  relationToLeader: number | null
  signToLeader: 1 | -1 | null
  signAgreement: number | null
  relationEarly: number | null
  relationLate: number | null
  nDatesEarly: number
  nDatesLate: number
  exclusions: readonly string[]
  /** "Same as": the other inputs that are this one under another name. */
  sameAs: readonly string[]
  nullReasons: NullReasons
}>

export type MapGroup = Readonly<{
  group: string
  leader: string
  family: string
  members: readonly MapMember[]
  /** Null (reason `no_admissible_member`) when no member can enter a composite. */
  compositeMembers: Readonly<{ nAdmissibleMembers: number; minMembersPresent: number }> | null
  nullReasons: NullReasons
}>

/** The trust line: lens stocks per date and the sessions and months with enough of them. */
export type TrustLine = Readonly<{
  medianStocksPerDate: number | null
  nSessionsUsed: number
  nMonthsUsed: number
  firstSessionUsed: string | null
  lastSessionUsed: string | null
  /** `too_few_stocks`, `too_little_history`; empty when neither applies. */
  shortfalls: readonly string[]
  nullReasons: NullReasons
}>

/** A price column the map reads, what for, and the words a page shows beside it (the price-basis caveat, ENG-400). */
export type PriceRead = Readonly<{ column: string; readFor: readonly string[]; caveat: string }>

export type FeatureMap = Readonly<{
  schemaVersion: number
  keySha256: string
  datasetId: string
  universeHash: string
  methodVersion: string
  /** The dates the map reads: never inside the dark window. */
  evidencePeriod: readonly DateRange[]
  darkWindowMonths: number
  minStocksPerDate: number
  featureSelection: Readonly<{ mode: 'explicit' | 'all_numeric'; labelColumns: readonly string[]; excludedAsLabels: readonly string[] }>
  priceReads: readonly PriceRead[]
  /** What the map never computes (targets, links, intervals, ...): a page can say so instead of drawing a blank. */
  notInMap: readonly string[]
  /** The unit of every number the map carries, in words, by unit name. */
  units: Readonly<Record<string, string>>
  universe: Readonly<{ firstSession: string; lastSession: string; nSessions: number; nEntities: number; nSessionsWithMembers: number; medianMembersPerSession: number | null }>
  trustLine: TrustLine
  features: readonly MapFeature[]
  /** The family table's order, then `Unassigned`: the table's fixed order. */
  familyOrder: readonly string[]
  unassignedFeatures: readonly string[]
  notGrouped: readonly Readonly<{ feature: string; reason: string }>[]
  groups: readonly MapGroup[]
  /** The exposure event the read wrote (`exposure.event_id`); null when the response carries none. */
  exposureEventId: string | null
}>

const DAY_MS = 86_400_000
/** The engine's `check_evidence_period`: a non-empty list of ranges, each starting more than a day after the last ends. */
const dateRanges = (v: unknown, where: string): DateRange[] => {
  const ranges = arr(v, where).map((r, i) => {
    const range = obj(r, `${where}[${i}]`)
    if (Object.keys(range).length !== 2) fail(`${where}[${i}]`)
    const start = date(range.start, `${where}[${i}].start`)
    const end = date(range.end, `${where}[${i}].end`)
    return start <= end ? { start, end } : fail(`${where}[${i}]`)
  })
  ranges.forEach((r, i) => { if (i > 0 && Date.parse(r.start) <= Date.parse(ranges[i - 1].end) + DAY_MS) fail(`${where}[${i}]: not canonical`) })
  return ranges.length > 0 ? ranges : fail(where)
}

function mapHealth(v: unknown, where: string): MapFeatureHealth {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  return {
    nLensRows: int(raw.n_lens_rows, `${where}.n_lens_rows`),
    nRowsWithValue: int(raw.n_rows_with_value, `${where}.n_rows_with_value`),
    shareWithValue: reasoned(raw, 'share_with_value', num, nulls, where),
    nRowsInfinite: int(raw.n_rows_infinite, `${where}.n_rows_infinite`),
    firstSession: reasoned(raw, 'first_session', date, nulls, where),
    lastSession: reasoned(raw, 'last_session', date, nulls, where),
    medianStocksWithValue: reasoned(raw, 'median_stocks_with_value', num, nulls, where),
    nDatesWithEnoughStocks: int(raw.n_dates_with_enough_stocks, `${where}.n_dates_with_enough_stocks`),
    nDatesWithoutSpread: int(raw.n_dates_without_spread, `${where}.n_dates_without_spread`),
    nullReasons: nulls,
  }
}

function mapFeature(v: unknown, where: string): MapFeature {
  const raw = obj(v, where)
  const adm = obj(raw.admissibility, `${where}.admissibility`)
  const admNulls = reasons(adm.null_reasons, `${where}.admissibility.null_reasons`)
  return {
    feature: str(raw.feature, `${where}.feature`),
    role: raw.role === 'cross_sectional' || raw.role === 'market_series' ? raw.role : fail(`${where}.role`),
    health: mapHealth(raw.health, `${where}.health`),
    admissibility: {
      notAdmissible: reasoned(adm, 'not_admissible', bool, admNulls, `${where}.admissibility`),
      failed: strs(adm.failed, `${where}.admissibility.failed`),
      notEvaluated: strs(adm.not_evaluated, `${where}.admissibility.not_evaluated`),
      notInMap: strs(adm.not_in_map, `${where}.admissibility.not_in_map`),
      nullReasons: admNulls,
    },
  }
}

function mapMember(v: unknown, where: string): MapMember {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  // The engine gives a reason for a null sign (`no_sign_to_leader`) and a null half (`insufficient_dates`); the other
  // relations are written as they are computed, so a null there carries no reason.
  const sign = reasoned(raw, 'sign_to_leader', (s, w) => (s === 1 || s === -1 ? s : fail(w)), nulls, where)
  return {
    feature: str(raw.feature, `${where}.feature`),
    alikenessToLeader: orNull(num)(raw.alikeness_to_leader, `${where}.alikeness_to_leader`),
    relationToLeader: orNull(num)(raw.relation_to_leader, `${where}.relation_to_leader`),
    signToLeader: sign,
    signAgreement: orNull(num)(raw.sign_agreement, `${where}.sign_agreement`),
    relationEarly: reasoned(raw, 'relation_early', num, nulls, where),
    relationLate: reasoned(raw, 'relation_late', num, nulls, where),
    nDatesEarly: int(raw.n_dates_early, `${where}.n_dates_early`),
    nDatesLate: int(raw.n_dates_late, `${where}.n_dates_late`),
    exclusions: strs(raw.exclusions, `${where}.exclusions`),
    sameAs: strs(raw.same_as, `${where}.same_as`),
    nullReasons: nulls,
  }
}

function mapGroup(v: unknown, where: string): MapGroup {
  const raw = obj(v, where)
  const nulls = reasons(raw.null_reasons, `${where}.null_reasons`)
  const composite = reasoned(raw, 'composite_members', obj, nulls, where)
  return {
    group: str(raw.group, `${where}.group`),
    leader: str(raw.leader, `${where}.leader`),
    family: str(raw.family, `${where}.family`),
    members: arr(raw.members, `${where}.members`).map((m, i) => mapMember(m, `${where}.members[${i}]`)),
    compositeMembers: composite === null ? null : {
      nAdmissibleMembers: int(composite.n_admissible_members, `${where}.composite_members.n_admissible_members`),
      minMembersPresent: int(composite.min_members_present, `${where}.composite_members.min_members_present`),
    },
    nullReasons: nulls,
  }
}

/**
 * A price column that no input can be: the close and the volume. The column that sizes the stocks of a date for the
 * liquidity cut may be an input too (the rank by money traded).
 */
const neverAnInput = (read: PriceRead) => read.column === 'close' || read.column === 'volume' || !read.readFor.includes('universe_liquidity')

/** A column name as the engine matches a declaration (`_fold`): Python's `strip()` (no U+FEFF, but U+001C to U+001F and U+0085) and a case fold. */
const fold = (name: string) => name.replace(/^(?:[^\S\uFEFF]|[\x1c-\x1f\x85])+|(?:[^\S\uFEFF]|[\x1c-\x1f\x85])+$/g, '').toLowerCase()

/**
 * The map as served, read strictly: another schema or version, evidence, a field off the engine's allowlist, a link
 * field anywhere, a missing field, a null without its reason, or groups that do not partition the inputs is refused
 * (`null`), so a page never draws half a map.
 */
export function parseFeatureMap(body: unknown, exposureEventId: string | null = null): FeatureMap | null {
  try {
    const raw = obj(body, 'artifact')
    if (raw.schema !== MAP_SCHEMA || raw.schema_version !== MAP_SCHEMA_VERSION || raw.kind !== 'map') return null
    if (raw.label_free !== true || raw.price_free !== false) return null
    checkMapFields(raw, '')
    checkNoLinkFields(raw, 'artifact')
    const key = obj(raw.key, 'key')
    if (key.schema_version !== MAP_SCHEMA_VERSION) return null
    const lens = obj(raw.lens, 'lens')
    const evidencePeriod = dateRanges(key.evidence_period, 'key.evidence_period')
    if (JSON.stringify(dateRanges(lens.evidence_period, 'lens.evidence_period')) !== JSON.stringify(evidencePeriod)) fail('lens.evidence_period')
    const selection = obj(raw.feature_selection, 'feature_selection')
    const mode = selection.mode === 'explicit' || selection.mode === 'all_numeric' ? selection.mode : fail('feature_selection.mode')
    const labelColumns = strs(selection.label_columns, 'feature_selection.label_columns')
    const excludedAsLabels = strs(selection.excluded_as_labels, 'feature_selection.excluded_as_labels')
    const priceReads = arr(raw.price_reads, 'price_reads').map((p, i) => {
      const read = obj(p, `price_reads[${i}]`)
      return { column: str(read.column, `price_reads[${i}].column`), readFor: strs(read.read_for, `price_reads[${i}].read_for`), caveat: str(read.caveat, `price_reads[${i}].caveat`) }
    })
    const units = obj(raw.units, 'units')
    const universe = obj(raw.universe, 'universe')
    const universeNulls = reasons(universe.null_reasons, 'universe.null_reasons')
    const universeHash = str(key.universe_hash, 'key.universe_hash')
    if (universe.universe_hash !== universeHash) fail('universe.universe_hash')
    const trust = obj(raw.trust_line, 'trust_line')
    const trustNulls = reasons(trust.null_reasons, 'trust_line.null_reasons')
    const layer = obj(raw.group_layer, 'group_layer')
    const features = arr(raw.features, 'features').map((f, i) => mapFeature(f, `features[${i}]`))
    const groups = arr(raw.groups, 'groups').map((g, i) => mapGroup(g, `groups[${i}]`))
    const notGrouped = arr(layer.not_grouped, 'group_layer.not_grouped').map((n, i) => {
      const entry = obj(n, `group_layer.not_grouped[${i}]`)
      return { feature: str(entry.feature, `group_layer.not_grouped[${i}].feature`), reason: str(entry.reason, `group_layer.not_grouped[${i}].reason`) }
    })
    // What a page relies on: the groups and the inputs left out partition the inputs, each group's leader among its
    // members, leaders distinct, "Same as" naming other inputs, and no declared label among the inputs.
    const inputs = features.map((f) => f.feature)
    const inputSet = new Set(inputs)
    if (inputSet.size !== inputs.length) fail('features: an input twice')
    const placed = [...groups.flatMap((g) => g.members.map((m) => m.feature)), ...notGrouped.map((n) => n.feature)]
    if (placed.length !== inputSet.size || new Set(placed).size !== placed.length || !placed.every((f) => inputSet.has(f))) fail('groups: not a partition of the inputs')
    if (new Set(groups.map((g) => g.leader)).size !== groups.length || new Set(groups.map((g) => g.group)).size !== groups.length) fail('groups: a leader twice')
    for (const g of groups) {
      if (!g.members.some((m) => m.feature === g.leader)) fail(`${g.group}: leader not a member`)
      for (const m of g.members) if (m.sameAs.some((s) => s === m.feature || !inputSet.has(s))) fail(`${g.group}: same as an outsider`)
    }
    const labels = new Set([...labelColumns, ...excludedAsLabels, ...priceReads.filter(neverAnInput).map((p) => p.column)].map(fold))
    if (inputs.some((f) => labels.has(fold(f)))) fail('features: a label or price column as an input')
    const trustLine: TrustLine = {
      medianStocksPerDate: reasoned(trust, 'median_stocks_per_date', num, trustNulls, 'trust_line'),
      nSessionsUsed: int(trust.n_sessions_used, 'trust_line.n_sessions_used'),
      nMonthsUsed: int(trust.n_months_used, 'trust_line.n_months_used'),
      firstSessionUsed: reasoned(trust, 'first_session_used', date, trustNulls, 'trust_line'),
      lastSessionUsed: reasoned(trust, 'last_session_used', date, trustNulls, 'trust_line'),
      shortfalls: strs(trust.shortfalls, 'trust_line.shortfalls'),
      nullReasons: trustNulls,
    }
    const nSessionsWithMembers = int(universe.n_sessions_with_members, 'universe.n_sessions_with_members')
    if (trustLine.nSessionsUsed > nSessionsWithMembers) fail('trust_line.n_sessions_used')
    return {
      schemaVersion: MAP_SCHEMA_VERSION,
      keySha256: str(raw.key_sha256, 'key_sha256'),
      datasetId: str(key.dataset_id, 'key.dataset_id'),
      universeHash,
      methodVersion: str(key.method_version, 'key.method_version'),
      evidencePeriod,
      darkWindowMonths: int(lens.dark_window_months, 'lens.dark_window_months'),
      minStocksPerDate: int(lens.min_stocks_per_date, 'lens.min_stocks_per_date'),
      featureSelection: { mode, labelColumns, excludedAsLabels },
      priceReads,
      notInMap: strs(raw.not_in_map, 'not_in_map'),
      units: Object.fromEntries(Object.entries(units).map(([k, u]) => [k, str(u, `units.${k}`)])),
      universe: {
        firstSession: date(universe.first_session, 'universe.first_session'),
        lastSession: date(universe.last_session, 'universe.last_session'),
        nSessions: int(universe.n_sessions, 'universe.n_sessions'),
        nEntities: int(universe.n_entities, 'universe.n_entities'),
        nSessionsWithMembers,
        medianMembersPerSession: reasoned(universe, 'median_members_per_session', num, universeNulls, 'universe'),
      },
      trustLine,
      features,
      familyOrder: strs(layer.family_order, 'group_layer.family_order'),
      unassignedFeatures: strs(layer.unassigned_features, 'group_layer.unassigned_features'),
      notGrouped,
      groups,
      exposureEventId,
    }
  } catch (error) {
    if (error instanceof Malformed) return null
    throw error
  }
}

/**
 * The route's answer without a target: `{artifact, exposure, ...}` (ENG-590, goal check stage A). The artifact must
 * be the map; evidence or a bare map is refused (`null`). The exposure event is read as `parseEvidenceResponse` reads it.
 */
export function parseMapResponse(body: unknown): FeatureMap | null {
  const wrapped = unwrap(body)
  return wrapped ? parseFeatureMap(wrapped.artifact, wrapped.exposureEventId) : null
}

/** What a page reads for the map: served, not served (no route yet, or none for the publication), locked to a plan (403), or failed. */
export type FeatureMapRead =
  | Readonly<{ kind: 'served'; map: FeatureMap }>
  | Readonly<{ kind: 'not-served' }>
  | Readonly<{ kind: 'locked'; reason: string }>
  | Readonly<{ kind: 'failed'; error: ModelLabError }>

/** The map read's outcome as a page state, never thrown, worded as the evidence read's. */
export async function readFeatureMap(read: () => Promise<FeatureMap | null>): Promise<FeatureMapRead> {
  const outcome = await readRoute(read)
  return outcome.kind === 'served' ? { kind: 'served', map: outcome.value } : outcome
}
