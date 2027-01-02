import { formatFullDay } from '../../format-date'
import { count, drawn, rowDay } from './numbers'
import type { Json, Measure, Move, Part, Role, Setting } from './types'

/** What the box, the open list and the fields of a choice work with. The site makes no name and no measure here: a move carries what the server sent. */

/* ---------- a measure of the list ---------- */

/** One that is only shown stays in the list, with how much there is, and cannot be picked. */
export const pickable = (measure: Pick<Measure, 'right'>): boolean => measure.right !== 'not_in_models'
/** The role that was asked for, when the measure can have it. */
export const roleOf = (measure: Pick<Measure, 'roles'>, wanted: Role): Role => (measure.roles.includes(wanted) ? wanted : measure.roles[0] ?? wanted)
export const addMoves = (measure: Measure, role: Role): readonly Move[] => [{ do: 'add', concept: measure.concept, thing: measure.thing, detail: measure.detail, role: roleOf(measure, role) }]
/** `1980 to 2022, 515 values`. */
export const holdsText = (measure: Pick<Measure, 'first' | 'last' | 'values'>): string => `${rowDay(measure.first, 'year')} to ${rowDay(measure.last, 'year')}, ${count(measure.values)} ${measure.values === 1 ? 'value' : 'values'}`
export const measureKey = (measure: Measure): string => JSON.stringify([measure.concept, measure.thing, measure.detail])

/** Where an arrow goes in a list of `n` when `at` is marked; -1 is none marked. Null for a key of the field itself. */
export function markedAfter(key: string, at: number, n: number): number | null {
  if (n === 0 || (key !== 'ArrowDown' && key !== 'ArrowUp')) return null
  if (key === 'ArrowDown') return at + 1 >= n ? 0 : at + 1
  return at <= 0 ? n - 1 : at - 1
}

/* ---------- the rows of the things ---------- */

export type PartRow = Readonly<{ role: Role; byRole: boolean; parts: readonly Part[] }>
const ORDER: readonly Role[] = ['about', 'reads', 'only_when', 'compared_with', 'groups']
/** One row for each role. While every thing has the same one, and nothing says that it is read from, there is one row. */
export function partRows(parts: readonly Part[]): readonly PartRow[] {
  const byRole = parts.some((part) => part.role !== 'about')
  return ORDER.flatMap((role) => { const own = parts.filter((part) => part.role === role); return own.length ? [{ role, byRole, parts: own }] : [] })
}

/* ---------- the values of a setting ---------- */

const sorted = (value: unknown): unknown => (value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value)
/** A value as a key: the same for the same stretch, whatever the order of its two ends. */
export const valueKey = (value: unknown): string => JSON.stringify(sorted(value))
/** A list as value makes tries, except where the setting is a list by itself. */
export const isTries = (setting: Setting): boolean => setting.kind !== 'many' && Array.isArray(setting.value)
export const valuesOf = (setting: Setting): readonly unknown[] => (Array.isArray(setting.value) ? setting.value : [setting.value])

const LENGTH = /^([+-]?)(\d+) (days|weeks|months|quarters|years)$/
export type LengthUnit = 'days' | 'weeks' | 'months' | 'quarters' | 'years'
export const LENGTH_UNITS: readonly LengthUnit[] = ['days', 'weeks', 'months', 'years']
export function lengthParts(value: unknown): Readonly<{ sign: string; n: number; unit: LengthUnit }> | null {
  const found = typeof value === 'string' ? LENGTH.exec(value) : null
  return found && { sign: found[1], n: Number(found[2]), unit: found[3] as LengthUnit }
}
/** The length that a person wrote, in the form of the others of the same setting: `+5 months` where they are ahead, `-5 months` where they are before. */
export function lengthLike(n: number, unit: LengthUnit, setting: Setting): string {
  const sign = [...valuesOf(setting), ...setting.suggested.map((option) => option.value)].map(lengthParts).find((part) => part !== null && part.n > 0)?.sign ?? ''
  return `${sign}${n} ${unit}`
}

/** How a value reads when the server sent no words for it. */
function plain(value: unknown): string {
  const length = lengthParts(value)
  if (length) return `${count(length.n)} ${length.n === 1 ? length.unit.slice(0, -1) : length.unit}`
  if (value === null) return 'Not set'
  if (typeof value === 'number') return drawn(value, 'count', { places: Number.isInteger(value) ? 0 : 2 })
  return typeof value === 'string' ? formatFullDay(value) ?? value : 'Set another way'
}

export type SettingOption = Readonly<{ key: string; label: string; value: Json }>
/** What can be picked in a setting: what the server offers, and what stands there now. */
export function settingOptions(setting: Setting): readonly SettingOption[] {
  const offered = [...setting.options, ...setting.suggested].map(({ value, says }) => ({ key: valueKey(value), label: says, value: value as Json }))
  const own = valuesOf(setting).filter((value) => !offered.some(({ key }) => key === valueKey(value)))
  return [...offered, ...own.map((value) => ({ key: valueKey(value), label: plain(value), value: value as Json }))]
}

export const setMoves = (setting: Pick<Setting, 'path'>, value: unknown): readonly Move[] => [{ do: 'set', path: setting.path, value }]
/** One value more or one less, in the order of the options. Null when none would stay: a setting always has one. */
export function withValue(setting: Setting, key: string): Json | null {
  const chosen = new Set(valuesOf(setting).map(valueKey))
  if (!chosen.delete(key)) chosen.add(key)
  const values = settingOptions(setting).filter((option) => chosen.has(option.key)).map((option) => option.value)
  if (values.length === 0) return null
  return setting.kind !== 'many' && values.length === 1 ? values[0] : (values as Json)
}
/** The numbers in a field: `1` is one value, `1, 10` are two tries. Null for anything else. */
export function numbersIn(text: string): number | readonly number[] | null {
  const parts = text.split(/[,;\s]+/).filter(Boolean)
  if (parts.length === 0 || parts.some((part) => !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(part))) return null
  const values = [...new Set(parts.map(Number))]
  return values.length === 1 ? values[0] : values
}
