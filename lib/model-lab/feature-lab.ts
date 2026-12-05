import type { Capabilities, CapabilityAvailability, CapabilityJob, FeatureEntry } from './capabilities'
import type { AvailabilityTag } from './availability'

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
  return { id, family, base, inRuns: caps.features.runnableColumns.includes(id), availability: entry ? entry.availability : fallback, entry }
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

export type JobsUsing = Readonly<{
  /** The jobs a run can do today with this feature in it. */
  usable: readonly CapabilityJob[]
  /** Jobs listed but not available, each with its own tag. */
  waiting: readonly CapabilityJob[]
}>

/**
 * The jobs that may use a feature, read from the payload: the Features step and its `families`
 * setting carry no `applies_when`, so every available job takes features; a feature that is
 * not available itself is used by none. Null when the step is conditioned in a way this page
 * does not draw (a newer payload): the page then says it is not evaluated, never guesses.
 */
export function jobsUsing(caps: Capabilities, feature: FeatureRow): JobsUsing | null {
  const step = caps.sections.find((s) => s.id === 'features')
  const setting = step?.settings.find((s) => s.id === 'families')
  if (!step || !setting || setting.appliesWhen !== null) return null
  const usable = feature.availability.state === 'available' && feature.inRuns && step.availability.state === 'available' && setting.availability.state === 'available'
  const listed = caps.jobs.filter((j) => !j.example)
  return {
    usable: usable ? listed.filter((j) => j.availability.state === 'available') : [],
    waiting: listed.filter((j) => j.availability.state !== 'available'),
  }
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

/* ---------- what version one does not have (round-3 FeaturesLater) ---------- */

export type LaterPart = Readonly<{ name: string; what: string; tag: AvailabilityTag; reason: string }>

/**
 * The FeaturesLater board's parts, as one tagged list: none of them is working UI. Not served
 * by the platform (the payload has no Feature Lab entries yet), so the tags are the design's
 * (r3 `features_later.py`, after N-decisions §6), with the board's counts left out: they are
 * design data, not served. "Two sets side by side" is drawn "Not yet" here: nothing in version
 * one runs it for any plan.
 */
export const LATER_PARTS: readonly LaterPart[] = [
  { name: 'Map', what: 'Features grouped by how alike they are', tag: 'Not yet', reason: 'Built in research, not in the Lab yet.' },
  { name: 'Builder', what: 'Keeps one strong feature per look-alike group', tag: 'Not yet', reason: 'Built in research, not in the Lab yet.' },
  { name: 'Signal and decay', what: 'Link to target, over time', tag: 'Not yet', reason: 'The signal test is built and turned off.' },
  { name: 'Your own sets', what: 'New set, save, share', tag: 'Not yet', reason: 'Runs take whole families for now.' },
  { name: 'Two sets side by side', what: 'Results of both in one view', tag: 'Not yet', reason: 'Not in version one.' },
  { name: 'Look-alike gates', what: 'The cut and how a group blends', tag: 'Needs a decision', reason: 'Waits on a founder decision.' },
  { name: 'Regime judging', what: 'When a feature works', tag: 'Needs a decision', reason: 'Waits on a founder decision.' },
  { name: 'Dossier sections', what: 'Hit vs miss, regimes, crises, pairs', tag: 'Needs a decision', reason: 'Waits on a founder decision.' },
  { name: 'Who sees a set', what: 'Only me, the team, a link', tag: 'Needs a decision', reason: 'Waits on a founder decision.' },
  { name: 'Fundamentals', what: 'Ratios known on each filing date', tag: 'Needs data', reason: 'Not dated in the research data yet.' },
  { name: 'Events', what: 'Results, filings, dividends', tag: 'Needs data', reason: 'Not dated in the research data yet.' },
  { name: 'Our ratings', what: 'Long term scores by date', tag: 'Needs data', reason: 'Not dated in the research data yet.' },
]
