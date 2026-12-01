import { SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '../../lib/scorecard-types'

/**
 * What the watchlist views read from a watched company: its five dimension
 * scores and how much of them arrived. Structural, so the views and their tests
 * share it without the server-only workspace loader.
 */
export type ViewCompany = {
  ticker: string
  name: string | null
  state: 'scored' | 'building' | 'not_scored' | 'unavailable'
  scorecard: {
    asOf: string | null
    axes: ReadonlyArray<{ key: ScorecardAxisKey; score: number | null; available: boolean; hint?: string | null }>
  } | null
}

export type SortKey = 'list' | ScorecardAxisKey

export const SORT_OPTIONS: readonly SortKey[] = ['list', ...SCORECARD_AXIS_ORDER]

export const SORT_DETAILS: Record<SortKey, { label: string; title?: string }> = {
  list: { label: 'List', title: 'Your order' },
  value: { label: 'Value' },
  potential: { label: 'Potential' },
  health: { label: 'Health' },
  income: { label: 'Income' },
  momentum: { label: 'Momentum' },
}

/** A dimension's score for a company, 0–100, or null when it has none. */
export function axisScore(company: ViewCompany, key: ScorecardAxisKey): number | null {
  if (company.state !== 'scored') return null
  const axis = company.scorecard?.axes.find((item) => item.key === key)
  if (!axis || !axis.available || axis.score === null || !Number.isFinite(axis.score)) return null
  return Math.max(0, Math.min(100, axis.score))
}

/** Why a dimension has no score, when the scorecard says. */
export function axisHint(company: ViewCompany, key: ScorecardAxisKey): string | null {
  return company.scorecard?.axes.find((item) => item.key === key)?.hint ?? null
}

/** Highest score first; companies without that score keep list order at the end. */
export function sortCompanies<T extends ViewCompany>(companies: readonly T[], key: SortKey): T[] {
  if (key === 'list') return [...companies]
  return companies
    .map((company, index) => ({ company, index, score: axisScore(company, key) }))
    .sort((a, b) => {
      if (a.score === null || b.score === null) return a.score === b.score ? a.index - b.index : a.score === null ? 1 : -1
      return b.score - a.score || a.index - b.index
    })
    .map((item) => item.company)
}

export type DimensionPoint = { ticker: string; score: number }

export type DimensionSummary = {
  key: ScorecardAxisKey
  /** Scored companies, highest first (list order breaks ties). */
  points: DimensionPoint[]
  /** Every company on the list, scored or not: the coverage denominator. */
  total: number
  low: DimensionPoint | null
  high: DimensionPoint | null
  median: number | null
}

/** One dimension across the whole list: who has a score, the range and the middle. */
export function summarizeDimension(companies: readonly ViewCompany[], key: ScorecardAxisKey): DimensionSummary {
  const points = sortCompanies(companies, key)
    .map((company) => ({ ticker: company.ticker, score: axisScore(company, key) }))
    .filter((point): point is DimensionPoint => point.score !== null)
  const scores = points.map((point) => point.score).sort((a, b) => a - b)
  const middle = Math.floor(scores.length / 2)
  const median = scores.length === 0 ? null : scores.length % 2 ? scores[middle] : (scores[middle - 1] + scores[middle]) / 2
  return {
    key,
    points,
    total: companies.length,
    high: points[0] ?? null,
    // The lowest score; among equals, the one earliest in the list.
    low: points.length ? points.filter((point) => point.score === points[points.length - 1].score)[0] : null,
    median,
  }
}

/** A company's place on one dimension: 1 for the highest; equal scores share a place. */
export function rankOf(summary: DimensionSummary, ticker: string): number | null {
  const point = summary.points.find((item) => item.ticker === ticker)
  if (!point) return null
  return 1 + summary.points.filter((item) => item.score > point.score).length
}

export function ordinal(value: number): string {
  const tens = value % 100
  if (tens >= 11 && tens <= 13) return `${value}th`
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[value % 10] ?? 'th'
  return `${value}${suffix}`
}

/** A company's place on one dimension among the companies scored there: "3rd of 11". */
export function placeText(summary: DimensionSummary, ticker: string): string | null {
  const rank = rankOf(summary, ticker)
  return rank === null ? null : `${ordinal(rank)} of ${summary.points.length}`
}
