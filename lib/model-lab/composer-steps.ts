import {
  UNKNOWN_KIND_REASON,
  whenHolds,
  type Capabilities,
  type CapabilityAvailability,
  type CapabilityConstraint,
  type CapabilityJob,
  type CapabilitySection,
  type CapabilitySetting,
  type CapabilityStart,
  type CapabilityUniverse,
  type ConstraintChoices,
  type Scalar,
} from './capabilities'
import type { Draft, ParamValue } from './contract'
import type { Job } from './jobs'
import { FAMILIES, PARAMS, countCombinations, defaultValues, type ChoiceParam, type NumParam, type ParamDef, type ParamValues } from './params'
import type { UniverseKind } from './read-models'
import { SERVED_OPTION, VALUES_KEY } from './validate'
import {
  BENCHMARK_OPTIONS,
  CONDITION_OPTIONS,
  DOES_OPTIONS,
  WHO_FAMILY,
  WHO_OPTIONS,
  type DoesKey,
  type Option,
  type ThesisSentence,
  type WhoKey,
} from './thesis-sentence'

/*
 * The composer as a stepper (N-decisions §10.3 FO-3; round-3 boards Composer0..7): seven
 * steps, each drawn from the capabilities payload (`capabilities.ts`). This module is the
 * pure part: which step a URL names, which served setting goes where in today's draft, the
 * tags of options, the served constraints that hold for the current choices, and the run
 * size in stock-years. The draft itself keeps today's shape (`contract.ts` `Draft`,
 * `validate.ts` `parseDraft`): nothing here adds a key to it.
 *
 * Every served `number` or `choice` setting with a `values.<id>` draft is sendable, whether or not
 * `params.ts` lists it: a new backend setting works with no change here. Where the payload does not
 * carry something yet, the composer's own catalogue fills the gap, and only that gap (each case is
 * named where it is used):
 * - number tracks: `params.ts` gives the scale, presets and hint of the settings it lists, and its
 *   bounds clamp the served ones, since `parseDraft` checks against them; a setting it does not list
 *   takes its bounds, step and unit from the payload alone;
 * - option words for the sentence (`thesis-sentence.ts`): the payload's option labels are
 *   setting labels ("Beats the benchmark"), not sentence phrases, and `who` has none;
 * - which settings open under "Every setting": `params.ts` `depth` ('lab' = every setting),
 *   since the payload has no level yet;
 * - universe kind words ("My list"): the payload has kinds, not labels.
 */

/* ---------- steps ---------- */

export const COMPOSER_STEPS = ['job', 'stocks', 'target', 'features', 'model', 'rules', 'review'] as const
export type ComposerStep = (typeof COMPOSER_STEPS)[number]

/** Rail names, used when the payload has no section for a step. */
export const STEP_LABEL: Readonly<Record<ComposerStep, string>> = {
  job: 'Job',
  stocks: 'Stocks',
  target: 'Target',
  features: 'Features',
  model: 'Model',
  rules: 'Rules',
  review: 'Review',
}

/** The step body's heading (four words at most). */
export const STEP_TITLE: Readonly<Record<ComposerStep, string>> = {
  job: 'The job',
  stocks: 'Which stocks',
  target: 'What is a hit',
  features: 'Features',
  model: 'Model and testing',
  rules: 'Trading rules',
  review: 'Review and run',
}

/** The step a URL names (`?step=stocks`); anything else opens `first`: Job, or Review for a prepared test. */
export function parseStep(value: string | null | undefined, first: ComposerStep = 'job'): ComposerStep {
  return (COMPOSER_STEPS as readonly string[]).includes(value ?? '') ? (value as ComposerStep) : first
}

/** The same address with another step, keeping every other parameter (`idea`, `thesis`, `reuse`, `edit`). */
export function stepSearch(current: string, step: ComposerStep): string {
  const params = new URLSearchParams(current)
  params.set('step', step)
  return `?${params.toString()}`
}

export function stepIndex(step: ComposerStep): number {
  return COMPOSER_STEPS.indexOf(step)
}

/** The served section of a step; null when the payload does not list it. */
export function sectionOf(capabilities: Capabilities, step: ComposerStep): CapabilitySection | null {
  return capabilities.sections.find((s) => s.id === step) ?? null
}

/* ---------- where a served setting goes in today's draft ---------- */

/** The sentence fields a served setting can mirror or be (`sentence.*`). */
export type SentenceField = 'does' | 'who' | 'benchmark' | 'condition' | 'horizons' | 'gains' | 'losses'
const SENTENCE_FIELDS: readonly SentenceField[] = ['does', 'who', 'benchmark', 'condition', 'horizons', 'gains', 'losses']

export type Binding =
  /** Set on the sentence; the draft's mirrored `values` entry is derived from it, as today. */
  | Readonly<{ kind: 'sentence'; field: SentenceField; param: string | null }>
  /** A served `values.<id>` entry; `parseDraft` checks it against `params.ts` when listed there, else by shape. */
  | Readonly<{ kind: 'values'; param: string }>
  /** Drawn by its own control (universe, families, rigor, hold-out, the settings catalogue), or not sendable. */
  | Readonly<{ kind: 'other' }>

export function bindingOf(setting: CapabilitySetting): Binding {
  const valuesId = setting.draft?.startsWith('values.') ? setting.draft.slice('values.'.length) : null
  const param = valuesId !== null && VALUES_KEY.test(valuesId) ? valuesId : null
  const mirror = setting.mirrors?.startsWith('sentence.') ? setting.mirrors.slice('sentence.'.length) : setting.draft?.startsWith('sentence.') ? setting.draft.slice('sentence.'.length) : null
  if (mirror !== null && (SENTENCE_FIELDS as readonly string[]).includes(mirror)) return { kind: 'sentence', field: mirror as SentenceField, param }
  if (param !== null) return { kind: 'values', param }
  return { kind: 'other' }
}

/**
 * Settings each step draws with its own control rather than the generic editor (`search`: the model
 * settings' switch, ENG-836). `who` (the
 * sentence's stock style) is served without labels and drawn on no board: it follows the
 * chosen families (`whoOfFamilies`) and is never shown as a raw id.
 */
const OWN_CONTROL = new Set(['label', 'universe', 'families', 'hyper', 'search', 'rigor', 'holdout', 'diagnostics', 'reuse_test_id', 'register_candidate', 'who'])

/** The settings a step draws with the generic editor, in served order. */
export function editorSettings(section: CapabilitySection | null): readonly CapabilitySetting[] {
  return (section?.settings ?? []).filter((s) => !OWN_CONTROL.has(s.id))
}

/** Whether the composer can send this setting: a kind it draws, served as available, and a place in today's draft. */
export function sendable(setting: CapabilitySetting): boolean {
  if (setting.example || setting.availability.state !== 'available') return false
  if (setting.kind !== 'number' && setting.kind !== 'choice') return false
  return bindingOf(setting).kind !== 'other'
}

/** A served setting that cannot be sent here: its own tag when it has one, else "Not yet" with one line. */
export function unsendableAvailability(setting: CapabilitySetting): CapabilityAvailability {
  if (setting.availability.state !== 'available') return setting.availability
  return { state: 'not_yet', reason: UNKNOWN_KIND_REASON, served: setting.availability.served }
}

/**
 * Behind "Every setting": what the composer's catalogue put at its deepest level (`params.ts` depth
 * 'lab'), and a served values setting it does not list, until a board gives it a place (ENG-890 U3).
 */
export function isExpert(setting: CapabilitySetting): boolean {
  const binding = bindingOf(setting)
  const id = binding.kind === 'values' ? binding.param : binding.kind === 'sentence' ? binding.param : null
  if (id === null) return false
  const base = PARAMS.find((p) => p.id === id)
  return base ? base.depth === 'lab' : binding.kind === 'values'
}

/** At most this many settings open in a step body; the rest go under "Every setting" (FV-35: one screen plus one fold). */
export const OPEN_SETTINGS_MAX = 6

/** A step's settings, split into those drawn open and those under "Every setting", each in served order. */
export function splitSettings<T extends CapabilitySetting>(settings: readonly T[]): Readonly<{ open: readonly T[]; more: readonly T[] }> {
  const common = settings.filter((s) => !isExpert(s))
  const open = common.slice(0, OPEN_SETTINGS_MAX)
  return { open, more: settings.filter((s) => !open.includes(s)) }
}

/**
 * Phone length (FV-35: one screen plus at most one fold). Below the md width a step body opens
 * only this many settings, and a tile grid this many tiles; the rest sit behind "Show N more".
 * Nothing is dropped: every item still renders, and md and up show them all.
 */
export const PHONE_OPEN_SETTINGS = 1
export const PHONE_OPEN_TILES = 3
/** The Stocks step also holds the stock search and its history setting, so fewer universe tiles open. */
export const PHONE_OPEN_UNIVERSES = 2

/** The indexes folded behind "Show N more" on a phone: past `cap`, except those in `keep` (the chosen one). */
export function phoneFolded(count: number, cap: number, keep: readonly number[] = []): ReadonlySet<number> {
  const folded = new Set<number>()
  for (let i = cap; i < count; i++) if (!keep.includes(i)) folded.add(i)
  return folded
}

const UNIT: Readonly<Record<string, NumParam['unit']>> = { '%': '%', days: 'days', years: 'years', bps: 'bps' }

const SENTENCE_OPTIONS: Readonly<Partial<Record<SentenceField, readonly Option<string>[]>>> = {
  does: DOES_OPTIONS,
  who: WHO_OPTIONS,
  benchmark: BENCHMARK_OPTIONS,
  condition: CONDITION_OPTIONS,
}

/**
 * Option ids the composer can put in a draft for this setting (`parseDraft` refuses others): the
 * sentence's words for a mirrored setting, `params.ts` options for a setting it lists, else every
 * served option id.
 */
export function knownOptionIds(setting: CapabilitySetting): ReadonlySet<string> {
  const binding = bindingOf(setting)
  if (binding.kind === 'sentence' && SENTENCE_OPTIONS[binding.field]) return new Set(SENTENCE_OPTIONS[binding.field]!.map((o) => o.key))
  if (binding.kind === 'other' || binding.param === null) return new Set()
  const param = PARAMS.find((p) => p.id === binding.param)
  if (param) return new Set(param.kind === 'choice' ? param.options.map((o) => o[0]) : [])
  return new Set(binding.kind === 'values' ? (setting.options ?? []).map((o) => String(o.id)).filter((id) => SERVED_OPTION.test(id)) : [])
}

/**
 * The editor's definition of a served setting: label, unit, bounds, options and "several"
 * from the payload; step, scale, presets and hint from the composer's catalogue (the payload
 * does not carry them). Bounds are the served ones clamped to what `parseDraft` accepts.
 * Null when the setting is not a number or a choice the composer can send.
 */
export function paramFromSetting(setting: CapabilitySetting): ParamDef | null {
  if (!sendable(setting)) return null
  const binding = bindingOf(setting)
  const base = binding.kind === 'other' || binding.param === null ? null : PARAMS.find((p) => p.id === binding.param) ?? null
  const label = setting.label ?? base?.label ?? setting.id
  const hint = setting.note ?? base?.hint ?? ''
  // A mirrored sentence choice is one value (`parseDraft`); a values entry sweeps only when both allow it.
  const sweep = setting.sweep && setting.maxValues > 1 && (binding.kind === 'values' ? (base ? base.sweep : true) : binding.kind === 'sentence' && (binding.field === 'horizons' || binding.field === 'gains' || binding.field === 'losses'))
  if (setting.kind === 'number' && !base && binding.kind === 'values') return servedNumber(setting, binding.param, label, hint, sweep)
  if (setting.kind === 'number') {
    if (!base || base.kind !== 'num') return null
    const min = Math.max(setting.min ?? base.min, base.min)
    const max = Math.min(setting.max ?? base.max, base.max)
    if (min > max) return null
    const presets = base.presets.filter((v) => v >= min && v <= max)
    const def = scalarList(setting.default).filter((v): v is number => typeof v === 'number')
    const num: NumParam = { ...base, id: base.id, label, hint, sweep, unit: setting.unit ? UNIT[setting.unit] ?? '' : base.unit, min, max, presets, def: def.length ? def : base.def }
    return num
  }
  const known = knownOptionIds(setting)
  const field = binding.kind === 'sentence' ? binding.field : null
  const words = field ? SENTENCE_OPTIONS[field] : undefined
  const options = (setting.options ?? []).map((o) => {
    const id = String(o.id)
    const sentenceWord = field ? words?.find((w) => w.key === id)?.text : undefined
    const baseWord = base?.kind === 'choice' ? base.options.find((b) => b[0] === id)?.[1] : undefined
    return [id, o.label ?? baseWord ?? sentenceWord ?? id] as const
  })
  if (options.length === 0 || !options.some(([id]) => known.has(id))) return null
  const def = scalarList(setting.default).map(String)
  const id = binding.kind === 'sentence' ? (binding.param ?? setting.id) : binding.kind === 'values' ? binding.param : setting.id
  const choice: ChoiceParam = {
    kind: 'choice',
    id,
    layer: base?.layer ?? 'model',
    label,
    hint,
    depth: base?.depth ?? (binding.kind === 'values' ? 'lab' : 'guided'),
    sweep,
    options,
    def: def.length ? def : base?.kind === 'choice' ? base.def : [options[0][0]],
  }
  return choice
}

/**
 * A number setting `params.ts` does not list, from the payload alone: served bounds, step, unit
 * and default. Null when the payload gives no bounds or a default outside them.
 */
function servedNumber(setting: CapabilitySetting, id: string, label: string, hint: string, sweep: boolean): NumParam | null {
  const { min, max } = setting
  if (min === null || max === null || !Number.isFinite(min) || !Number.isFinite(max) || min > max) return null
  const def = scalarList(setting.default).filter((v): v is number => typeof v === 'number' && v >= min && v <= max)
  if (def.length === 0) return null
  const step = setting.step ?? 1
  return {
    kind: 'num',
    id,
    layer: 'model',
    label,
    hint,
    depth: 'lab',
    sweep,
    unit: setting.unit ? UNIT[setting.unit] ?? '' : '',
    presets: [],
    min,
    max,
    step,
    scale: 'linear',
    typical: null,
    def,
  }
}

/** One option's availability: as served, and "Not yet" for an id the composer cannot send. */
export function optionAvailability(setting: CapabilitySetting, id: string): CapabilityAvailability {
  const served = setting.options?.find((o) => String(o.id) === id)
  if (!served) return { state: 'not_yet', reason: UNKNOWN_KIND_REASON, served: 'unknown' }
  if (served.availability.state === 'available' && !knownOptionIds(setting).has(id)) return { state: 'not_yet', reason: UNKNOWN_KIND_REASON, served: served.availability.served }
  return served.availability
}

function scalarList(value: Scalar | readonly Scalar[] | null): Scalar[] {
  if (value === null) return []
  return Array.isArray(value) ? [...value] : [value as Scalar]
}

/**
 * The draft's values as the platform takes them: a served setting `params.ts` does not list is left
 * out when its `applies_when` does not hold for the other choices (`topn` without `portfolio: top_n`,
 * `margin` without the `outperform` label). The platform then fills its default; a value it would
 * ignore is refused. Settings `params.ts` lists keep today's behaviour. The variant count in the
 * choices is the one before anything is left out.
 */
export function appliedValues(values: ParamValues, capabilities: Capabilities, rigor: string): Record<string, ParamValue[]> {
  const listed = new Set(PARAMS.map((p) => p.id))
  const choices = constraintChoices(values, rigor, countCombinations(values))
  const off = new Set<string>()
  for (const section of capabilities.sections) {
    for (const setting of section.settings) {
      const binding = bindingOf(setting)
      if (binding.kind !== 'values' || listed.has(binding.param) || !(binding.param in values)) continue
      if (!settingApplies(setting, choices)) off.add(binding.param)
    }
  }
  return Object.fromEntries(Object.entries(values).filter(([id]) => !off.has(id)).map(([id, list]) => [id, [...list]]))
}

/**
 * What a values setting shows when the draft does not carry it: its served default. A "Test again"
 * draft leaves out a D1 setting kept at its default (finance-backend `OPTIONAL_PARAMS`).
 */
export function shownValues(setting: CapabilitySetting, values: ParamValues): readonly ParamValue[] {
  const binding = bindingOf(setting)
  if (binding.kind !== 'values') return []
  const own = values[binding.param]
  if (own !== undefined) return own
  return PARAMS.some((p) => p.id === binding.param) ? [] : scalarList(setting.default).filter((v): v is ParamValue => typeof v === 'number' || typeof v === 'string')
}

/* ---------- starting values ---------- */

/**
 * The draft's `values` to start from: the composer's defaults, then each served default for a
 * setting it can send (mirrored settings stay with the sentence).
 */
export function initialValues(capabilities: Capabilities): Record<string, ParamValue[]> {
  const out = defaultValues()
  for (const section of capabilities.sections) {
    for (const setting of section.settings) {
      const binding = bindingOf(setting)
      if (binding.kind !== 'values' || !sendable(setting)) continue
      const param = paramFromSetting(setting)
      if (!param) continue
      const served = scalarList(setting.default)
      const ok = param.kind === 'num'
        ? served.filter((v): v is number => typeof v === 'number' && v >= param.min && v <= param.max)
        : served.map(String).filter((v) => param.options.some((o) => o[0] === v) && optionAvailability(setting, v).state === 'available')
      if (ok.length > 0 && (ok.length === 1 || param.sweep)) out[binding.param] = ok
    }
  }
  return out
}

/** The families a new draft starts with: every served family that is available and that a draft can carry. */
export function initialFamilies(capabilities: Capabilities): string[] {
  return capabilities.features.families
    .filter((f) => f.availability.state === 'available' && (FAMILIES as readonly string[]).includes(f.id))
    .map((f) => f.id)
}

/**
 * What the old "Extra checks" toggles sent, now fixed (docs/features/model-lab-checks.md §4): the
 * look-ahead check is a guard, always on; robustness is stress, set by the level;
 * fading is a trigger; scouting is a run kind. The draft keeps its shape.
 */
const DIAGNOSTICS: Draft['diagnostics'] = { scout: false, decay: true, robust: true, lookahead: true }

/** Where a new test starts: the platform's own `start` when `served` is given, else each setting's served default. */
export function startOf(capabilities: Capabilities, served: CapabilityStart | null = null): CapabilityStart {
  const values = initialValues(capabilities)
  if (!served) return { rigor: 'standard', values, families: initialFamilies(capabilities), hyper: null, diagnostics: DIAGNOSTICS }
  return { ...served, values: { ...values, ...served.values }, families: served.families.filter((f) => (FAMILIES as readonly string[]).includes(f)) }
}

/** The draft's `values` entries that repeat the sentence (`mirrors`). */
export function sentenceValues(sentence: ThesisSentence): Record<string, ParamValue[]> {
  return {
    horizon: [...sentence.horizons],
    label: [sentence.does],
    gain: [...sentence.gains],
    loss: [...sentence.losses],
    regime: [sentence.condition],
    bench: [sentence.benchmark],
  }
}

/** A whole draft to start from: the question and its stocks over the starting point. */
export function startDraft(start: CapabilityStart, asked: Pick<Draft, 'sentence' | 'assets' | 'thesisId' | 'reuseTestId'>): Draft {
  const { rigor, values, families, hyper, diagnostics } = start
  return { ...asked, rigor, values: { ...values, ...sentenceValues(asked.sentence) }, families, diagnostics, registerCandidate: false, ...(hyper ? { hyper } : {}) }
}

/** The families a draft trains on: the platform adds the family of `who` to the ones sent. */
export function trainedFamilies(who: WhoKey, families: readonly string[]): string[] {
  const own = WHO_FAMILY[who]
  return own === null || families.includes(own) ? [...families] : [own, ...families]
}

/**
 * The `who` a draft sends, so the platform trains on the chosen families and no other: the starting
 * one while its family is chosen, else the first chosen family's, in catalogue order. With no family
 * chosen none fits, and the composer holds the run until one is.
 */
export function whoOfFamilies(start: WhoKey, families: readonly string[]): WhoKey {
  const own = WHO_FAMILY[start]
  if (own === null || families.includes(own)) return start
  const first = FAMILIES.find((family) => families.includes(family))
  return WHO_OPTIONS.find((o) => WHO_FAMILY[o.key] === first)?.key ?? start
}

/** Whether a family can be chosen: served available and known to today's draft. */
export function familySelectable(id: string, availability: CapabilityAvailability): boolean {
  return availability.state === 'available' && (FAMILIES as readonly string[]).includes(id)
}

/* ---------- jobs ---------- */

const DOES_KEYS = new Set<string>(DOES_OPTIONS.map((o) => o.key))

/** The sentence verb a job sets (`derived_from: sentence.does`); null when the job is not one the draft can say. */
export function doesOfJob(job: CapabilityJob): DoesKey | null {
  const from = job.derivedFrom
  return from && from.field === 'sentence.does' && DOES_KEYS.has(from.value) ? (from.value as DoesKey) : null
}

/** The job the current verb does, if the payload lists one. */
export function jobOfDoes(jobs: readonly CapabilityJob[], does: DoesKey): CapabilityJob | null {
  return jobs.find((j) => doesOfJob(j) === does) ?? null
}

/** Why a served-available job still cannot be picked here: the sentence has no verb for it. */
export const JOB_NO_VERB_REASON = 'Runs for this job are not built yet.'

/**
 * The tag a job card shows. A job served as available that cannot be picked (no verb in today's
 * sentence, or a layout example) reads "Not yet" with its reason, never "Available" on a disabled card.
 */
export function jobAvailability(job: CapabilityJob): CapabilityAvailability {
  if (job.availability.state !== 'available' || jobSelectable(job)) return job.availability
  return { state: 'not_yet', reason: JOB_NO_VERB_REASON, served: job.availability.served }
}

/** A job card can be picked when it is served available, is not a layout example and maps to a verb. */
export function jobSelectable(job: CapabilityJob): boolean {
  return job.availability.state === 'available' && !job.example && doesOfJob(job) !== null
}

/* ---------- the step that owns a compared setting ---------- */

/**
 * The first step (in rail order) whose generic settings hold a value compared over several values,
 * so "Change values" can open that step: the stepper mounts only the current step's controls.
 * Null when no generic setting is compared (the model catalogue's own settings live on the Model step).
 */
export function stepOfCompared(
  capabilities: Capabilities,
  values: Readonly<Record<string, readonly ParamValue[]>>,
  sentence: Readonly<Partial<Record<SentenceField, unknown>>> = {}
): ComposerStep | null {
  for (const step of COMPOSER_STEPS) {
    for (const setting of editorSettings(sectionOf(capabilities, step))) {
      const binding = bindingOf(setting)
      if (binding.kind === 'other') continue
      const own = binding.kind === 'sentence' ? sentence[binding.field] : undefined
      if (Array.isArray(own) && own.length > 1) return step
      if (binding.param !== null && (values[binding.param]?.length ?? 0) > 1) return step
    }
  }
  return null
}

/* ---------- one answer per request ---------- */

/**
 * Keeps only the latest request's answer: `open()` before a request, `cancel()` when the reader
 * moves on, `current(ticket)` before applying an answer. A late answer to an older request is dropped
 * (a sector list must never land in "One stock" after the reader switched).
 */
export function requestGate() {
  let latest = 0
  return {
    open(): number {
      latest += 1
      return latest
    },
    cancel(): void {
      latest += 1
    },
    current(ticket: number): boolean {
      return ticket === latest
    },
  }
}

/* ---------- served constraints, inline ---------- */

export type InlineFinding = Readonly<{
  setting: string
  effect: 'block' | 'adjust'
  message: string
  reasonCode: string
  availability: CapabilityAvailability | null
}>

/** The draft's choices as the constraints name them: `values` by setting id, the level, and the variant count. */
export function constraintChoices(values: ParamValues, rigor: string, variants: number): ConstraintChoices {
  return { values: { ...values, rigor: [rigor] }, variants }
}

/**
 * The served constraints that hold for the current choices: the `when` holds and, when the
 * constraint names values, one of them is chosen. The quote's preflight stays the authority;
 * these are shown inline beside the setting they concern.
 */
export function inlineFindings(constraints: readonly CapabilityConstraint[], choices: ConstraintChoices): InlineFinding[] {
  return constraints
    .filter((c) => whenHolds(c.when, choices) && (c.values === null || (choices.values[c.setting] ?? []).some((v) => c.values!.includes(v))))
    .map((c) => ({ setting: c.setting, effect: c.effect, message: c.message, reasonCode: c.reasonCode, availability: c.availability }))
}

/** Whether a served setting applies to the current choices (`applies_when`). */
export function settingApplies(setting: CapabilitySetting, choices: ConstraintChoices): boolean {
  return setting.appliesWhen === null || whenHolds(setting.appliesWhen, choices)
}

/**
 * The child settings of `parent`'s options among `siblings` (ENG-890): a sibling whose served
 * `applies_when` names only `parent`, with one of its options, is drawn inside that option
 * ("How many to hold" inside "The best few"), never as its own row. Keyed by option id.
 */
export function childSettings(parent: CapabilitySetting, siblings: readonly CapabilitySetting[]): ReadonlyMap<string, readonly CapabilitySetting[]> {
  const options = new Set((parent.options ?? []).map((o) => String(o.id)))
  const children = new Map<string, CapabilitySetting[]>()
  for (const s of siblings) {
    const when = s.appliesWhen
    if (s.id === parent.id || !when || when.length !== 1) continue
    const keys = Object.keys(when[0])
    const allowed = when[0][parent.id]
    if (keys.length !== 1 || !allowed || allowed.length !== 1 || !options.has(String(allowed[0]))) continue
    const key = String(allowed[0])
    children.set(key, [...(children.get(key) ?? []), s])
  }
  return children
}

/* ---------- stocks ---------- */

/** Universe kind words: the payload names kinds, not their labels. */
export const UNIVERSE_WORDS: Readonly<Record<UniverseKind, string>> = {
  one: 'One stock',
  list: 'My list',
  watchlist: 'My watchlist',
  sector: 'A sector',
  etf: 'ETFs',
  country: 'A country',
  platform: 'Whole platform',
}

/** The kinds a reader picks ticker by ticker, with the stock picker. */
export function isChosenKind(kind: UniverseKind): boolean {
  return kind === 'one' || kind === 'list'
}

/** A universe tile can be picked when it is served available; a rule kind then asks the resolver. */
export function universeSelectable(universe: CapabilityUniverse): boolean {
  return universe.availability.state === 'available'
}

/** The universe phrase in the sentence: the tickers when few, else the count. */
export function universePhrase(kind: UniverseKind, assets: readonly string[], ref: string | null = null): string {
  if (kind === 'one') return assets[0] ?? 'one stock'
  if (kind === 'list') return assets.length === 0 ? 'my stocks' : assets.length <= 3 ? assets.join(', ') : `my ${assets.length} stocks`
  return namedUniverse(universeName(kind, ref)!, assets)
}

/** What the sentence calls the list of a universe made by a rule; null for stocks picked by hand. */
export function universeName(kind: UniverseKind, ref: string | null = null): string | null {
  return isChosenKind(kind) ? null : (ref ?? UNIVERSE_WORDS[kind].toLowerCase())
}

export function namedUniverse(name: string, assets: readonly string[]): string {
  return assets.length > 0 ? `${name} · ${assets.length} stocks` : name
}

/** The kind an existing list reads as (finance-backend `universe_of`): one ticker is `one`, more is `list`. */
export function kindOfAssets(assets: readonly string[]): UniverseKind {
  return assets.length === 1 ? 'one' : 'list'
}

/* ---------- run size, in stock-years ---------- */

export type RunSize = Readonly<{
  stocks: number
  years: number
  used: number
  limit: number
  /** 0 to 1 of the limit; capped at 1. */
  share: number
  over: boolean
  /** Always true until the quote serves an exact size (N-decisions §2). */
  estimate: boolean
}>

/** Stocks times the longest history asked for, against the served ceiling (`limits.symbol_years`). */
export function runSize(stocks: number, history: readonly ParamValue[], limit: Readonly<{ limit: number; estimate: boolean }>): RunSize {
  const years = Math.max(0, ...history.map(Number).filter(Number.isFinite))
  const used = stocks * years
  return { stocks, years, used, limit: limit.limit, share: limit.limit > 0 ? Math.min(1, used / limit.limit) : 1, over: used > limit.limit, estimate: limit.estimate }
}

/* ---------- the rail ---------- */

/** "10 days", "10 and 20 days". */
export function daysText(values: readonly ParamValue[]): string {
  const n = values.map(Number)
  return `${n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0]} days`
}

/** What the rail shows under a step, in the boards' words (Composer1..7): "My list · 8 stocks", "10, 20 days", "Boosting · sealed year", "Standard · 2.92". */
export function railValues(args: Readonly<{
  job: CapabilityJob | null
  kind: UniverseKind
  assets: readonly string[]
  sentence: ThesisSentence
  families: readonly string[]
  /** The features the chosen families bring (served columns); null when none are known. */
  features?: number | null
  models: readonly string[]
  values: ParamValues
  rigor: string
  /** Months kept sealed at the end, or null with none ("sealed year"). */
  holdout?: number | null
  /** The quote's total for this level, as written; null before it is priced. */
  total?: string | null
}>): Readonly<Record<ComposerStep, string | null>> {
  const { job, kind, assets, sentence, families, features = null, models, values, rigor, holdout = null, total = null } = args
  const conf = (values.conf ?? []).map(String).join(', ')
  const exit = (values.exitgap ?? []).map(String).join(', ')
  const level = rigor.charAt(0).toUpperCase() + rigor.slice(1)
  return {
    job: job?.name ?? null,
    stocks: assets.length === 0 ? UNIVERSE_WORDS[kind] : `${UNIVERSE_WORDS[kind]} · ${assets.length} ${assets.length === 1 ? 'stock' : 'stocks'}`,
    target: `${sentence.horizons.map(String).join(', ')} days`,
    features: families.length === 0 ? null : features !== null ? `${features} features` : `${families.length} ${families.length === 1 ? 'family' : 'families'}`,
    model: models.length === 0 ? null : [models.join(', '), holdout !== null ? (holdout === 12 ? 'sealed year' : `sealed ${holdout} mo`) : null].filter(Boolean).join(' · '),
    rules: conf && exit ? `In ${conf}% · out ${exit}%` : null,
    review: total ? `${level} · ${total}` : level,
  }
}

/** The jobs a reader sees: everything served, with open questions (`needs_decision`) apart. */
export function splitJobs(jobs: readonly CapabilityJob[]): Readonly<{ cards: readonly CapabilityJob[]; open: readonly CapabilityJob[] }> {
  return {
    cards: jobs.filter((j) => j.availability.state !== 'needs_decision'),
    open: jobs.filter((j) => j.availability.state === 'needs_decision'),
  }
}

export type { Job }
