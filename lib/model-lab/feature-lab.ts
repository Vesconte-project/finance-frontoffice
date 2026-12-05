import type { Capabilities, CapabilityAvailability, FeatureEntry } from './capabilities'
import { VERDICTS, type FeatureStatistics, type Verdict } from './feature-stats'

/*
 * The Feature Lab, version one (N-decisions §6): Catalogue, Dossier and Sets, read-only, at
 * `/lab/features`. Everything here is read from the capabilities payload (`features`, `jobs`,
 * the Features step), the same one the composer draws from. There is no Feature Lab route.
 *
 * What the payload serves today (finance-backend 483d953, `capabilities-v1`):
 * - `features.families`: each family's id, availability (with its reason) and the columns a run
 *   takes when the family is chosen;
 * - `features.base_columns`: the returns every run takes, whatever the families;
 * - `features.runnable_columns`: every column a run can use today;
 * - `features.choose_columns`: whether a run may take single features (not yet: whole families);
 * - `features.catalogue`: null. The feature-store join (definition, timing, lag, lookback) is
 *   not served yet. When it is, the same reader draws it; until then the page tags the
 *   definitions "Needs data" and never writes its own.
 *
 * Statistics (link to target, decay, look-alikes, verdicts, which models use a feature) have no
 * served source: they are drawn as tagged blocks, never as numbers.
 */

/** A feature's address segment: the column name as served. */
export const FEATURE_ID = /^[A-Za-z0-9_]{1,64}$/
export const isFeatureId = (id: string): boolean => FEATURE_ID.test(id)

/** The group of the returns every run takes (`base_columns`); not a family, so drawn in ink. */
export const ALWAYS_IN = 'Always in'

export type FeatureRow = Readonly<{
  id: string
  /** The family whose choice brings it into a run; null for an always-in return or a catalogue entry outside the families. */
  family: string | null
  /** One of the returns every run takes. */
  base: boolean
  /** In `runnable_columns`: a run can use it today. */
  inRuns: boolean
  availability: CapabilityAvailability
  /** The served catalogue entry (definition, timing, lag); null while the catalogue is not served. */
  entry: FeatureEntry | null
  /** Its place in the served catalogue; null while the catalogue is not served. */
  entryIndex: number | null
}>

export type FeatureGroup = Readonly<{
  /** The family id as served, or `ALWAYS_IN`, or `OUTSIDE_FAMILIES`. */
  id: string
  kind: 'family' | 'always' | 'outside'
  availability: CapabilityAvailability
  features: readonly FeatureRow[]
}>

/** Catalogue entries that no family and no always-in return lists (only once the catalogue is served). */
export const OUTSIDE_FAMILIES = 'Outside the families'

export type CatalogueView = Readonly<{
  groups: readonly FeatureGroup[]
  /** How many listed features a run can use today. */
  inRuns: number
  /** Whether definitions, timing and lag are served (the feature-store catalogue). */
  definitionsServed: boolean
  /** Whether a run may take single features. */
  chooseColumns: CapabilityAvailability
}>

const AVAILABLE: CapabilityAvailability = { state: 'available', reason: null, served: 'available' }

/** The reason drawn with "Needs data" while the catalogue is not served. */
export const DEFINITIONS_REASON = 'Definitions, timing and lag are not published yet.'

function row(id: string, family: string | null, base: boolean, caps: Capabilities, fallback: CapabilityAvailability, entries: ReadonlyMap<string, FeatureEntry>): FeatureRow {
  const entry = entries.get(id) ?? null
  const entryIndex = entry ? caps.features.catalogue!.indexOf(entry) : null
  return { id, family, base, inRuns: caps.features.runnableColumns.includes(id), availability: entry ? entry.availability : fallback, entry, entryIndex }
}

/** The catalogue, grouped: the always-in returns first, then each family in served order, then any catalogue entry outside them. */
export function catalogueView(caps: Capabilities): CatalogueView {
  const { features } = caps
  const entries = new Map((features.catalogue ?? []).map((e) => [e.id, e]))
  const seen = new Set<string>()
  const groups: FeatureGroup[] = []
  const base = features.baseColumns.filter((id) => !seen.has(id) && seen.add(id))
  if (base.length > 0) {
    const rows = base.map((id) => row(id, null, true, caps, features.runnableColumns.includes(id) ? AVAILABLE : { state: 'not_yet', reason: 'Not in runs yet.', served: 'not_yet' }, entries))
    groups.push({ id: ALWAYS_IN, kind: 'always', availability: AVAILABLE, features: rows })
  }
  for (const family of features.families) {
    const ids = family.columns.filter((id) => !seen.has(id) && seen.add(id))
    groups.push({ id: family.id, kind: 'family', availability: family.availability, features: ids.map((id) => row(id, family.id, false, caps, family.availability, entries)) })
  }
  const outside = (features.catalogue ?? []).filter((e) => !seen.has(e.id) && seen.add(e.id))
  if (outside.length > 0) {
    groups.push({ id: OUTSIDE_FAMILIES, kind: 'outside', availability: AVAILABLE, features: outside.map((e) => row(e.id, null, false, caps, e.availability, entries)) })
  }
  const inRuns = groups.reduce((n, g) => n + g.features.filter((f) => f.inRuns).length, 0)
  return { groups, inRuns, definitionsServed: features.catalogue !== null, chooseColumns: features.chooseColumns }
}

/** One feature by its served id, or null when the catalogue does not list it. */
export function findFeature(view: CatalogueView, id: string): FeatureRow | null {
  for (const group of view.groups) for (const feature of group.features) if (feature.id === id) return feature
  return null
}

/**
 * The sets the composer offers today: a run takes whole families, so each available family
 * with columns is one Vesconte set (N-decisions §6, "the three Vesconte sets that are today's
 * families"). Sets of single features wait for `choose_columns` and a sets route.
 */
export function vesconteSets(view: CatalogueView): readonly FeatureGroup[] {
  return view.groups.filter((g) => g.kind === 'family' && g.availability.state === 'available' && g.features.length > 0)
}

/** The served word for a feature's timing, in the reader's words where this site knows it. */
export function timingWord(asof: string | null): string | null {
  if (asof === null) return null
  if (asof === 'close_t') return 'At close'
  if (asof === 'macro_asof_t') return 'Market close'
  if (asof === 'static') return 'Fixed'
  return asof
}

/** `lag 1d · 20d back`, or null when nothing about timing is served. */
export function lagText(entry: FeatureEntry | null): string | null {
  if (!entry) return null
  const parts = [entry.minimumLagDays !== null ? `lag ${entry.minimumLagDays}d` : null, entry.lookbackDays !== null ? `${entry.lookbackDays}d back` : null].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : null
}

/* ---------- the catalogue table (round-3 FeaturesCatalogue), BE-40 ---------- */

/** A store family (`source`, BE-40) in the reader's words; the backend serves ids only. */
export const SOURCE_WORDS: Readonly<Record<string, string>> = {
  technical: 'Technical',
  cross_sectional: 'Ranks',
  macro: 'Macro',
  return_metric: 'Return measures',
  entity_attribute: 'Company facts',
  composite: 'Blends',
  contextual: 'Context',
}
export const sourceWord = (id: string | null): string | null => (id === null ? null : SOURCE_WORDS[id] ?? id)

/** The board's source tiles the feature store has no definitions for: drawn "Being built", never with a count (BE-40 report). */
export const UNSTORED_SOURCES: readonly Readonly<{ name: string; what: string }>[] = [
  { name: 'Price extras', what: 'Built from prices on file' },
  { name: 'Fundamentals', what: 'Ratios after filing' },
  { name: 'Events', what: 'Results, filings, dividends' },
  { name: 'Our ratings', what: 'Long term scores by date' },
]

/** One served source as a tile: its count and its features, each a dot. */
export type SourceTile = Readonly<{ id: string; name: string; definitions: number; inRuns: number; features: readonly FeatureRow[] }>

/** The catalogue's rows, flat, in served order (the runnable ones first, as BE-40 serves them). */
export function catalogueRows(view: CatalogueView): readonly FeatureRow[] {
  const rows = view.groups.flatMap((g) => g.features)
  const order = new Map(rows.map((r, i) => [r.id, i]))
  // With the catalogue served, its own order; otherwise the groups' order.
  return [...rows].sort((a, b) => (a.entry && b.entry ? (a.entryIndex ?? 0) - (b.entryIndex ?? 0) : order.get(a.id)! - order.get(b.id)!))
}

/** Tiles of the served sources (`catalogue_sources`, largest first), or null while the catalogue is not served. */
export function sourceTiles(caps: Capabilities, view: CatalogueView): readonly SourceTile[] | null {
  const sources = caps.features.catalogueSources
  if (!sources) return null
  const rows = catalogueRows(view)
  return sources.map((s) => ({ id: s.id, name: sourceWord(s.id) ?? s.id, definitions: s.definitions, inRuns: s.inRuns, features: rows.filter((r) => r.entry?.source === s.id) }))
}

export type CatalogueSort = 'link' | 'name' | 'used'
export type CatalogueQuery = Readonly<{
  q: string
  scope: 'all' | 'runs'
  source: string | null
  family: string | null
  timing: string | null
  verdict: Verdict | null
  sort: CatalogueSort
  page: number
}>

/** Rows per page, as the board pages them ("1–12 of …"). */
export const PAGE_SIZE = 12
/** Rows a page opens on a phone; the rest of the twelve sit behind "Show N more" (FV-35). */
export const PHONE_OPEN_FEATURES = 6

/**
 * How many kept models use a feature, as the page writes it. Some models not read make the
 * count a lower bound, zero included: "≥0", never a plain "0" that would say nothing uses it.
 */
export function modelsText(used: Readonly<{ count: number; atLeast: boolean }>): string {
  return `${used.atLeast ? '≥' : ''}${used.count}`
}

const one = (v: string | string[] | undefined): string | null => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null)

/** The table's query from the address; anything unknown falls back to its default. */
export function parseCatalogueQuery(params: Readonly<Record<string, string | string[] | undefined>>, sorts: readonly CatalogueSort[]): CatalogueQuery {
  const sort = one(params.sort)
  const page = Number(one(params.page) ?? 1)
  const verdict = one(params.verdict)
  return {
    q: (one(params.q) ?? '').trim().toLowerCase(),
    scope: one(params.scope) === 'runs' ? 'runs' : 'all',
    source: one(params.source),
    family: one(params.family),
    timing: one(params.timing),
    verdict: verdict && (VERDICTS as readonly string[]).includes(verdict) ? (verdict as Verdict) : null,
    sort: sort && (sorts as readonly string[]).includes(sort) ? (sort as CatalogueSort) : sorts[0],
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  }
}

/** The group a row belongs to, as the family filter names it. */
export const rowFamily = (row: FeatureRow): string => (row.base ? ALWAYS_IN : row.family ?? OUTSIDE_FAMILIES)

/** One page of the filtered, sorted rows, with what the pager needs. */
export function catalogueTable(
  rows: readonly FeatureRow[],
  query: CatalogueQuery,
  stats: FeatureStatistics | null,
  count: ((id: string) => number) | null,
): Readonly<{ rows: readonly FeatureRow[]; total: number; page: number; pages: number; first: number; last: number }> {
  const kept = rows.filter((r) =>
    (!query.q || r.id.toLowerCase().includes(query.q) || (r.entry?.description ?? '').toLowerCase().includes(query.q)) &&
    (query.scope === 'all' || r.inRuns) &&
    (!query.source || r.entry?.source === query.source) &&
    (!query.family || rowFamily(r) === query.family) &&
    (!query.timing || r.entry?.asofTiming === query.timing) &&
    (!query.verdict || stats?.features[r.id]?.verdict === query.verdict)
  )
  const byName = (a: FeatureRow, b: FeatureRow) => a.id.localeCompare(b.id)
  const sorted = [...kept].sort(
    query.sort === 'name' ? byName
      : query.sort === 'used' && count ? (a, b) => count(b.id) - count(a.id) || byName(a, b)
      : query.sort === 'link' && stats ? (a, b) => Math.abs(stats.features[b.id]?.link ?? 0) - Math.abs(stats.features[a.id]?.link ?? 0) || byName(a, b)
      : () => 0
  )
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const page = Math.min(query.page, pages)
  const start = (page - 1) * PAGE_SIZE
  const shown = sorted.slice(start, start + PAGE_SIZE)
  return { rows: shown, total: sorted.length, page, pages, first: shown.length ? start + 1 : 0, last: start + shown.length }
}

/** The pager's page links: first, last, the current one and its neighbours, with gaps. */
export function pagerPages(page: number, pages: number): readonly (number | 'gap')[] {
  const want = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...want].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap')
    out.push(p)
  })
  return out
}

/** `At close lag 1d`, as the board's Timing column reads; null while timing is not served. */
export function timingCell(entry: FeatureEntry | null): Readonly<{ when: string; lag: string | null }> | null {
  const when = timingWord(entry?.asofTiming ?? null)
  if (!entry || !when) return null
  return { when, lag: entry.minimumLagDays !== null ? `lag ${entry.minimumLagDays}d` : null }
}

/* ---------- sets (round-3 FeaturesSets): today's family sets, compared ---------- */

export type SetCompare = Readonly<{ onlyA: readonly string[]; both: readonly string[]; onlyB: readonly string[] }>

/** Which features two sets share, from their served columns. */
export function compareSets(a: FeatureGroup, b: FeatureGroup): SetCompare {
  const inA = new Set(a.features.map((f) => f.id))
  const inB = new Set(b.features.map((f) => f.id))
  return {
    onlyA: [...inA].filter((id) => !inB.has(id)),
    both: [...inA].filter((id) => inB.has(id)),
    onlyB: [...inB].filter((id) => !inA.has(id)),
  }
}

/** The two sets a reader ticked (`?a=&b=`), or the first two. */
export function pickedSets(sets: readonly FeatureGroup[], a: string | null, b: string | null): readonly [FeatureGroup | null, FeatureGroup | null] {
  const find = (id: string | null) => (id ? sets.find((s) => s.id === id) ?? null : null)
  const first = find(a) ?? sets[0] ?? null
  const second = find(b && b !== first?.id ? b : null) ?? sets.find((s) => s !== first) ?? null
  return [first, second]
}
