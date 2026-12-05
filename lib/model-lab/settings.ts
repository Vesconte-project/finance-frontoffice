import type { ParamValue } from './contract'
import { TRACK_MAX_VALUES, type TrackScale, type TrackSpec } from './value-track'

/**
 * B4.8 (ENG-346): the model settings catalogue the platform serves at
 * `GET /v1/model-lab/settings` (finance-backend `configs/model-lab-settings/v<N>.json`,
 * `app/model_lab_settings.py`). Named presets and every hyperparameter of each model
 * type, as data: the composer draws its preset picker and "Advanced" section from it
 * and names no hyperparameter itself, so a new model or setting in the catalogue shows
 * up with no change here.
 *
 * The catalogue is read raw, never through `camelizeKeys`: its ids are library names
 * (`n_neighbors`, `C`) and the draft sends them back as they came (`svm.C`).
 */

export type SettingOption = Readonly<{ id: string; label: string }>
export type Setting = Readonly<{
  id: string
  label: string
  hint: string
  kind: 'number' | 'integer' | 'choice'
  /** Numbers only. */
  min: number
  max: number
  step: number
  scale: TrackScale
  /** Choices only. */
  options: readonly SettingOption[]
  /** The library's own value, as a catalogue value (an option id for a choice). */
  default: ParamValue
  /** A value that stands for a non-numeric library default ("No limit", "Scale rule"). */
  special: Readonly<{ value: number; label: string }> | null
  /** The values of other settings of the same model under which this one applies; null always applies. */
  when: Readonly<Record<string, readonly ParamValue[]>> | null
}>
export type ModelSpec = Readonly<{ id: string; label: string; settings: readonly Setting[] }>
export type PresetSpec = Readonly<{
  id: string
  label: string
  reason: string
  models: Readonly<Record<string, Readonly<{ values: Readonly<Record<string, ParamValue>>; reason: string | null }>>>
}>
export type SettingsCatalogue = Readonly<{
  /** Whether a draft may state settings yet (`MODEL_SETTINGS_ENABLED`). Off: the composer sends none. */
  enabled: boolean
  version: number
  /** The most values one setting may compare. */
  maxValues: number
  models: readonly ModelSpec[]
  presets: readonly PresetSpec[]
  defaultPreset: string
}>

/** The draft's optional block (finance-backend `Hyper`): values keyed `<model>.<setting>`, sent only when enabled. */
export type HyperBlock = Readonly<{ catalogue: number; preset: string; values: Readonly<Record<string, readonly ParamValue[]>> }>

/** What the composer keeps: the preset it started from and the values the reader changed. */
export type HyperState = Readonly<{ preset: string; values: Readonly<Record<string, readonly ParamValue[]>> }>

export const SETTINGS_SCHEMA = 'vesconte.model-lab.settings'
export const SETTINGS_STAGE = 'training'
const ID = /^[A-Za-z0-9_]{1,64}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
class Invalid extends Error {}
function fail(): never {
  throw new Invalid()
}

function valueOf(value: unknown): ParamValue {
  if (isNumber(value) || isText(value)) return value
  return fail()
}

function settingOf(raw: unknown): Setting {
  if (!isRecord(raw) || !isText(raw.id) || !ID.test(raw.id) || !isText(raw.label)) fail()
  const hint = typeof raw.hint === 'string' ? raw.hint : ''
  const when = raw.when === undefined || raw.when === null ? null : raw.when
  if (when !== null && (!isRecord(when) || Object.values(when).some((v) => !Array.isArray(v) || v.length === 0))) fail()
  const whenOut = when === null ? null : Object.fromEntries(Object.entries(when).map(([k, v]) => [k, (v as unknown[]).map(valueOf)]))
  if (raw.kind === 'choice') {
    if (!Array.isArray(raw.options) || raw.options.length < 1) fail()
    const options = raw.options.map((o) => (isRecord(o) && isText(o.id) && isText(o.label) ? { id: o.id, label: o.label } : fail()))
    if (!isText(raw.default) || !options.some((o) => o.id === raw.default)) fail()
    return { id: raw.id, label: raw.label, hint, kind: 'choice', min: 0, max: 0, step: 1, scale: 'linear', options, default: raw.default, special: null, when: whenOut }
  }
  if (raw.kind !== 'number' && raw.kind !== 'integer') fail()
  const { min, max, step } = raw
  if (!isNumber(min) || !isNumber(max) || !isNumber(step) || min >= max || step <= 0) fail()
  if (!isNumber(raw.default) || raw.default < min || raw.default > max) fail()
  let scale: TrackScale = raw.scale === 'log' ? 'log' : 'linear'
  // A log rail cannot start at zero or below; such a setting is drawn on a straight line.
  if (scale === 'log' && min <= 0) scale = 'linear'
  const special = isRecord(raw.special) && isNumber(raw.special.value) && isText(raw.special.label) ? { value: raw.special.value, label: raw.special.label } : null
  return { id: raw.id, label: raw.label, hint, kind: raw.kind, min, max, step, scale, options: [], default: raw.default, special, when: whenOut }
}

/**
 * The route's body as the composer reads it, or null when it cannot be read: the
 * section is then left out and no draft states settings. Strict on what it draws
 * (kinds, ranges, options, presets); ignores fields it does not use.
 */
export function parseSettings(body: unknown): SettingsCatalogue | null {
  try {
    if (!isRecord(body) || typeof body.enabled !== 'boolean' || !Number.isInteger(body.version)) fail()
    const catalogue = body.catalogue
    if (!isRecord(catalogue) || catalogue.schema !== SETTINGS_SCHEMA || catalogue.version !== body.version) fail()
    const maxValues = Number.isInteger(catalogue.max_values) ? Math.min(TRACK_MAX_VALUES, catalogue.max_values as number) : 1
    const section = Array.isArray(catalogue.sections) ? catalogue.sections.find((s) => isRecord(s) && s.stage === SETTINGS_STAGE) : undefined
    if (!isRecord(section) || !isRecord(section.models) || !Array.isArray(section.presets)) fail()
    const models: ModelSpec[] = Object.entries(section.models).map(([id, spec]) => {
      if (!ID.test(id) || !isRecord(spec) || !Array.isArray(spec.settings)) fail()
      const settings = spec.settings.map(settingOf)
      if (new Set(settings.map((s) => s.id)).size !== settings.length) fail()
      return { id, label: isText(spec.label) ? spec.label : id, settings }
    })
    const presets: PresetSpec[] = section.presets.map((raw) => {
      if (!isRecord(raw) || !isText(raw.id) || !isText(raw.label) || !isRecord(raw.models)) fail()
      const perModel: Record<string, { values: Record<string, ParamValue>; reason: string | null }> = {}
      for (const [model, entry] of Object.entries(raw.models)) {
        if (!isRecord(entry) || !isRecord(entry.values)) fail()
        perModel[model] = {
          values: Object.fromEntries(Object.entries(entry.values).map(([k, v]) => [k, valueOf(v)])),
          reason: isText(entry.reason) ? entry.reason : null,
        }
      }
      return { id: raw.id, label: raw.label, reason: typeof raw.reason === 'string' ? raw.reason : '', models: perModel }
    })
    if (presets.length === 0 || !isText(section.default_preset) || !presets.some((p) => p.id === section.default_preset)) fail()
    return { enabled: body.enabled, version: body.version as number, maxValues: Math.max(1, maxValues), models, presets, defaultPreset: section.default_preset }
  } catch (error) {
    if (error instanceof Invalid) return null
    throw error
  }
}

export const settingKey = (model: string, setting: string) => `${model}.${setting}`

export function modelSpec(catalogue: SettingsCatalogue, model: string): ModelSpec | null {
  return catalogue.models.find((m) => m.id === model) ?? null
}

export function presetSpec(catalogue: SettingsCatalogue, preset: string): PresetSpec | null {
  return catalogue.presets.find((p) => p.id === preset) ?? null
}

/** A starting state: the catalogue's default preset, nothing changed. */
export function initialHyper(catalogue: SettingsCatalogue): HyperState {
  return { preset: catalogue.defaultPreset, values: {} }
}

/** The values in force for one setting: the reader's, else the preset's, else the library default. */
export function valuesInForce(catalogue: SettingsCatalogue, state: HyperState, model: string, setting: Setting): readonly ParamValue[] {
  const chosen = state.values[settingKey(model, setting.id)]
  if (chosen && chosen.length > 0) return chosen
  const preset = presetSpec(catalogue, state.preset)?.models[model]?.values[setting.id]
  return [preset ?? setting.default]
}

/** Whether a setting applies, read on the values in force: it does when any compared value meets its `when`. */
export function settingApplies(catalogue: SettingsCatalogue, state: HyperState, model: string, setting: Setting): boolean {
  if (!setting.when) return true
  const spec = modelSpec(catalogue, model)
  return Object.entries(setting.when).every(([other, allowed]) => {
    const item = spec?.settings.find((s) => s.id === other)
    if (!item) return false
    return valuesInForce(catalogue, state, model, item).some((v) => allowed.includes(v))
  })
}

/** Whether the reader changed anything since picking the preset: the picker then reads "Custom". */
export function isCustom(state: HyperState): boolean {
  return Object.values(state.values).some((v) => v.length > 0)
}

/**
 * The draft's `hyper` block, or null when nothing may be sent (the flag is off).
 * Only settings of the models the draft runs, and only those that apply, are sent:
 * a value of a dead setting would only copy variants, and the platform refuses
 * settings of a model the draft does not run.
 */
export function hyperBlock(catalogue: SettingsCatalogue | null, state: HyperState | null, models: readonly ParamValue[]): HyperBlock | null {
  if (!catalogue || !catalogue.enabled || !state) return null
  const values: Record<string, ParamValue[]> = {}
  for (const model of models) {
    const spec = modelSpec(catalogue, String(model))
    if (!spec) continue
    for (const setting of spec.settings) {
      const chosen = state.values[settingKey(spec.id, setting.id)]
      if (!chosen || chosen.length === 0 || !settingApplies(catalogue, state, spec.id, setting)) continue
      values[settingKey(spec.id, setting.id)] = [...chosen]
    }
  }
  return { catalogue: catalogue.version, preset: state.preset, values }
}

/** How many variants the model settings multiply a draft by (the platform's count is the quote's). */
export function hyperCombinations(block: HyperBlock | null | undefined): number {
  if (!block) return 1
  return Object.values(block.values).reduce((n, v) => n * Math.max(1, v.length), 1)
}

export function formatSetting(setting: Setting, value: ParamValue): string {
  if (setting.kind === 'choice') return setting.options.find((o) => o.id === value)?.label ?? String(value)
  if (setting.special && Number(value) === setting.special.value) return setting.special.label
  return String(value)
}

/** A number setting's rail: ticks at the library default and every preset's value. */
export function settingTrackSpec(catalogue: SettingsCatalogue, model: string, setting: Setting): TrackSpec {
  const ticks = new Set<number>([Number(setting.default)])
  for (const preset of catalogue.presets) {
    const value = preset.models[model]?.values[setting.id]
    if (typeof value === 'number') ticks.add(value)
  }
  return { min: setting.min, max: setting.max, step: setting.step, scale: setting.scale, presets: [...ticks].sort((a, b) => a - b) }
}

/**
 * The values typed into a number setting's box, as the composer may send them: each kept to the setting's range,
 * snapped to its step (integers stay whole), without repeats, and at most `maxValues` of them. Null when nothing usable was typed.
 */
export function typedSettingValues(text: string, setting: Pick<Setting, 'kind'>, track: Pick<TrackSpec, 'min' | 'max' | 'step'>, maxValues: number): number[] | null {
  const step = track.step > 0 ? track.step : setting.kind === 'integer' ? 1 : 0
  const snap = (n: number) => {
    const stepped = step > 0 ? Math.round(n / step) * step : n
    const whole = setting.kind === 'integer' ? Math.round(stepped) : stepped
    return Number(Math.min(track.max, Math.max(track.min, whole)).toFixed(6))
  }
  const parsed = text.split(',').map((t) => t.trim()).filter((t) => t !== '').map(Number)
    .filter((n) => Number.isFinite(n) && n >= track.min && n <= track.max).map(snap)
  const unique = [...new Set(parsed)].slice(0, Math.max(1, Math.min(maxValues, TRACK_MAX_VALUES)))
  return unique.length === 0 ? null : unique
}

const BLOCK_KEY = /^[A-Za-z0-9_]{1,64}\.[A-Za-z0-9_]{1,64}$/

/** The BFF's check of a draft's `hyper` block: shape only; the platform checks it against the catalogue. */
export function isHyperBlock(value: unknown): value is HyperBlock {
  if (!isRecord(value) || !Number.isInteger(value.catalogue) || (value.catalogue as number) < 1) return false
  if (typeof value.preset !== 'string' || !ID.test(value.preset) || !isRecord(value.values)) return false
  if (Object.keys(value).some((k) => k !== 'catalogue' && k !== 'preset' && k !== 'values')) return false
  return Object.entries(value.values).every(
    ([key, list]) => BLOCK_KEY.test(key) && Array.isArray(list) && list.length >= 1 && list.length <= TRACK_MAX_VALUES &&
      list.every((v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length > 0 && v.length <= 64))
  )
}
