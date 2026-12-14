/**
 * Years or quarters for the Fundamentals charts (docs/design/quarterly-view-spec.md).
 *
 * The page's period lives in the address: `?period=quarters`, no parameter for years.
 * The plan's history window is one definition in time (`HISTORY_YEARS`); quarters are
 * cut by the same date. Kept free of imports with effects so it can be unit tested.
 */
import type { ReportedPoint } from './statement-reading'

export type StatementPeriod = 'annual' | 'quarterly'

/** The `period` search parameter's value for quarters; years carry no parameter. */
export const QUARTERS_PARAM = 'quarters'

export function statementPeriod(raw: string | string[] | undefined): StatementPeriod {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === QUARTERS_PARAM ? 'quarterly' : 'annual'
}

/**
 * Years of statements each reader gets. ONE definition, in time: the quarters a plan
 * opens are these years times four, never a separate number.
 *
 * Mirror of finance-backend `app/market_policy.json` `tiers.<tier>.event_years`
 * (anonymous 2, free 5, subscription all), which the backend applies to
 * `/financial-statements` and `/corporate-actions` as a `period_end >= today - years` cut.
 * Since finance-backend 84ddf72 each response says where its cut is (`historyWindow`,
 * README "Plan History Window"); this definition is the fallback when it is absent, and
 * still names the next plan's years in the prompts.
 */
export const HISTORY_YEARS = { anonymous: 2, free: 5, subscription: null } as const satisfies Record<string, number | null>
export type HistoryTier = keyof typeof HISTORY_YEARS

/** The reader's history tier, as the backend picks it: Pro is the subscription tier. */
export function historyTier(viewer: { isSignedIn: boolean; isPro: boolean }): HistoryTier {
  if (viewer.isPro) return 'subscription'
  return viewer.isSignedIn ? 'free' : 'anonymous'
}

export function periodsPerYear(period: StatementPeriod): number {
  return period === 'quarterly' ? 4 : 1
}

/** Periods a tier opens in a view: years × periods per year; null is every period held. */
export function windowPeriods(tier: HistoryTier, period: StatementPeriod): number | null {
  const years = HISTORY_YEARS[tier]
  return years === null ? null : years * periodsPerYear(period)
}

/** The first day the tier's window opens, `today` less its years (29 Feb falls back to 28). */
export function windowStart(tier: HistoryTier, today: string): string | null {
  const years = HISTORY_YEARS[tier]
  if (years === null) return null
  const [year, month, day] = today.slice(0, 10).split('-').map(Number)
  const start = new Date(Date.UTC(year - years, month - 1, day))
  if (start.getUTCMonth() !== month - 1) start.setUTCDate(0)
  return start.toISOString().slice(0, 10)
}

/**
 * The backend's statement of its plan cut on one read (`historyWindow`): the tier it served,
 * its years and first date served (null when unlimited), and whether the store holds any row
 * dated before that date for the same filters. Null for internal callers or a failed probe.
 */
export type HistoryWindow = { tier: HistoryTier | null; years: number | null; since: string | null; earlierPeriodsExist: boolean }

/** A served `historyWindow`, checked; null when absent, null or malformed (the date rule then applies). */
export function parseHistoryWindow(raw: unknown): HistoryWindow | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const value = raw as Record<string, unknown>
  if (typeof value.earlierPeriodsExist !== 'boolean') return null
  const tier = typeof value.tier === 'string' && value.tier in HISTORY_YEARS ? value.tier as HistoryTier : null
  const years = typeof value.years === 'number' && Number.isFinite(value.years) && value.years > 0 ? value.years : null
  const since = typeof value.since === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value.since) ? value.since.slice(0, 10) : null
  return { tier, years, since, earlierPeriodsExist: value.earlierPeriodsExist }
}

/**
 * The rows a page may draw from one statement read under the reader's plan (ENG-404): the rows
 * it received, never fewer and never more. With a served `historyWindow` that names a first date,
 * a row dated before it is dropped, so the browser never gets a period the plan holds back even
 * from a backend that did not cut. Without one the rows stay as received: the backend cut them.
 * Nothing here counts the held periods or reads the response's `count`.
 */
export function withinHistoryWindow<T extends { periodEnd: string }>(rows: readonly T[], served: HistoryWindow | null): T[] {
  const since = served && served.tier !== 'subscription' && served.years !== null ? served.since : null
  return since ? rows.filter((row) => row.periodEnd.slice(0, 10) >= since) : [...rows]
}

/**
 * A period's span plus slack: a first period ending this close to the window start was cut by
 * it (a quarter for quarters, a year for years).
 */
const CUT_SLACK_DAYS: Record<StatementPeriod, number> = { quarterly: 100, annual: 380 }

/**
 * Made-up periods to draw before the first real one when the plan cut this series, else 0.
 *
 * With a served `historyWindow`, the backend says where its cut is and whether earlier rows
 * exist: no earlier rows, no lock. Without one (older backend, internal read, failed probe) the
 * cut is taken from `HISTORY_YEARS` at today's date. Either way the series' own first period
 * must end within a period's span of the cut: a series that starts later (a company that began
 * paying dividends recently) had nothing withheld.
 *
 * The count comes from the plan windows only (founder exception, 2026-12-07): signed out, the
 * periods a free account adds; a free account, one more free window. Never the real history.
 */
export function lockedPeriods(tier: HistoryTier, period: StatementPeriod, firstPeriodEnd: string | undefined, today: string, served?: HistoryWindow | null): number {
  let start: string | null
  let years: number | null
  let reader = tier
  if (served) {
    if (!served.earlierPeriodsExist || served.years === null || !served.since) return 0
    start = served.since
    years = served.years
    reader = served.tier ?? tier
  } else {
    start = windowStart(tier, today)
    years = HISTORY_YEARS[tier]
  }
  if (start === null || years === null || !firstPeriodEnd || reader === 'subscription') return 0
  const gap = (Date.parse(`${firstPeriodEnd.slice(0, 10)}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
  if (!Number.isFinite(gap) || gap < -CUT_SLACK_DAYS.quarterly || gap > CUT_SLACK_DAYS[period]) return 0
  const per = periodsPerYear(period)
  const free = HISTORY_YEARS.free
  return reader === 'anonymous' && free > years ? (free - years) * per : years * per
}

/** True when the plan cut this series' history for the reader (same rule as the lock). */
export function historyCut(tier: HistoryTier, period: StatementPeriod, firstPeriodEnd: string | undefined, today: string, served?: HistoryWindow | null): boolean {
  return lockedPeriods(tier, period, firstPeriodEnd, today, served) > 0
}

const yy = (year: number) => `'${String(year).slice(-2)}`

/** "Q3 '26" for a quarter, "2025" for a year. */
export function periodName(point: Pick<ReportedPoint, 'year' | 'quarter'>): string {
  return point.quarter ? `${point.quarter} ${yy(point.year)}` : String(point.year)
}

/** How a worked-out quarter was derived, in words (feature-store `dataQualityFlags.derived`). */
export const DERIVED_WORDS: Record<string, string> = {
  annual_minus_q1_q2_q3: 'the year less Q1 to Q3',
  ytd_q2_minus_q1: 'first half less Q1',
  ytd_q3_minus_ytd_q2: 'nine months less first half',
}

/** The words for a derived quarter's method; an unknown method still reads as worked out. */
export function derivedWords(method: string | undefined): string | null {
  if (!method) return null
  return DERIVED_WORDS[method] ?? 'from reported totals'
}

/**
 * Free cash flow and dividends mark only a Q4 worked out from the year (spec, section 5):
 * their Q2 and Q3 come from year-to-date subtraction of two filed figures, and marking those
 * would hatch nearly every cash-flow bar.
 */
export function onlyYearDerived<T extends { derived?: string }>(points: readonly T[]): T[] {
  return points.map((point) => (point.derived && point.derived !== 'annual_minus_q1_q2_q3' ? { ...point, derived: undefined } : point))
}

/** A reported (or worked-out) quarter, as the charts draw it. */
export type QuarterPoint = { periodEnd: string; year: number; quarter: string; value: number; derived?: string }
/** A fiscal year for the split bars: its reported total and, when complete, its four quarters. */
export type YearRow = { year: number; total: number | null; quarters: QuarterPoint[] }

export function quarterPoints(points: readonly ReportedPoint[]): QuarterPoint[] {
  return points.flatMap((point) => (point.quarter ? [{
    periodEnd: point.periodEnd, year: point.year, quarter: point.quarter, value: point.value,
    ...(point.derived ? { derived: point.derived } : {}),
  }] : []))
}

/**
 * Years for the split bars. A year is split only when its four quarters are there and add up to
 * the reported year (within 1%); otherwise it is drawn whole. A year after the last reported one
 * shows only the quarters it has so far, never a total.
 */
export function yearRows(annual: readonly ReportedPoint[], quarters: readonly QuarterPoint[]): YearRow[] {
  const years = [...new Set([...annual.map((p) => p.year), ...quarters.map((p) => p.year)])].sort((a, b) => a - b)
  const latestAnnual = annual.at(-1)?.year ?? -Infinity
  return years.flatMap((year): YearRow[] => {
    const total = annual.find((p) => p.year === year) ?? null
    const own = quarters.filter((p) => p.year === year)
    if (total) {
      const sum = own.reduce((acc, p) => acc + p.value, 0)
      const complete = own.length === 4 && Math.abs(sum - total.value) <= Math.max(1, Math.abs(total.value) * 0.01)
      return [{ year, total: total.value, quarters: complete ? own : [] }]
    }
    return year > latestAnnual && own.length > 0 && own.length < 4 ? [{ year, total: null, quarters: own }] : []
  })
}

/**
 * Change on the same quarter a year earlier, from two served amounts; null when that quarter is
 * not there or its amount is zero or below (no meaningful change).
 */
export function quarterChange(points: readonly Pick<QuarterPoint, 'year' | 'quarter' | 'value'>[], point: Pick<QuarterPoint, 'year' | 'quarter' | 'value'>): number | null {
  const before = points.find((p) => p.year === point.year - 1 && p.quarter === point.quarter)
  return before && before.value > 0 ? point.value / before.value - 1 : null
}

/** A slot in the Quarters window: a served quarter, or a gap where a quarter is missing. */
export type QuarterSlot = { periodEnd: string; year: number; quarter: string; point: QuarterPoint | null }

/** The served quarters in order, with a gap slot for each quarter missing between two of them. */
export function quarterSlots(points: readonly QuarterPoint[]): QuarterSlot[] {
  const slots: QuarterSlot[] = []
  for (const point of points) {
    const prev = slots.at(-1)
    if (prev) {
      let year = prev.year
      let q = Number(prev.quarter.slice(1))
      const target = point.year * 4 + Number(point.quarter.slice(1))
      // At most 40 missing quarters are drawn as gaps; a longer break is not a gap but a new record.
      for (let guard = 0; guard < 40; guard += 1) {
        q += 1
        if (q > 4) { q = 1; year += 1 }
        if (year * 4 + q >= target) break
        slots.push({ periodEnd: `missing-${year}-Q${q}`, year, quarter: `Q${q}`, point: null })
      }
    }
    slots.push({ periodEnd: point.periodEnd, year: point.year, quarter: point.quarter, point })
  }
  return slots
}

/** Axis names in the Quarters window: the year once at each Q1 (wide "Q1 '25", compact "'25") and the last quarter in full. */
export function quarterAxis(point: Pick<QuarterPoint, 'quarter' | 'year'>, wide: boolean, last: boolean, fromLast: number): string | null {
  if (last) return `${point.quarter} ${yy(point.year)}`
  // No year mark within two slots of the last quarter's name.
  if (point.quarter !== 'Q1' || fromLast <= 2) return null
  return wide ? `Q1 ${yy(point.year)}` : yy(point.year)
}

/**
 * The window's first and last index for an end position, over `fake` made-up periods followed
 * by `real` periods. At least `minReal` real periods stay in view (spec, section 3: 4 of 8 on
 * phones), so the window never moves wholly into the locked stretch.
 */
export function windowRange(fake: number, real: number, span: number, end: number, minReal = 1): { start: number; end: number; span: number } {
  const total = fake + real
  const shown = Math.min(total, span)
  const lowest = Math.max(shown - 1, Math.min(total - 1, fake + Math.min(minReal, real) - 1))
  const clamped = Math.min(total - 1, Math.max(lowest, end))
  return { start: clamped - shown + 1, end: clamped, span: shown }
}

/**
 * Made-up heights (0.35–0.8) for the locked part of the window, from a fixed seed (founder
 * exception, 2026-12-07): the same for every reader and company, built in the browser, with no
 * value, date or count of the real history.
 */
export function lockedPreviewHeights(count: number): number[] {
  let state = 0x9e3779b9
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  return Array.from({ length: count }, () => 0.35 + next() * 0.45)
}
