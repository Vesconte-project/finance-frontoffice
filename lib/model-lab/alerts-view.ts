import type { AlertItem, AlertTone, PanelSummary, ThesisSummary } from './contract'

/**
 * What the alerts inbox draws, computed from the alerts the API returns and the
 * reader's own theses and panels. Nothing here is estimated: counts are counts of
 * alerts, and a panel's agreement needed and weekly limit are its current rule.
 */

export const PULSE_DAYS = 30
const DAY = 86_400_000

/** The UTC calendar day of an ISO time, `YYYY-MM-DD`. */
export function dayOf(iso: string): string {
  return iso.slice(0, 10)
}

export function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY)
}

export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
}

export type PulseMark = Readonly<{ id: string; tone: AlertTone; read: boolean }>
export type PulseDay = Readonly<{ day: string; marks: readonly PulseMark[] }>

/** One entry per day of the window, oldest first, ending today. */
export function pulse(alerts: readonly AlertItem[], todayDay: string, days = PULSE_DAYS): PulseDay[] {
  const first = shiftDay(todayDay, -(days - 1))
  const out: PulseDay[] = Array.from({ length: days }, (_, i) => ({ day: shiftDay(first, i), marks: [] }))
  for (const a of [...alerts].sort((x, y) => x.at.localeCompare(y.at))) {
    const index = daysBetween(first, dayOf(a.at))
    if (index < 0 || index >= days) continue
    ;(out[index].marks as PulseMark[]).push({ id: a.id, tone: a.tone, read: a.read })
  }
  return out
}

export type ToneCounts = Readonly<Record<AlertTone, number>>

export function toneCounts(alerts: readonly AlertItem[]): ToneCounts {
  const counts = { ok: 0, warn: 0, bad: 0 }
  for (const a of alerts) counts[a.tone] += 1
  return counts
}

export function withinDays(alerts: readonly AlertItem[], todayDay: string, days = PULSE_DAYS): AlertItem[] {
  return alerts.filter((a) => {
    const age = daysBetween(dayOf(a.at), todayDay)
    return age >= 0 && age < days
  })
}

export type DayGroup = Readonly<{ day: string; items: readonly AlertItem[] }>

/** Newest day first, newest alert first within a day. */
export function byDay(alerts: readonly AlertItem[]): DayGroup[] {
  const map = new Map<string, AlertItem[]>()
  for (const a of [...alerts].sort((x, y) => y.at.localeCompare(x.at))) {
    const day = dayOf(a.at)
    map.set(day, [...(map.get(day) ?? []), a])
  }
  return [...map.entries()].map(([day, items]) => ({ day, items }))
}

export type PanelRule = Readonly<{ needed: number; of: number; weeklyCap: number; quietDays: number; holdDays: number; status: PanelSummary['status'] }>

export type AlertSource = Readonly<{
  key: string
  kind: AlertItem['kind']
  id: string
  name: string
  total: number
  unread: number
  /** Alerts in the last seven days, against a panel's weekly limit. */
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
    const age = daysBetween(dayOf(a.at), todayDay)
    if (age >= 0 && age < 7) entry.lastSevenDays += 1
    if (!entry.lastAt || a.at > entry.lastAt) entry.lastAt = a.at
    map.set(key, entry)
  }
  for (const t of theses ?? []) {
    const key = sourceKey('thesis', t.id)
    if (!map.has(key) && t.status === 'watching') map.set(key, { kind: 'thesis', id: t.id, name: t.statement, total: 0, unread: 0, lastSevenDays: 0, lastAt: null })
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
    .sort((a, b) => b.unread - a.unread || b.total - a.total || (b.lastAt ?? '').localeCompare(a.lastAt ?? '') || a.name.localeCompare(b.name))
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

/** "Today", "Yesterday", or the date. */
export function dayLabel(day: string, todayDay: string): string {
  const diff = daysBetween(day, todayDay)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...(day.slice(0, 4) === todayDay.slice(0, 4) ? {} : { year: 'numeric' }) })
}

export function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** The UTC time of day, `07:00`. */
export function timeOf(iso: string): string {
  return iso.slice(11, 16)
}
