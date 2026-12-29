import { availability, type Availability } from './availability'
import { parseSearchCapability, type SearchCapability } from './search'
import { ModelLabError, type Draft, type ParamValue, type Plan, type Rigor } from './contract'
import { RIGORS } from './check-policy'
import { isHyperBlock, type HyperBlock } from './settings'
import { readJob, type Job } from './jobs'
import { UNIVERSE_KINDS, type UniverseKind } from './read-models'
import { readDatasetStamp, type DatasetStamp } from './dataset'

/*
 * The Model Lab capabilities payload, version 1 (finance-backend
 * `GET /v1/model-lab/capabilities`, `docs/model-lab-capabilities.md`): the jobs, universe
 * kinds, composer steps with every setting and option, feature families, result blocks and
 * limits, each with its availability. The frontoffice draws lists, ranges, defaults and tags
 * from it instead of writing them in its own code.
 *
 * Read raw, never through `camelizeKeys`: `applies_when` and `when` are keyed by setting ids
 * (`variants_above`), and option ids and defaults go back into a draft as they came. The
 * output is rebuilt key by key in camelCase.
 *
 * Same rule as the results parser (README rule 3): strict on the values it reads, new fields
 * ignored, a broken shape is `upstream`. Version 1 only grows by new entries, so an entry
 * this site cannot use degrades instead of failing the page:
 * - an availability `state` it does not know reads as `not_yet` (Not yet, not selectable), the
 *   most conservative tag: `availability()` itself does not show an unknown word, and an entry
 *   the platform lists must not vanish nor become selectable;
 * - a `retired` entry is left out (decision 9: not shown);
 * - a universe kind outside `UNIVERSE_KINDS` is left out: this site has no words for it and
 *   cannot resolve it;
 * - a setting of an unknown `kind` is kept as `other` and is not selectable;
 * - a constraint with an unknown `effect`, and a result block's unknown `surface`, are dropped
 *   (the quote's preflight stays the authority on a draft) or read as not served.
 */

export const CAPABILITIES_SCHEMA = 'vesconte.model-lab.capabilities'
export const CAPABILITIES_VERSION = 1

export const CAPABILITY_STATES = ['available', 'not_yet', 'needs_data', 'needs_decision', 'locked_plan'] as const
export type CapabilityState = (typeof CAPABILITY_STATES)[number]

/** The reason shown with a state word this site does not know yet. */
export const UNKNOWN_STATE_REASON = 'Not available here yet.'
/** The reason shown with a setting whose kind this site cannot draw. */
export const UNKNOWN_KIND_REASON = 'This setting cannot be shown here yet.'

export type CapabilityAvailability = Readonly<{
  state: CapabilityState
  /** Null exactly when available; every other state carries one line (a tag never appears alone). */
  reason: string | null
  /** The word the platform sent, kept when it was not one of `CAPABILITY_STATES`. */
  served: string
}>

export type Scalar = string | number | boolean
/** Alternatives (any one is enough); each maps a setting id, as served, to the values that meet it. */
export type Conditions = readonly Readonly<Record<string, readonly Scalar[]>>[]

export const BENCHMARK_ROLES = ['defines_target', 'judges', 'none'] as const
export type BenchmarkRole = (typeof BENCHMARK_ROLES)[number]
/** The reason code this site gives a benchmark role word it does not know (read as missing). */
export const UNKNOWN_ROLE = 'unknown_role'

/**
 * What a job is judged on, how many answers its model picks between and what the benchmark does
 * in it (REQ-044, finance-backend #277). Each value is null when the job has none, with its reason
 * code in `unavailable` (`job_not_built`, `no_model_trained`, `measure_not_named`).
 */
export type JobFacts = Readonly<{
  measure: Readonly<{ id: string; name: string }> | null
  classes: number | null
  benchmarkRole: BenchmarkRole | null
  /** Field (`measure`, `classes`, `benchmark_role`) -> reason code, for each null value. */
  unavailable: Readonly<Record<string, string>>
}>

export type CapabilityJob = Readonly<{
  id: Job
  name: string
  question: string
  taskType: string | null
  availability: CapabilityAvailability
  derivedFrom: Readonly<{ field: string; value: string }> | null
  /** Result block ids, in report order. */
  resultBlocks: readonly string[]
  /** Null from a backend that does not serve them yet (before #277): the board keeps Being built. */
  facts: JobFacts | null
  /** Only in the rich layout example: not a capability. */
  example: boolean
}>

export type CapabilityUniverse = Readonly<{
  kind: UniverseKind
  availability: CapabilityAvailability
  /** The named limit of a rule universe ("Today's members only"); null for a chosen list. */
  limit: Readonly<{ id: string; text: string }> | null
  maxAssets: number
  membership: 'chosen' | 'current'
  draftUniverse: string
}>

/** `symbol`: one ticker (finance-backend `benchmark_symbol`, ENG-831), picked with the stock search (ENG-833). `search`: "Search settings for me" (ENG-828), drawn by the model settings (ENG-836). */
export const SETTING_KINDS = ['number', 'choice', 'list', 'flags', 'boolean', 'reference', 'universe', 'settings_catalogue', 'symbol', 'search'] as const
export type SettingKind = (typeof SETTING_KINDS)[number]

/** A model's flexibility on the served ordinal scale (finance-backend ENG-892): 1 stiff up to `max`. */
export type ModelFlexibility = Readonly<{ level: number; max: number }>

/**
 * A served option. The three model facts (finance-backend ENG-892, `model` options only) are absent
 * from an older payload (undefined: the card keeps Being built), and null with `factsReason` when the
 * backend does not describe the model.
 */
export type CapabilityOption = Readonly<{
  id: string | number
  label: string | null
  availability: CapabilityAvailability
  note: string | null
  whatItDoes?: string | null
  flexibility?: ModelFlexibility | null
  factsReason?: string | null
}>

export type CapabilitySetting = Readonly<{
  id: string
  draft: string | null
  mirrors: string | null
  label: string | null
  unit: string | null
  /** `other`: a kind this site cannot draw yet; it is shown as not selectable. */
  kind: SettingKind | 'other'
  servedKind: string
  min: number | null
  max: number | null
  /** The served step of a number (finance-backend `NumParam.step`); null when none is served. */
  step?: number | null
  options: readonly CapabilityOption[] | null
  default: Scalar | readonly Scalar[] | null
  sweep: boolean
  maxValues: number
  appliesWhen: Conditions | null
  ref: string | null
  availability: CapabilityAvailability
  note: string | null
  example: boolean
}>

export type CapabilitySection = Readonly<{ id: string; label: string; availability: CapabilityAvailability; settings: readonly CapabilitySetting[] }>

export type CapabilityConstraint = Readonly<{
  setting: string
  /** Null: the setting itself. */
  values: readonly Scalar[] | null
  when: Conditions
  effect: 'block' | 'adjust'
  reasonCode: string
  /** Null for `invalid` and `adjusted` lines, which are not availability. */
  availability: CapabilityAvailability | null
  message: string
}>

export type FeatureFamily = Readonly<{ id: string; table: string | null; columns: readonly string[]; availability: CapabilityAvailability }>
export type FeatureEntry = Readonly<{
  id: string
  group: string
  table: string | null
  asofTiming: string | null
  minimumLagDays: number | null
  lookbackDays: number | null
  description: string | null
  availability: CapabilityAvailability
  /**
   * BE-40: the feature store's own family for the definition (`technical`, `macro`,
   * `cross_sectional`…), null for a column without an active definition, and null when an
   * older payload does not send the field.
   */
  source: string | null
  /** BE-40: whether a run can use it today (in `runnable_columns`); null when not sent. */
  inRuns: boolean | null
}>
/** BE-40 `features.catalogue_sources`: one row per store family, largest first. */
export type CatalogueSource = Readonly<{ id: string; definitions: number; inRuns: number }>
export type CapabilityFeatures = Readonly<{
  baseColumns: readonly string[]
  families: readonly FeatureFamily[]
  runnableColumns: readonly string[]
  chooseColumns: CapabilityAvailability
  /** The feature-store catalogue, one entry per feature (decision 6); null from an older backend. */
  catalogue: readonly FeatureEntry[] | null
  /** BE-40: per-source counts; null when not sent (an older backend). */
  catalogueSources: readonly CatalogueSource[] | null
}>

export type CapabilityBlock = Readonly<{
  id: string
  /** Where the block's fields are served; null when not served yet. */
  /** Which read serves it: the results, the variant detail, or the view of a finished run (`run-view.ts`). */
  surface: 'results' | 'variant' | 'view' | null
  fields: readonly string[]
  plan: string | null
  availability: CapabilityAvailability
  example: boolean
}>

export type CapabilityLimits = Readonly<{
  maxAssets: number
  minAssets: number
  maxVariants: number
  maxValues: number
  maxModelSettingValues: number
  historyYears: Readonly<{ min: number; max: number }>
  minPriceRows: number
  run: Readonly<{ shards: number; rows: number; compressedBytes: number }>
  /** The run-size meter's ceiling before a quote, in stock-years; an estimate (the quote is exact). */
  symbolYears: Readonly<{ limit: number; estimate: boolean; exact: string | null }>
}>

export type Capabilities = Readonly<{
  version: 1
  /** The rich layout example: never served, never a capability. */
  example: boolean
  exampleNote: string | null
  viewer: Readonly<{ plan: string | null }>
  jobs: readonly CapabilityJob[]
  universes: readonly CapabilityUniverse[]
  sections: readonly CapabilitySection[]
  constraints: readonly CapabilityConstraint[]
  features: CapabilityFeatures
  resultBlocks: readonly CapabilityBlock[]
  limits: CapabilityLimits
  settingsCatalogue: Readonly<{ version: number; sha256: string; route: string }>
  /**
   * The research dataset a new run would use, with the day its prices end: the same shape as a
   * resolution's `resolved.dataset` (`dataset.ts`), or why it is null (top-level
   * `unavailable.dataset`). Additive and optional: neither key sent is `not-served` (an older
   * platform), never a failed read.
   */
  dataset: DatasetStamp
  /**
   * "Search settings for me" (ENG-828, ENG-875): budgets, searchable settings, default ranges and the
   * conflict reason. Null when not served (an older platform) or unreadable: the switch keeps its tag.
   */
  search?: SearchCapability | null
  /**
   * What a new test starts from. Null when not served (an older platform) or unreadable: the
   * composer then starts from the served defaults of each setting (`composer-steps.ts` `startOf`).
   */
  start?: CapabilityStart | null
}>

/** A new test's level, values, families, model settings and extra checks, before any choice. */
export type CapabilityStart = Readonly<{
  rigor: Rigor
  values: Readonly<Record<string, readonly ParamValue[]>>
  families: readonly string[]
  hyper: HyperBlock | null
  diagnostics: Draft['diagnostics']
}>

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 0
const isScalar = (value: unknown): value is Scalar => isText(value) || isNumber(value) || typeof value === 'boolean'
const text = (value: unknown): string => (isText(value) ? value : fail())
const textOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : text(value))
const numOrNull = (value: unknown): number | null => (value === null || value === undefined ? null : isNumber(value) ? value : fail())
const countOrNull = (value: unknown): number | null => (value === null || value === undefined ? null : isCount(value) ? value : fail())
const count = (value: unknown): number => (isCount(value) ? value : fail())
const bool = (value: unknown): boolean => (typeof value === 'boolean' ? value : fail())
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.map(text) : fail())
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : fail())
const example = (raw: Json): boolean => raw.example === true

const RETIRED = 'retired'
const KNOWN_STATES = new Set<string>(CAPABILITY_STATES)

/** An availability as served; `retired` when the entry is not shown. */
function readAvailability(value: unknown): CapabilityAvailability | typeof RETIRED {
  if (!isRecord(value) || !isText(value.state)) fail()
  const reason = textOrNull(value.reason)
  const served = value.state
  if (served === RETIRED) return RETIRED
  if (!KNOWN_STATES.has(served)) return { state: 'not_yet', reason: reason ?? UNKNOWN_STATE_REASON, served }
  // A tag never appears alone: every state but `available` carries its line.
  if (served !== 'available' && reason === null) fail()
  return { state: served as CapabilityState, reason: served === 'available' ? null : reason, served }
}

/** For a part that is always listed (a step, a payload part): retired is not an answer there. */
function requiredAvailability(value: unknown): CapabilityAvailability {
  const read = readAvailability(value)
  return read === RETIRED ? fail() : read
}

/** Entries of a list, without the retired ones and those `read` leaves out (null). */
function entries<T>(value: unknown, read: (raw: Json) => T | null | typeof RETIRED): T[] {
  const out: T[] = []
  for (const raw of list(value)) {
    if (!isRecord(raw)) fail()
    const item = read(raw)
    if (item !== null && item !== RETIRED) out.push(item)
  }
  return out
}

function unique<T>(items: readonly T[], key: (item: T) => string): void {
  if (new Set(items.map(key)).size !== items.length) fail()
}

function conditions(value: unknown): Conditions {
  return list(value).map((alt) => {
    if (!isRecord(alt) || Object.keys(alt).length === 0) fail()
    return Object.fromEntries(Object.entries(alt).map(([setting, values]) => {
      if (!Array.isArray(values) || values.length === 0 || !values.every(isScalar)) fail()
      return [setting, values as Scalar[]]
    }))
  })
}

function readDefault(value: unknown): Scalar | readonly Scalar[] | null {
  if (value === null || value === undefined) return null
  if (isScalar(value)) return value
  if (Array.isArray(value) && value.every(isScalar)) return value as Scalar[]
  return fail()
}

const FACT_KEYS = ['measure', 'classes', 'benchmark_role'] as const

function readJobFacts(raw: Json): JobFacts | null {
  if (FACT_KEYS.every((key) => !(key in raw))) return null
  const measure = raw.measure === null || raw.measure === undefined ? null
    : isRecord(raw.measure) ? { id: text(raw.measure.id), name: text(raw.measure.name) } : fail()
  const classes = countOrNull(raw.classes)
  if (classes !== null && classes < 2) fail()
  const unavailable: Record<string, string> = {}
  if (raw.unavailable !== null && raw.unavailable !== undefined) {
    if (!isRecord(raw.unavailable)) fail()
    for (const [field, reason] of Object.entries(raw.unavailable)) unavailable[field] = text(reason)
  }
  const role = textOrNull(raw.benchmark_role)
  // A role word this site does not know reads as missing, never as one it does know.
  const known = role !== null && (BENCHMARK_ROLES as readonly string[]).includes(role)
  if (role !== null && !known) unavailable.benchmark_role = UNKNOWN_ROLE
  return { measure, classes, benchmarkRole: known ? (role as BenchmarkRole) : null, unavailable }
}

function readJobEntry(raw: Json): CapabilityJob | typeof RETIRED {
  const id = readJob(raw.id) ?? fail()
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  const from = raw.derived_from
  if (from !== null && from !== undefined && !(isRecord(from) && isText(from.field) && isText(from.value))) fail()
  return {
    id,
    name: text(raw.name),
    question: text(raw.question),
    taskType: textOrNull(raw.task_type),
    availability: state,
    derivedFrom: isRecord(from) ? { field: from.field as string, value: from.value as string } : null,
    resultBlocks: texts(raw.result_blocks),
    facts: readJobFacts(raw),
    example: example(raw),
  }
}

function readUniverse(raw: Json): CapabilityUniverse | null | typeof RETIRED {
  if (!isText(raw.kind)) fail()
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  if (!(UNIVERSE_KINDS as readonly string[]).includes(raw.kind)) return null
  const limit = raw.limit === null || raw.limit === undefined ? null : isRecord(raw.limit) ? { id: text(raw.limit.id), text: text(raw.limit.text) } : fail()
  // A membership this site does not know reads as today's members: the limit stays named.
  const membership = raw.membership === 'chosen' ? 'chosen' : 'current'
  // Decision 2: a rule universe always names its limit.
  if (membership === 'current' && limit === null) fail()
  const maxAssets = count(raw.max_assets)
  if (maxAssets < 1) fail()
  return { kind: raw.kind as UniverseKind, availability: state, limit, maxAssets, membership, draftUniverse: text(raw.draft_universe) }
}

function readOption(raw: Json): CapabilityOption | typeof RETIRED {
  if (!isText(raw.id) && !isNumber(raw.id)) fail()
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  const option: CapabilityOption = { id: raw.id, label: textOrNull(raw.label), availability: state, note: textOrNull(raw.note) }
  return raw.what_it_does === undefined && raw.flexibility === undefined && raw.facts_reason === undefined ? option : { ...option, ...readModelFacts(raw) }
}

/**
 * ENG-892: what a model does and how far it bends. A fact that does not read is null, never a
 * failed catalogue: the card then shows the served reason, or "Not known" without one.
 */
function readModelFacts(raw: Json): Pick<CapabilityOption, 'whatItDoes' | 'flexibility' | 'factsReason'> {
  const whatItDoes = typeof raw.what_it_does === 'string' && raw.what_it_does.trim() ? raw.what_it_does : null
  const flex = raw.flexibility
  const flexibility = isRecord(flex) && Number.isInteger(flex.max) && Number.isInteger(flex.level) && (flex.max as number) >= 1 && (flex.level as number) >= 1 && (flex.level as number) <= (flex.max as number)
    ? { level: flex.level as number, max: flex.max as number }
    : null
  return { whatItDoes, flexibility, factsReason: typeof raw.facts_reason === 'string' ? raw.facts_reason : null }
}

/** A served step is a positive number; anything else reads as none. */
function readStep(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : null
}

function readSetting(raw: Json): CapabilitySetting | typeof RETIRED {
  const servedKind = text(raw.kind)
  let state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  const known = (SETTING_KINDS as readonly string[]).includes(servedKind)
  if (!known && state.state === 'available') state = { state: 'not_yet', reason: UNKNOWN_KIND_REASON, served: state.served }
  const options = raw.options === null || raw.options === undefined ? null : entries(raw.options, readOption)
  if (options) unique(options, (o) => `${typeof o.id}:${o.id}`)
  const min = numOrNull(raw.min)
  const max = numOrNull(raw.max)
  if (min !== null && max !== null && min > max) fail()
  const maxValues = raw.max_values === undefined ? 1 : count(raw.max_values)
  if (maxValues < 1) fail()
  return {
    id: text(raw.id),
    draft: textOrNull(raw.draft),
    mirrors: textOrNull(raw.mirrors),
    label: textOrNull(raw.label),
    // The backend serves an empty unit for a plain number: read as none.
    unit: raw.unit === '' ? null : textOrNull(raw.unit),
    kind: known ? (servedKind as SettingKind) : 'other',
    servedKind,
    min,
    max,
    step: readStep(raw.step),
    options,
    default: readDefault(raw.default),
    sweep: raw.sweep === undefined ? false : bool(raw.sweep),
    maxValues,
    appliesWhen: raw.applies_when === null || raw.applies_when === undefined ? null : conditions(raw.applies_when),
    ref: textOrNull(raw.ref),
    availability: state,
    note: textOrNull(raw.note),
    example: example(raw),
  }
}

function readSection(raw: Json): CapabilitySection | typeof RETIRED {
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  const settings = entries(raw.settings, readSetting)
  unique(settings, (s) => s.id)
  return { id: text(raw.id), label: text(raw.label), availability: state, settings }
}

function readConstraint(raw: Json): CapabilityConstraint | null {
  if (raw.effect !== 'block' && raw.effect !== 'adjust') {
    if (!isText(raw.effect)) fail()
    return null
  }
  const state = raw.availability === null || raw.availability === undefined ? null : readAvailability(raw.availability)
  if (state === RETIRED) return null
  const values = raw.values === null || raw.values === undefined ? null : Array.isArray(raw.values) && raw.values.every(isScalar) ? (raw.values as Scalar[]) : fail()
  return { setting: text(raw.setting), values, when: conditions(raw.when), effect: raw.effect, reasonCode: text(raw.reason_code), availability: state, message: text(raw.message) }
}

function readFamily(raw: Json): FeatureFamily | typeof RETIRED {
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  return { id: text(raw.id), table: textOrNull(raw.table), columns: texts(raw.columns), availability: state }
}

function readFeatureEntry(raw: Json): FeatureEntry | typeof RETIRED {
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  return {
    id: text(raw.id),
    group: text(raw.group),
    table: textOrNull(raw.table),
    asofTiming: textOrNull(raw.asof_timing),
    minimumLagDays: countOrNull(raw.minimum_lag_days),
    lookbackDays: countOrNull(raw.lookback_days),
    description: textOrNull(raw.description),
    availability: state,
    source: textOrNull(raw.source),
    inRuns: raw.in_runs === null || raw.in_runs === undefined ? null : bool(raw.in_runs),
  }
}

function readCatalogueSource(raw: Json): CatalogueSource {
  const definitions = count(raw.definitions)
  const inRuns = count(raw.in_runs)
  if (inRuns > definitions) fail()
  return { id: text(raw.id), definitions, inRuns }
}

function readFeatures(raw: unknown): CapabilityFeatures {
  if (!isRecord(raw)) fail()
  const families = entries(raw.families, readFamily)
  unique(families, (f) => f.id)
  const catalogue = raw.catalogue === null || raw.catalogue === undefined ? null : entries(raw.catalogue, readFeatureEntry)
  if (catalogue) unique(catalogue, (f) => f.id)
  const catalogueSources = raw.catalogue_sources === null || raw.catalogue_sources === undefined ? null : entries(raw.catalogue_sources, readCatalogueSource)
  if (catalogueSources) unique(catalogueSources, (s) => s.id)
  return { baseColumns: texts(raw.base_columns), families, runnableColumns: texts(raw.runnable_columns), chooseColumns: requiredAvailability(raw.choose_columns), catalogue, catalogueSources }
}

function readBlock(raw: Json): CapabilityBlock | typeof RETIRED {
  const state = readAvailability(raw.availability)
  if (state === RETIRED) return RETIRED
  if (raw.surface !== null && raw.surface !== undefined && !isText(raw.surface)) fail()
  const surface = raw.surface === 'results' || raw.surface === 'variant' || raw.surface === 'view' ? raw.surface : null
  return { id: text(raw.id), surface, fields: texts(raw.fields), plan: textOrNull(raw.plan), availability: state, example: example(raw) }
}

function readLimits(raw: unknown): CapabilityLimits {
  if (!isRecord(raw) || !isRecord(raw.history_years) || !isRecord(raw.run) || !isRecord(raw.symbol_years)) fail()
  const history = { min: count(raw.history_years.min), max: count(raw.history_years.max) }
  if (history.min > history.max) fail()
  const minAssets = count(raw.min_assets)
  const maxAssets = count(raw.max_assets)
  if (minAssets < 1 || minAssets > maxAssets) fail()
  return {
    maxAssets,
    minAssets,
    maxVariants: count(raw.max_variants),
    maxValues: count(raw.max_values),
    maxModelSettingValues: count(raw.max_model_setting_values),
    historyYears: history,
    minPriceRows: count(raw.min_price_rows),
    run: { shards: count(raw.run.shards), rows: count(raw.run.rows), compressedBytes: count(raw.run.compressed_bytes) },
    symbolYears: { limit: count(raw.symbol_years.limit), estimate: bool(raw.symbol_years.estimate), exact: textOrNull(raw.symbol_years.exact) },
  }
}

const DIAGNOSTIC_KEYS = ['scout', 'decay', 'robust', 'lookahead'] as const
const SETTING_ID = /^[a-z][a-z0-9_]{0,31}$/

/** `start`, or null when it is absent or does not fit the contract: the rest of the payload stays readable. */
function readStart(raw: unknown): CapabilityStart | null {
  if (!isRecord(raw) || !RIGORS.includes(raw.rigor as Rigor)) return null
  if (!isRecord(raw.values) || !Array.isArray(raw.families) || !raw.families.every(isText) || !isRecord(raw.diagnostics)) return null
  const values = Object.entries(raw.values)
  if (!values.every(([id, list]) => SETTING_ID.test(id) && Array.isArray(list) && list.length > 0 && list.every((v) => isText(v) || isNumber(v)))) return null
  const diagnostics = raw.diagnostics
  if (!DIAGNOSTIC_KEYS.every((key) => typeof diagnostics[key] === 'boolean')) return null
  let hyper: CapabilityStart['hyper'] = null
  if (raw.hyper !== undefined && raw.hyper !== null) {
    const block: unknown = raw.hyper
    if (!isHyperBlock(block)) return null
    hyper = block
  }
  return {
    rigor: raw.rigor as Rigor,
    values: Object.fromEntries(values) as CapabilityStart['values'],
    families: raw.families,
    hyper,
    diagnostics: Object.fromEntries(DIAGNOSTIC_KEYS.map((key) => [key, diagnostics[key]])) as CapabilityStart['diagnostics'],
  }
}

/** The route's body, raw (snake_case) as the platform sends it. A shape that does not fit is `upstream`. */
export function parseCapabilities(body: unknown): Capabilities {
  if (!isRecord(body) || body.schema !== CAPABILITIES_SCHEMA || body.version !== CAPABILITIES_VERSION) fail()
  if (!isRecord(body.viewer) || !isRecord(body.settings_catalogue)) fail()
  const jobs = entries(body.jobs, readJobEntry)
  unique(jobs, (j) => j.id)
  const universes = entries(body.universes, readUniverse)
  unique(universes, (u) => u.kind)
  const sections = entries(body.sections, readSection)
  unique(sections, (s) => s.id)
  const resultBlocks = entries(body.result_blocks, readBlock)
  unique(resultBlocks, (b) => b.id)
  const catalogue = body.settings_catalogue
  return {
    version: CAPABILITIES_VERSION,
    example: body.example === true,
    exampleNote: body.example === true ? textOrNull(body.example_note) : null,
    viewer: { plan: textOrNull(body.viewer.plan) },
    jobs,
    universes,
    sections,
    constraints: entries(body.constraints, readConstraint),
    features: readFeatures(body.features),
    resultBlocks,
    limits: readLimits(body.limits),
    settingsCatalogue: { version: count(catalogue.version), sha256: text(catalogue.sha256), route: text(catalogue.route) },
    dataset: readDatasetStamp(body.dataset, body.unavailable),
    search: parseSearchCapability(body.search),
    start: readStart(body.start),
  }
}

/**
 * The tag for one served availability, through the one tag function (`availability.ts`). The
 * platform has already applied the viewer's plan (`locked_plan`), so no plan list is passed.
 * Never null here: the reader only keeps state words the tag function knows.
 */
export function capabilityTag(entry: CapabilityAvailability, viewer: Readonly<{ plan: Plan }>): Availability {
  return availability({ state: entry.state, reason: entry.reason }, viewer) ?? { tag: 'Not yet', reason: entry.reason, selectable: false, upgrade: false }
}

/* ---------- constraints: when a served `when` holds for the composer's choices ---------- */

/** The composer's choices: each setting's chosen values (setting ids as served), and the draft's variant count. */
export type ConstraintChoices = Readonly<{ values: Readonly<Record<string, readonly Scalar[]>>; variants?: number }>

/**
 * `exitgap_below_conf: [true]`: some chosen `exitgap` value is below some chosen `conf` value,
 * the test the quote makes (finance-backend 483d953). Non-numbers are ignored.
 */
export function exitgapBelowConf(exitgap: readonly Scalar[], conf: readonly Scalar[]): boolean {
  const gaps = exitgap.filter((v): v is number => typeof v === 'number')
  const confs = conf.filter((v): v is number => typeof v === 'number')
  return gaps.length > 0 && confs.length > 0 && Math.min(...gaps) < Math.max(...confs)
}

/** One key of one alternative: a pseudo-setting, or a setting with a chosen value among `allowed`. */
function keyHolds(key: string, allowed: readonly Scalar[], choices: ConstraintChoices): boolean {
  if (key === 'variants_above') {
    const n = allowed.find((v): v is number => typeof v === 'number')
    return n !== undefined && choices.variants !== undefined && choices.variants > n
  }
  if (key === 'exitgap_below_conf') {
    const holds = exitgapBelowConf(choices.values.exitgap ?? [], choices.values.conf ?? [])
    return allowed.includes(holds)
  }
  // A setting not chosen (or a pseudo-setting this site does not know) does not hold.
  return (choices.values[key] ?? []).some((v) => allowed.includes(v))
}

/** A `when` list holds when any alternative holds, and an alternative holds when every key of it does. */
export function whenHolds(when: Conditions, choices: ConstraintChoices): boolean {
  return when.some((alt) => Object.entries(alt).every(([key, allowed]) => keyHolds(key, allowed, choices)))
}
