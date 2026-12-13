import type { CatalogueView, FeatureRow } from './feature-lab'
import { MAP_ADMISSIBILITY_CHECKS, type EvidenceGroup, type EvidenceTarget, type FeatureEvidence, type FeatureMap, type Interval, type MapGroup } from './feature-stats'

/*
 * The catalogue as a group table (Feature Lab design v2 §3.1, F0 board ENG-575, unit F2 ENG-585).
 *
 * One row per look-alike group, in a fixed order: the map's family order, then the leader's name A to Z.
 * The order never follows a value. Everything a row shows comes from two served artifacts:
 * - the label-free map (`ml_lab.feature_map`): the group, its inputs, "Same as", how alike they are,
 *   each input's data health and its return-free checks, and the trust line;
 * - the evidence for one target (`ml_lab.feature_evidence`), only when served: the measured link beside
 *   the corrected (shrunk) one, its interval, the smallest detectable effect, the interval around zero
 *   and the timing-scrambled (shift) band.
 * A number neither serves is never drawn: the page shows "Being built" or the engine's null reason.
 */

/** The catalogue's two targets, as tabs, and the Return table's two bases. */
export type CatalogueTarget = 'return' | 'risk'
export type ReturnBasis = 'removed' | 'total'
export type CatalogueOrder = 'family' | 'name' | 'runs'

export type GroupQuery = Readonly<{
  q: string
  scope: 'all' | 'runs'
  source: string | null
  family: string | null
  timing: string | null
  target: CatalogueTarget
  basis: ReturnBasis
  order: CatalogueOrder
}>

const one = (v: string | string[] | undefined): string | null => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null)

/** The table's query from the address; anything unknown falls back to its default. */
export function parseGroupQuery(params: Readonly<Record<string, string | string[] | undefined>>): GroupQuery {
  const order = one(params.order)
  return {
    q: (one(params.q) ?? '').trim().toLowerCase(),
    scope: one(params.scope) === 'runs' ? 'runs' : 'all',
    source: one(params.source),
    family: one(params.family),
    timing: one(params.timing),
    target: one(params.target) === 'risk' ? 'risk' : 'return',
    basis: one(params.basis) === 'total' ? 'total' : 'removed',
    order: order === 'name' || order === 'runs' ? order : 'family',
  }
}

/** The engine's target for the tab and basis a reader chose. */
export function evidenceTarget(query: Pick<GroupQuery, 'target' | 'basis'>): EvidenceTarget {
  if (query.target === 'risk') return 'forward_risk'
  return query.basis === 'total' ? 'forward_total_return' : 'market_removed_return'
}

/** One input of a group, with what the capabilities catalogue serves about it (null when it does not list it). */
export type GroupInput = Readonly<{
  feature: string
  leader: boolean
  /** The other inputs that are this one under another name. */
  sameAs: readonly string[]
  /** Kept out of the composite, with the engine's closed reasons. */
  exclusions: readonly string[]
  row: FeatureRow | null
}>

/** A group's link at the display horizon for one target: every number as served, null with its reason when not. */
export type GroupLink = Readonly<{
  measured: number | null
  corrected: number | null
  /** The interval on the corrected value ("about 80 to 90%"). */
  interval: Interval | null
  /** The smallest effect this sample would catch. */
  detectable: number | null
  /** Noise reference (a): the measured link's interval, moved to sit around zero. */
  zeroBand: Interval | null
  /** Noise reference (b): the same input against returns shifted in time. */
  shiftBand: Interval | null
  shifts: number | null
  standsApart: boolean
  notAdmissible: readonly string[]
  /** Each missing value's own reason, from the engine's null reasons for that field; null when it is served. */
  reasons: Readonly<{ measured: string | null; corrected: string | null; detectable: string | null }>
}>

export type GroupRow = Readonly<{
  id: string
  leader: string
  family: string
  inputs: readonly GroupInput[]
  /** The lowest alikeness of a member to its leader, 0 to 1; null for a group of one. */
  leastAlike: number | null
  /** The lowest share of lens rows with a value among its inputs, 0 to 1. */
  health: number | null
  /** Return-free checks: failed and evaluated, over all inputs. */
  checks: Readonly<{ failed: readonly string[]; passed: number; evaluated: number }>
  /** Inputs a run can use today. */
  inRuns: number
  /** The link for the chosen target, when its evidence is served and lists the group. */
  link: GroupLink | null
}>

export type FamilyBlock = Readonly<{ family: string; rows: readonly GroupRow[] }>

/** The return-free checks of a map input: passed among those the map ran, and the failed ones. */
function inputChecks(map: FeatureMap, feature: string): Readonly<{ failed: readonly string[]; passed: number; evaluated: number }> {
  const f = map.features.find((x) => x.feature === feature)
  if (!f) return { failed: [], passed: 0, evaluated: 0 }
  const evaluated = Math.max(0, MAP_ADMISSIBILITY_CHECKS.length - f.admissibility.notEvaluated.length)
  return { failed: f.admissibility.failed, passed: Math.max(0, evaluated - f.admissibility.failed.length), evaluated }
}

/** The engine's reason for one null field: its own entry, else the record's, else the group's. */
function fieldReason(field: string, ...maps: readonly Readonly<Record<string, string>>[]): string | null {
  for (const m of maps) if (m[field]) return m[field]
  for (const m of maps) {
    const v = Object.values(m)[0]
    if (v) return v
  }
  return null
}

/** A group's link from the evidence, at the display horizon. */
export function groupLink(evidence: FeatureEvidence, group: EvidenceGroup): GroupLink {
  const record = group.evidence
  const at = record?.horizons?.find((h) => h.horizon === evidence.displayHorizon) ?? null
  const iv = at?.interval90 ?? null
  // The interval belongs to the estimate: without it there is no band to move to zero.
  const centre = at?.estimate ?? null
  const zeroBand = iv && centre !== null ? { low: iv.low - centre, high: iv.high - centre } : null
  const sh = group.shrinkage
  return {
    measured: sh.raw,
    corrected: sh.shrunk,
    interval: sh.interval,
    detectable: at?.smallestDetectableEffect ?? null,
    zeroBand,
    shiftBand: record?.shiftBand?.band ?? null,
    shifts: record?.shiftBand ? record.shiftBand.nIndependentShifts : null,
    standsApart: sh.standsApart === true,
    notAdmissible: record?.admissibility.notAdmissible ? record.admissibility.failed : [],
    reasons: {
      measured: sh.raw === null ? fieldReason('raw', sh.nullReasons, group.nullReasons) : null,
      corrected: sh.shrunk === null ? fieldReason('shrunk', sh.nullReasons, group.nullReasons) : null,
      detectable: at?.smallestDetectableEffect == null ? fieldReason('smallest_detectable_effect', at?.nullReasons ?? {}, record?.nullReasons ?? {}, group.nullReasons) : null,
    },
  }
}

/** The map and the evidence are one publication: same dataset and the same dates read. Otherwise the links are not drawn. */
export function samePublication(map: FeatureMap, evidence: FeatureEvidence): boolean {
  const dates = (r: readonly Readonly<{ start: string; end: string }>[]) => r.map((d) => `${d.start}/${d.end}`).join(',')
  return map.datasetId === evidence.datasetId && dates(map.evidencePeriod) === dates(evidence.evidencePeriod)
}

/** The map's groups as rows, joined to the capabilities catalogue and, when served, to one target's evidence. */
export function groupRows(map: FeatureMap, view: CatalogueView | null, evidence: FeatureEvidence | null): readonly GroupRow[] {
  const caps = new Map((view?.groups ?? []).flatMap((g) => g.features).map((r) => [r.id, r]))
  const linked = new Map((evidence && samePublication(map, evidence) ? evidence.groups : []).map((g) => [g.group, g]))
  const health = new Map(map.features.map((f) => [f.feature, f.health.shareWithValue]))
  return map.groups.map((g: MapGroup): GroupRow => {
    const inputs = [...g.members]
      .sort((a, b) => Number(b.feature === g.leader) - Number(a.feature === g.leader) || a.feature.localeCompare(b.feature))
      .map((m) => ({ feature: m.feature, leader: m.feature === g.leader, sameAs: m.sameAs, exclusions: m.exclusions, row: caps.get(m.feature) ?? null }))
    const alike = g.members.filter((m) => m.feature !== g.leader).map((m) => m.alikenessToLeader).filter((v): v is number => v !== null)
    const shares = g.members.map((m) => health.get(m.feature)).filter((v): v is number => typeof v === 'number')
    const checks = g.members.map((m) => inputChecks(map, m.feature))
    const ev = linked.get(g.group)
    return {
      id: g.group,
      leader: g.leader,
      family: g.family,
      inputs,
      leastAlike: alike.length > 0 ? Math.min(...alike) : null,
      health: shares.length > 0 ? Math.min(...shares) : null,
      checks: { failed: [...new Set(checks.flatMap((c) => c.failed))], passed: checks.reduce((n, c) => n + c.passed, 0), evaluated: checks.reduce((n, c) => n + c.evaluated, 0) },
      inRuns: inputs.filter((i) => i.row?.inRuns).length,
      link: evidence && ev ? groupLink(evidence, ev) : null,
    }
  })
}

/** The rows a reader asked for, in the fixed family order (A to Z inside each), or by name, or by inputs in runs. */
export function groupTable(map: FeatureMap, rows: readonly GroupRow[], query: GroupQuery): readonly FamilyBlock[] {
  const kept = rows.filter((r) =>
    (!query.q || r.inputs.some((i) => i.feature.toLowerCase().includes(query.q) || i.sameAs.some((s) => s.toLowerCase().includes(query.q)))) &&
    (query.scope === 'all' || r.inRuns > 0) &&
    (!query.family || r.family === query.family) &&
    (!query.source || r.inputs.some((i) => i.row?.entry?.source === query.source)) &&
    (!query.timing || r.inputs.some((i) => i.row?.entry?.asofTiming === query.timing))
  )
  const byName = (a: GroupRow, b: GroupRow) => a.leader.localeCompare(b.leader)
  if (query.order !== 'family') {
    const sorted = [...kept].sort(query.order === 'runs' ? (a, b) => b.inRuns - a.inRuns || byName(a, b) : byName)
    return sorted.length > 0 ? [{ family: '', rows: sorted }] : []
  }
  const order = [...map.familyOrder, ...new Set(kept.map((r) => r.family).filter((f) => !map.familyOrder.includes(f)))]
  return order.map((family) => ({ family, rows: kept.filter((r) => r.family === family).sort(byName) })).filter((b) => b.rows.length > 0)
}

/** The map's inputs that are the same for every stock (market series): listed, never given a link. */
export function marketSeries(map: FeatureMap): readonly string[] {
  return map.features.filter((f) => f.role === 'market_series').map((f) => f.feature)
}

/** Distinct models using any of a group's inputs, as served by "Used by"; null when it is not served. */
export function groupModels(use: Readonly<{ features: readonly Readonly<{ feature: string; usedBy: readonly Readonly<{ modelId: string }>[] }>[] | null; counts: Readonly<{ unread: number }> | null }>, inputs: readonly string[]): Readonly<{ count: number; atLeast: boolean }> {
  const ids = new Set((use.features ?? []).filter((f) => inputs.includes(f.feature)).flatMap((f) => f.usedBy.map((u) => u.modelId)))
  return { count: ids.size, atLeast: (use.counts?.unread ?? 0) > 0 }
}

/** The engine's closed reasons, in the reader's words. */
const REASON_WORDS: Readonly<Record<string, string>> = {
  insufficient_dates: 'Too few dates',
  too_few_batches: 'Too few stretches',
  no_cross_section: 'Same for every stock',
  no_admissible_member: 'No input passes',
  too_few_stocks: 'Too few stocks per date',
  too_little_history: 'Too little history',
  not_admissible: 'Not admissible',
}
export const reasonWords = (reason: string | null): string => (reason ? REASON_WORDS[reason] ?? reason.replace(/_/g, ' ') : 'Not served')

/** A trust-line shortfall in the reader's words. */
export const shortfallWords = (s: string): string => REASON_WORDS[s] ?? s.replace(/_/g, ' ')

/** A link value as the table prints it: signed, three decimals. */
export function linkText(v: number): string {
  const r = Math.round(v * 1000) / 1000
  return r === 0 ? '0.000' : `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(3)}`
}
