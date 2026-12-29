import type { Draft, ParamValue } from './contract'
import { settingKey, type HyperState, type Setting, type SettingsCatalogue } from './settings'

/**
 * "Search settings for me" (ENG-828, ENG-875, ENG-836): the capabilities' `search` object
 * (finance-backend `search_capability`) and the draft's optional `search` block
 * (finance-backend `Search`): `{catalogue, budget, space}`, `space` keyed `<model>.<setting>`
 * like `hyper.values`, each a `{min, max}` inside the setting's edit range or a subset of its
 * `options`. A searched setting the draft does not narrow is drawn over `space.defaults`, or
 * not drawn at all when that default is `fixed`; one the reader fixed in `hyper` with one value
 * is not searched, and one compared with several values conflicts (the served `conflict`).
 *
 * Read raw like the settings catalogue: its keys are library names (`n_neighbors`, `C`).
 * The composer names no setting here; the backend decides which are searchable.
 */

export type SearchRange = Readonly<{ min: number; max: number }>
export type SearchDefault = Readonly<{ min: number; max: number; scale: 'linear' | 'log' }> | Readonly<{ fixed: true }>
export type SearchCapability = Readonly<{
  /** Whether the search's feature is open in the backend's feature catalogue. Closed, a draft with `search` is refused, so the switch stays on its served tag. */
  enabled: boolean
  catalogue: number
  budgets: readonly number[]
  defaultBudget: number
  /** Per model, the setting ids the search may draw. A model left out has nothing to search. */
  searchable: Readonly<Record<string, readonly string[]>>
  /** ENG-875 default ranges, per model and number setting; null from a backend before them (the edit range is drawn). */
  defaults: Readonly<Record<string, Readonly<Record<string, SearchDefault>>>> | null
  /** The served reason a searched setting cannot also be compared. */
  conflict: string
}>

export type SearchNarrow = SearchRange | Readonly<{ options: readonly string[] }>
/** The draft's block (finance-backend `Search`). */
export type SearchBlock = Readonly<{ catalogue: number; budget: number; space: Readonly<Record<string, SearchNarrow>> }>
/** A draft that may carry the block; left out unless the reader turns it on and the platform serves it enabled. */
export type SearchDraft = Draft & Readonly<{ search?: SearchBlock }>

/** A draft's `search` block, or null when it has none. */
export function draftSearch(draft: Draft | null | undefined): SearchBlock | null {
  return (draft as SearchDraft | null | undefined)?.search ?? null
}

/** What the composer keeps: the switch, the budget and the ranges the reader narrowed. */
export type SearchState = Readonly<{ on: boolean; budget: number; space: Readonly<Record<string, SearchNarrow>> }>

type Json = Record<string, unknown>
class Invalid extends Error {}
function fail(): never {
  throw new Invalid()
}
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isWhole = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 1
const ID = /^[A-Za-z0-9_]{1,64}$/
const KEY = /^[A-Za-z0-9_]{1,64}\.[A-Za-z0-9_]{1,64}$/

function defaultOf(raw: unknown): SearchDefault {
  if (!isRecord(raw)) fail()
  if (raw.fixed === true) return { fixed: true }
  if (!isNumber(raw.min) || !isNumber(raw.max) || raw.min > raw.max) fail()
  return { min: raw.min, max: raw.max, scale: raw.scale === 'log' && raw.min > 0 ? 'log' : 'linear' }
}

/**
 * The capabilities' `search`, or null when it is absent (an older platform) or does not fit:
 * the switch then stays on the setting's served tag, and no draft asks for a search.
 */
export function parseSearchCapability(raw: unknown): SearchCapability | null {
  if (raw === undefined || raw === null) return null
  try {
    if (!isRecord(raw) || typeof raw.enabled !== 'boolean' || !isWhole(raw.catalogue) || !isText(raw.conflict)) fail()
    if (!Array.isArray(raw.budgets) || raw.budgets.length === 0 || !raw.budgets.every(isWhole)) fail()
    const budgets = raw.budgets as number[]
    if (!isWhole(raw.default_budget) || !budgets.includes(raw.default_budget)) fail()
    if (!isRecord(raw.searchable)) fail()
    const searchable = Object.fromEntries(Object.entries(raw.searchable).map(([model, ids]) => {
      if (!ID.test(model) || !Array.isArray(ids) || !ids.every((id) => isText(id) && ID.test(id))) fail()
      return [model, ids as string[]]
    }))
    let defaults: SearchCapability['defaults'] = null
    if (raw.space !== undefined && raw.space !== null) {
      if (!isRecord(raw.space) || !isRecord(raw.space.defaults)) fail()
      defaults = Object.fromEntries(Object.entries(raw.space.defaults).map(([model, settings]) => {
        if (!ID.test(model) || !isRecord(settings)) fail()
        return [model, Object.fromEntries(Object.entries(settings).map(([id, d]) => (ID.test(id) ? [id, defaultOf(d)] : fail())))]
      }))
    }
    return { enabled: raw.enabled, catalogue: raw.catalogue, budgets, defaultBudget: raw.default_budget, searchable, defaults, conflict: raw.conflict }
  } catch (error) {
    if (error instanceof Invalid) return null
    throw error
  }
}

/** The starting state: off at the served default budget, or a run's own search (Test again). */
export function initialSearch(capability: SearchCapability | null, again?: SearchBlock | null): SearchState {
  if (again) return { on: true, budget: again.budget, space: { ...again.space } }
  return { on: false, budget: capability?.defaultBudget ?? 20, space: {} }
}

/** How one setting row reads while the search is on. */
export type SearchRow =
  /** Not a setting the search draws for this model: the row stays as it is. */
  | Readonly<{ mode: 'none' }>
  /** The reader fixed it with one value: not searched. */
  | Readonly<{ mode: 'fixed' }>
  /** Compared with several values: refused with the served `conflict`. */
  | Readonly<{ mode: 'conflict' }>
  /** Not drawn unless narrowed (the default space keeps it fixed): the preset's value stays. */
  | Readonly<{ mode: 'kept' }>
  | Readonly<{ mode: 'range'; min: number; max: number; narrowed: boolean }>
  | Readonly<{ mode: 'options'; options: readonly string[]; narrowed: boolean }>

export function isSearchable(capability: SearchCapability, model: string, setting: string): boolean {
  return (capability.searchable[model] ?? []).includes(setting)
}

/** One row's search reading, from the reader's `hyper` values and the narrowed space. */
export function searchRow(capability: SearchCapability, hyper: HyperState, search: SearchState, model: string, setting: Setting): SearchRow {
  if (!isSearchable(capability, model, setting.id)) return { mode: 'none' }
  const key = settingKey(model, setting.id)
  const chosen = hyper.values[key] ?? []
  if (chosen.length > 1) return { mode: 'conflict' }
  if (chosen.length === 1) return { mode: 'fixed' }
  const narrowed = search.space[key]
  if (setting.kind === 'choice') {
    const all = setting.options.map((o) => o.id)
    const picked = narrowed && 'options' in narrowed ? all.filter((id) => narrowed.options.includes(id)) : all
    return { mode: 'options', options: picked, narrowed: picked.length < all.length }
  }
  if (narrowed && 'min' in narrowed) return { mode: 'range', min: narrowed.min, max: narrowed.max, narrowed: true }
  const served = capability.defaults?.[model]?.[setting.id]
  if (served && 'fixed' in served) return { mode: 'kept' }
  const range = served && 'min' in served ? served : setting
  return { mode: 'range', min: range.min, max: range.max, narrowed: false }
}

/** The settings of the draft's models compared with several values while the search is on: each conflicts. */
export function searchConflicts(capability: SearchCapability | null, hyper: HyperState | null, search: SearchState | null, models: readonly ParamValue[]): string[] {
  if (!capability || !hyper || !search?.on) return []
  const runs = new Set(models.map(String))
  return Object.entries(hyper.values)
    .filter(([key, values]) => {
      const [model, setting] = key.split('.')
      return values.length > 1 && runs.has(model) && isSearchable(capability, model, setting)
    })
    .map(([key]) => key)
}

/**
 * The draft's `search` block, or null when the search is off or cannot be sent (not served, not
 * enabled, no settings catalogue). Only the draft's models' searchable settings the reader narrowed
 * are sent, and never one the reader fixed in `hyper`: the platform refuses a narrowed fixed one.
 */
export function searchBlock(capability: SearchCapability | null, search: SearchState | null, hyper: HyperState | null, catalogue: SettingsCatalogue | null, models: readonly ParamValue[]): SearchBlock | null {
  if (!capability || !capability.enabled || !search?.on || !catalogue) return null
  const runs = new Set(models.map(String))
  const space: Record<string, SearchNarrow> = {}
  for (const [key, narrowed] of Object.entries(search.space)) {
    const [model, setting] = key.split('.')
    if (!runs.has(model) || !isSearchable(capability, model, setting)) continue
    if ((hyper?.values[key]?.length ?? 0) > 0) continue
    space[key] = 'options' in narrowed ? { options: [...narrowed.options] } : { min: narrowed.min, max: narrowed.max }
  }
  return { catalogue: capability.catalogue, budget: search.budget, space }
}

/** "1e-8–1", "3–9": a range as the row shows it. */
export function rangeText(range: SearchRange): string {
  return `${String(range.min)}–${String(range.max)}`
}

const NUM = '(\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?|\\.\\d+(?:e[-+]?\\d+)?)'
const RANGE = new RegExp(`^\\s*${NUM}\\s*(?:–|—|-|to)\\s*${NUM}\\s*$`, 'i')

/**
 * A range typed into a row ("3-9", "0.001 – 1"), kept inside the setting's edit range (integers
 * whole), or null when the text is not a range or the two ends cross.
 */
export function typedRange(text: string, setting: Pick<Setting, 'kind' | 'min' | 'max'>): SearchRange | null {
  const match = RANGE.exec(text)
  if (!match) return null
  const clamp = (n: number) => {
    const whole = setting.kind === 'integer' ? Math.round(n) : n
    return Number(Math.min(setting.max, Math.max(setting.min, whole)).toPrecision(12))
  }
  const min = clamp(Number(match[1]))
  const max = clamp(Number(match[2]))
  return Number.isFinite(min) && Number.isFinite(max) && min <= max ? { min, max } : null
}

/**
 * A served draft's `search` block as the composer keeps it: the platform dumps each narrowed setting
 * with every field (`{"min": 3, "max": 9, "options": null}`), so the null ones are dropped first.
 * Null when the block does not fit (`isSearchBlock`).
 */
export function searchBlockOf(value: unknown): SearchBlock | null {
  if (!isRecord(value) || !isRecord(value.space)) return isSearchBlock(value) ? value : null
  const space = Object.fromEntries(Object.entries(value.space).map(([key, narrowed]) => [
    key,
    isRecord(narrowed) ? Object.fromEntries(Object.entries(narrowed).filter(([, v]) => v !== null)) : narrowed,
  ]))
  const block = { ...value, space }
  return isSearchBlock(block) ? block : null
}

/** The BFF's check of a draft's `search` block: shape only; the platform checks it against its catalogue. */
export function isSearchBlock(value: unknown): value is SearchBlock {
  if (!isRecord(value) || !isWhole(value.catalogue) || !isWhole(value.budget) || !isRecord(value.space)) return false
  if (Object.keys(value).some((k) => k !== 'catalogue' && k !== 'budget' && k !== 'space')) return false
  return Object.entries(value.space).every(([key, narrowed]) => {
    if (!KEY.test(key) || !isRecord(narrowed)) return false
    const keys = Object.keys(narrowed)
    if (keys.length === 1 && keys[0] === 'options') {
      const options = narrowed.options
      return Array.isArray(options) && options.length >= 1 && options.length <= 64 && options.every((o) => typeof o === 'string' && o.length > 0 && o.length <= 64) && new Set(options).size === options.length
    }
    return keys.length === 2 && isNumber(narrowed.min) && isNumber(narrowed.max) && narrowed.min <= narrowed.max
  })
}
