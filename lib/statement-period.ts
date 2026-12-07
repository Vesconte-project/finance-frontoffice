/**
 * Years or quarters for the statement charts (quarterly design exploration, 2026-12-07).
 *
 * PROTOTYPE. Three variants are drawn from this module behind `?qv=a|b|c`; the
 * founder picks one, and the chosen one is rebuilt properly (see the report).
 */
import type { ReportedPoint, StatementRowLike } from './statement-reading'

export type StatementPeriod = 'annual' | 'quarterly'
export type QuarterlyVariant = 'a' | 'b' | 'c'

export function quarterlyVariant(raw: string | string[] | undefined): QuarterlyVariant | null {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === 'a' || value === 'b' || value === 'c' ? value : null
}

export function statementPeriod(raw: string | string[] | undefined): StatementPeriod {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === 'quarterly' ? 'quarterly' : 'annual'
}

/**
 * Years of statements each reader gets. ONE definition, in time: the quarters a
 * plan opens are these years times four, never a separate number.
 *
 * Mirror of finance-backend `app/market_policy.json` `tiers.<tier>.event_years`
 * (anonymous 2, free 5, subscription all), which the backend applies to
 * `/financial-statements` as a `period_end >= today - years` cut in SQL, so a
 * quarterly read is cut by the same date. The real build reads the window from
 * the response instead of copying these numbers here.
 */
export const HISTORY_YEARS = { anonymous: 2, free: 5, subscription: null } as const satisfies Record<string, number | null>
export type HistoryTier = keyof typeof HISTORY_YEARS

export function periodsPerYear(period: StatementPeriod): number {
  return period === 'quarterly' ? 4 : 1
}

/** Periods a tier opens in a view: years × periods per year; null is every period held. */
export function windowPeriods(tier: HistoryTier, period: StatementPeriod): number | null {
  const years = HISTORY_YEARS[tier]
  return years === null ? null : years * periodsPerYear(period)
}

/**
 * The rows of one period type, shaped so the existing annual selectors read
 * them unchanged. PROTOTYPE shortcut: the real build passes the period to each
 * selector instead of relabelling rows.
 */
export function rowsOfPeriod<Row extends StatementRowLike>(rows: readonly Row[], period: StatementPeriod): Row[] {
  if (period === 'annual') return rows.filter((row) => row.periodType === 'annual')
  return rows.filter((row) => row.periodType === 'quarterly' && row.fiscalQuarter).map((row) => ({ ...row, periodType: 'annual' }))
}

export function hasQuarters(rows: readonly StatementRowLike[]): boolean {
  return rows.some((row) => row.periodType === 'quarterly' && row.fiscalQuarter)
}

const yy = (year: number) => `'${String(year).slice(-2)}`

/** "Q3 '26" for a quarter, "2025" for a year. */
export function periodName(point: Pick<ReportedPoint, 'year' | 'quarter'>): string {
  return point.quarter ? `${point.quarter} ${yy(point.year)}` : String(point.year)
}

/** "FY2025" or "Q3 FY2026", for cards and notes. */
export function periodMeta(point: Pick<ReportedPoint, 'year' | 'quarter'>): string {
  return point.quarter ? `${point.quarter} FY${point.year}` : `FY${point.year}`
}

/**
 * Axis names for a series: every year; for quarters, the year once at each Q1
 * (wide "Q1 '25", compact "'25") and the latest quarter named in full.
 */
export function axisNames(points: readonly ReportedPoint[], index: number): { axisLabel: string | null; axisShort: string | null } {
  const point = points[index]
  if (!point.quarter) return { axisLabel: String(point.year), axisShort: yy(point.year) }
  const last = index === points.length - 1
  if (last) return { axisLabel: periodName(point), axisShort: point.quarter }
  return point.quarter === 'Q1' ? { axisLabel: `Q1 ${yy(point.year)}`, axisShort: yy(point.year) } : { axisLabel: null, axisShort: null }
}

/** Quarters the 320-unit compact drawing keeps: three fiscal years. */
export const COMPACT_QUARTERS = 12
