/*
 * The research dataset a new run would use, with the day its prices end (finance-backend #207,
 * REQ-043, `platform_datasets.dataset_facts`). Served in two places with one shape:
 * `resolved.dataset` on a universe resolution (`universes.ts`) and the top-level `dataset` of
 * the capabilities (`capabilities.ts`). Read optionally in both: absent, null or unreadable is
 * null, and the page keeps what it drew before; it never fails the read. The capabilities add
 * why a dataset is null (`readDatasetStamp`).
 */

export type ResolvedDataset = Readonly<{
  sha256: string
  /** The last day of prices a new run would use; null only with `unavailable.cutoff`. */
  cutoff: string | null
  unavailable: Readonly<Record<string, string>>
}>

type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0

const DAY = /^\d{4}-\d{2}-\d{2}$/
/** The day exists in the calendar (`2026-13-45` matches the pattern and does not). */
const realDay = (value: string): boolean => {
  const at = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value
}
/** A calendar day, null, or undefined when unreadable. */
export const dayOrNull = (value: unknown): string | null | undefined => (value === null ? null : typeof value === 'string' && DAY.test(value) && realDay(value) ? value : undefined)

/** `unavailable`: the backend serves `{}` when nothing is missing; null reads the same. Undefined: unreadable. */
export function reasons(value: unknown): Readonly<Record<string, string>> | undefined {
  if (value === null || value === undefined) return {}
  if (!isRecord(value) || !Object.values(value).every(isText)) return undefined
  return value as Record<string, string>
}

/** The dataset object, or null when absent or unreadable; a null cutoff stands only with its reason. */
export function readResolvedDataset(value: unknown): ResolvedDataset | null {
  if (!isRecord(value) || !isText(value.sha256)) return null
  const cutoff = dayOrNull(value.cutoff)
  const unavailable = reasons(value.unavailable)
  if (cutoff === undefined || unavailable === undefined) return null
  if (cutoff === null && !unavailable.cutoff) return null
  return { sha256: value.sha256, cutoff, unavailable }
}

/**
 * The capabilities' dataset for the "Prices to" stamp: `served`; `missing`, served as null with
 * its reason (top-level `unavailable.dataset`: `dataset_not_published`, `dataset_unreadable`),
 * or present but unreadable (no reason: "Not known"); `not-served` only when neither key is sent
 * (an older platform), which stays Being built.
 */
export type DatasetStamp = Readonly<{ state: 'served'; dataset: ResolvedDataset } | { state: 'missing'; reason: string | null } | { state: 'not-served' }>

/** What a page draws when the platform has no capabilities route: the stamp keeps its place as Being built. */
export const NOT_SERVED_DATASET: DatasetStamp = { state: 'not-served' }
/** What a page draws when the capabilities read failed: the date exists and did not load. */
export const NOT_LOADED_DATASET: DatasetStamp = { state: 'missing', reason: 'capabilities_unread' }

/** The stamp of a capabilities read: the served dataset, Being built without the route, "Not loaded" on any other failure. */
export function stampOfRead(read: Readonly<{ ok: true; data: Readonly<{ dataset: DatasetStamp }> } | { ok: false; error: Readonly<{ code: string }> }>): DatasetStamp {
  if ('data' in read) return read.data.dataset
  return read.error.code === 'not-found' ? NOT_SERVED_DATASET : NOT_LOADED_DATASET
}

export function readDatasetStamp(dataset: unknown, unavailable: unknown): DatasetStamp {
  const why = isRecord(unavailable) && isText(unavailable.dataset) ? unavailable.dataset : null
  if (dataset === undefined && why === null) return { state: 'not-served' }
  const read = readResolvedDataset(dataset)
  return read ? { state: 'served', dataset: read } : { state: 'missing', reason: why }
}

/**
 * The composer's "Prices to" stamp (ENG-827): on every step the capabilities' dataset; once the
 * stocks resolve, the resolution's own dataset takes its place. The step on screen never changes it.
 */
export function composerStamp(resolved: ResolvedDataset | null, capabilities: DatasetStamp): DatasetStamp {
  return resolved ? { state: 'served', dataset: resolved } : capabilities
}
