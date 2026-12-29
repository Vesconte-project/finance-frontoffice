import type { Capabilities, CapabilityAvailability, FeatureEntry } from './capabilities'

/*
 * The Feature Lab, version one (N-decisions §6): Catalogue, Dossier and Sets, read-only, at
 * `/lab/features`. Everything here is read from the capabilities payload (`features`, `jobs`,
 * the Features step), the same one the composer draws from. The pages also read two routes of
 * their own: `features/used-by` (`feature-use.ts`) and `features/evidence` (`feature-stats.ts`),
 * which is closed in production.
 *
 * What the payload serves (finance-backend `app/model_lab_capabilities.py`, `capabilities-v1`):
 * - `features.families`: each family's id, availability (with its reason) and the columns a run
 *   takes when the family is chosen;
 * - `features.base_columns`: the returns every run takes, whatever the families;
 * - `features.runnable_columns`: every column a run can use today;
 * - `features.choose_columns`: whether a run may take single features (not yet: whole families);
 * - `features.catalogue`: one entry per feature, joined to its feature-store definition
 *   (description, timing, lag, lookback). An older backend sends null: the page then tags the
 *   definitions "Needs data" and never writes its own.
 *
 * The catalogue's group table reads the label-free map and the evidence (`feature-catalogue.ts`,
 * `feature-stats.ts`); this file keeps the capabilities side the Feature Lab pages share.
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

/** The served families that cannot be used yet and that the table (its `drawn` families) does not show: what the catalogue leaves out, each with its served availability. */
export function familiesLeftOut(view: CatalogueView, drawn: ReadonlySet<string>): readonly FeatureGroup[] {
  return view.groups.filter((g) => g.kind === 'family' && g.availability.state !== 'available' && !drawn.has(g.id))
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

/* ---------- the served catalogue's words (BE-40) ---------- */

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

/**
 * How many kept models use a feature, as the page writes it. Some models not read make the
 * count a lower bound, zero included: "≥0", never a plain "0" that would say nothing uses it.
 */
export function modelsText(used: Readonly<{ count: number; atLeast: boolean }>): string {
  return `${used.atLeast ? '≥' : ''}${used.count}`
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
