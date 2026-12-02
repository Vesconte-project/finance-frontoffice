import type { AlertItem, PanelSummary, ThesisSummary } from './contract'
import { formatClock, formatDayMonth, formatFullDay } from '../format-date'

/**
 * What the alerts inbox draws, computed from the alerts the API returns and the
 * reader's own theses and panels. Nothing here is estimated: counts are counts of
 * the alerts the inbox returned (the API has no paging, so they are what was
 * shown, not a complete history), and a panel's agreement needed and weekly
 * limit are its current rule.
 *
 * Times are parsed, never sliced: an `at` with an offset ("+01:00") still lands
 * on its UTC day and time, and an `at` that does not parse is undated.
 */

export const PULSE_DAYS = 30
const DAY = 86_400_000
/** The group key of alerts whose time does not parse. */
export const UNDATED = 'undated'

/** Milliseconds since the epoch, or null when the time does not parse. */
export function instantOf(iso: string): number | null {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(iso)) return null
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

/** The UTC calendar day of a time, `YYYY-MM-DD`, or null when it does not parse. */
export function dayOf(iso: string): string | null {
  const ms = instantOf(iso)
  return ms === null ? null : new Date(ms).toISOString().slice(0, 10)
}

/** The time of day in UTC, `07:00` (the inbox says "Times in UTC" once), or null when the alert has none. */
export function timeOf(iso: string): string | null {
  const ms = instantOf(iso)
  return ms === null ? null : formatClock(ms)
}

/** Newest first; an undated alert sorts last. */
function newestFirst(a: AlertItem, b: AlertItem): number {
  return (instantOf(b.at) ?? -Infinity) - (instantOf(a.at) ?? -Infinity) || a.id.localeCompare(b.id)
}

export function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY)
}

export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
}

export type PulseMark = Readonly<{ id: string; read: boolean }>
export type PulseDay = Readonly<{ day: string; marks: readonly PulseMark[] }>

/** One entry per day of the window, oldest first, ending today. */
export function pulse(alerts: readonly AlertItem[], todayDay: string, days = PULSE_DAYS): PulseDay[] {
  const first = shiftDay(todayDay, -(days - 1))
  const out: PulseDay[] = Array.from({ length: days }, (_, i) => ({ day: shiftDay(first, i), marks: [] }))
  for (const a of [...alerts].sort((x, y) => newestFirst(y, x))) {
    const day = dayOf(a.at)
    if (day === null) continue
    const index = daysBetween(first, day)
    if (index < 0 || index >= days) continue
    ;(out[index].marks as PulseMark[]).push({ id: a.id, read: a.read })
  }
  return out
}

/** Alerts dated within the window ending today. An undated alert is in no window. */
export function withinDays(alerts: readonly AlertItem[], todayDay: string, days = PULSE_DAYS): AlertItem[] {
  return alerts.filter((a) => {
    const day = dayOf(a.at)
    if (day === null) return false
    const age = daysBetween(day, todayDay)
    return age >= 0 && age < days
  })
}

export type DayGroup = Readonly<{ day: string; items: readonly AlertItem[] }>

/** Newest day first, newest alert first within a day; undated alerts last. */
export function byDay(alerts: readonly AlertItem[]): DayGroup[] {
  const map = new Map<string, AlertItem[]>()
  for (const a of [...alerts].sort(newestFirst)) {
    const day = dayOf(a.at) ?? UNDATED
    map.set(day, [...(map.get(day) ?? []), a])
  }
  return [...map.entries()].map(([day, items]) => ({ day, items }))
}

export const WHY_WORDS = 14

/**
 * The alert's reason on one line: at most fourteen words. A longer reason is cut
 * at a word with an ellipsis; the page keeps the full text for assistive
 * technology and on hover.
 */
export function shortWhy(text: string, max = WHY_WORDS): Readonly<{ text: string; cut: boolean }> {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length <= max) return { text: words.join(' '), cut: false }
  return { text: `${words.slice(0, max).join(' ').replace(/[,;:.]$/, '')}…`, cut: true }
}

export type PanelRule = Readonly<{ needed: number; of: number; weeklyCap: number; quietDays: number; holdDays: number; status: PanelSummary['status'] }>

export type AlertSource = Readonly<{
  key: string
  kind: AlertItem['kind']
  id: string
  name: string
  total: number
  unread: number
  /** Alerts the inbox returned from the last seven days. Not the panel's limit usage. */
  lastSevenDays: number
  lastAt: string | null
  thesis: ThesisSummary | null
  panel: PanelRule | null
}>

export function sourceKey(kind: AlertItem['kind'], id: string): string {
  return `${kind}:${id}`
}

export function panelRule(panel: PanelSummary): PanelRule {
  return { needed: panel.agreementNeeded, of: panel.members.length, weeklyCap: panel.weeklyCap, quietDays: panel.quietDays, holdDays: panel.holdDays, status: panel.status }
}

/**
 * Every source that sent an alert, plus every thesis or panel being watched that
 * sent none, so a quiet source shows as quiet. Unread first, then the busiest.
 */
export function sourcesOf(
  alerts: readonly AlertItem[],
  todayDay: string,
  theses: readonly ThesisSummary[] | null,
  panels: readonly PanelSummary[] | null
): AlertSource[] {
  const map = new Map<string, { kind: AlertItem['kind']; id: string; name: string; total: number; unread: number; lastSevenDays: number; lastAt: string | null }>()
  for (const a of alerts) {
    const key = sourceKey(a.kind, a.sourceId)
    const entry = map.get(key) ?? { kind: a.kind, id: a.sourceId, name: a.source, total: 0, unread: 0, lastSevenDays: 0, lastAt: null }
    entry.total += 1
    if (!a.read) entry.unread += 1
    const day = dayOf(a.at)
    const age = day === null ? -1 : daysBetween(day, todayDay)
    if (age >= 0 && age < 7) entry.lastSevenDays += 1
    if (instantOf(a.at) !== null && (!entry.lastAt || (instantOf(a.at) ?? 0) > (instantOf(entry.lastAt) ?? 0))) entry.lastAt = a.at
    map.set(key, entry)
  }
  for (const t of theses ?? []) {
    const key = sourceKey('thesis', t.id)
    // Every tested thesis can raise alerts; the platform serves no schedule to say which are re-tested.
    if (!map.has(key) && t.status !== 'draft') map.set(key, { kind: 'thesis', id: t.id, name: t.statement, total: 0, unread: 0, lastSevenDays: 0, lastAt: null })
  }
  for (const p of panels ?? []) {
    const key = sourceKey('panel', p.id)
    if (!map.has(key) && p.status === 'watching') map.set(key, { kind: 'panel', id: p.id, name: p.name, total: 0, unread: 0, lastSevenDays: 0, lastAt: null })
  }
  return [...map.entries()]
    .map(([key, s]) => ({
      key,
      ...s,
      thesis: s.kind === 'thesis' ? theses?.find((t) => t.id === s.id) ?? null : null,
      panel: s.kind === 'panel' ? (() => { const p = panels?.find((x) => x.id === s.id); return p ? panelRule(p) : null })() : null,
    }))
    .sort((a, b) => b.unread - a.unread || b.total - a.total || (instantOf(b.lastAt ?? '') ?? 0) - (instantOf(a.lastAt ?? '') ?? 0) || a.name.localeCompare(b.name))
}

export type InboxFilter = 'all' | 'unread' | 'thesis' | 'panel'

export function applyFilter(alerts: readonly AlertItem[], filter: InboxFilter, source: string | null, read: ReadonlySet<string>): AlertItem[] {
  return alerts.filter((a) => {
    if (source && sourceKey(a.kind, a.sourceId) !== source) return false
    if (filter === 'unread') return !read.has(a.id)
    if (filter === 'thesis' || filter === 'panel') return a.kind === filter
    return true
  })
}

/** "Today", "Yesterday", the date, or "No date" for undated alerts. */
export function dayLabel(day: string, todayDay: string): string {
  if (day === UNDATED) return 'No date'
  const diff = daysBetween(day, todayDay)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return (day.slice(0, 4) === todayDay.slice(0, 4) ? formatDayMonth(day) : formatFullDay(day)) ?? day
}

export function shortDay(day: string): string {
  return formatDayMonth(day) ?? day
}
