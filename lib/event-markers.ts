/**
 * The events of a company that its pages place on a price: results, dividends and splits,
 * on the Events tab and on the expanded chart. An event is on its own day, with its own
 * title. Nothing is inferred about its effect on the price.
 */
import { eventCategory, eventKind } from './calendar-model'
import { KIND_NAME, readWhen, whenWords, type When, type WhenWords } from './when'
import type { BarDays } from './price-basis'

export type EventMarkerCategory = 'earnings' | 'dividends' | 'company'

export type EventMarker = {
  id: string
  /** The result that it is, for the figures of the same one. */
  resultId: string | null
  /** The day at the place of the event, YYYY-MM-DD. */
  date: string
  category: EventMarkerCategory
  /** What it is, by the name of its kind. */
  what: string
  title: string
  state: When['state']
  /** When it happens, in words. */
  words: WhenWords
  /** The day that it had before, when that one had passed: a light mark stays there. */
  passed: string | null
  /** Of one that is still to come at a known hour: that hour, for how long is left. */
  left: Pick<When, 'state' | 'at' | 'hourIs'> | null
}

export type EventRowLike = {
  domain: string
  eventId: string | null
  eventType: string
  title: string
  occursAt: string | null
  knownAt: string | null
  resultId?: string | null
  kindName?: string
  when?: unknown
  session?: unknown
  plan?: unknown
  dueBy?: unknown
}

/** The name of each kind that these pages have. */
export const EVENT_CATEGORY_LABEL: Record<EventMarkerCategory, string> = {
  earnings: KIND_NAME.results,
  dividends: KIND_NAME.ex_dividend,
  company: KIND_NAME.split,
}

const DAY = /^\d{4}-\d{2}-\d{2}/

/** An event as the pages place it, from what it is and when. */
export function eventMarker(id: string, category: EventMarkerCategory, title: string, when: When, more: { what?: string; resultId?: string | null } = {}): EventMarker {
  const { state, at, hourIs } = when
  return {
    id, resultId: more.resultId ?? null, date: when.day, category, what: more.what ?? EVENT_CATEGORY_LABEL[category], title, state,
    words: whenWords(when, category === 'earnings' ? 'results' : category === 'dividends' ? 'ex_dividend' : 'split'),
    passed: when.plan?.beforePassed ? when.plan.before : null,
    left: state === 'to_come' && at ? { state, at, hourIs } : null,
  }
}

export const resultsTitle = (period: string | null | undefined) => (period ? `Results for ${period}` : 'Results')

/** The title of a row in words: `Earnings 2026Q4 estimated` is about the results of a quarter, and its last word about their figures, not their day. */
function titleOf(category: EventMarkerCategory, raw: string): string {
  const title = raw.replace(/[_\s]+/g, ' ')
  if (category === 'earnings') {
    const said = /^Earnings(?: (.+))?$/.exec(title.replace(/ (estimated|reported|scheduled)$/, ''))
    return said ? resultsTitle(said[1]) : title
  }
  const name = title.replace(/ ex-date$/, '')
  return name[0].toUpperCase() + name.slice(1)
}

/**
 * One for each event of the company, past and to come, by day. The same event told twice is
 * the version that we knew last. Market-wide releases and domains the site does not read are
 * left out.
 */
export function companyEvents(rows: readonly EventRowLike[]): EventMarker[] {
  const latest = new Map<string, EventRowLike>()
  for (const row of rows) {
    if (!row.occursAt || !DAY.test(row.occursAt) || !row.title?.trim()) continue
    const key = row.resultId || row.eventId?.trim() || `${row.domain}:${row.eventType}:${row.title}:${row.occursAt}`
    const current = latest.get(key)
    if (!current || (row.knownAt ?? '') > (current.knownAt ?? '')) latest.set(key, row)
  }
  const events: EventMarker[] = []
  for (const [key, row] of latest) {
    const kind = eventKind(row.domain, row.eventType, row.title), category = kind && eventCategory(kind), title = row.title.trim()
    if (!kind || !category || category === 'macro') continue
    const when = readWhen(row.when, row)
    if (when) events.push(eventMarker(key, category, titleOf(category, title), when, { what: row.kindName, resultId: row.resultId }))
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

/** The next event has a mark of its own only when the list does not have it. Read minutes apart, the two answers can give one result two days: it is still one. */
export const withNext = (events: EventMarker[], next: EventMarker | null): EventMarker[] =>
  (!next || events.some((event) => (next.resultId !== null && event.resultId === next.resultId) || (event.category === next.category && event.date === next.date)) ? events
    : [...events, next].sort((a, b) => a.date.localeCompare(b.date)))

/** Those that happened: what the price chart marks. */
export const buildEventMarkers = (rows: readonly EventRowLike[]): EventMarker[] => companyEvents(rows).filter(({ state }) => state === 'out')

export type EventBar = BarDays & { date: string }

/**
 * Index of the bar an event belongs to: the one that holds its day, or the next one when it
 * fell on a closed day. `null` when it lies outside the bars.
 */
export function markerBarIndex(bars: readonly EventBar[], date: string): number | null {
  const lastOf = (bar: EventBar) => bar.lastDay ?? bar.date
  if (!bars.length || date < (bars[0].firstDay ?? bars[0].date) || date > lastOf(bars[bars.length - 1])) return null
  let low = 0
  let high = bars.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (lastOf(bars[middle]) < date) low = middle + 1
    else high = middle
  }
  return low
}

/**
 * Stack level for each marker so that markers closer than `gap` pixels sit one
 * above the other instead of overlapping. Input order is kept in the output.
 */
export function stackMarkerLevels(xs: readonly number[], gap: number): number[] {
  const order = xs.map((x, index) => ({ x, index })).sort((a, b) => a.x - b.x || a.index - b.index)
  const lastXByLevel: number[] = []
  const levels = new Array<number>(xs.length).fill(0)
  for (const { x, index } of order) {
    let level = 0
    while (level < lastXByLevel.length && x - lastXByLevel[level] < gap) level += 1
    lastXByLevel[level] = x
    levels[index] = level
  }
  return levels
}
