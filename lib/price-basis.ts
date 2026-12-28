/** The chart contract is explicit: unknown/raw series never enter an adjusted chart. */
export const ADJUSTED_PRICE_LABEL = 'Adjusted for splits and dividends'
export const ADJUSTED_CHART_VERSION = 'adjusted-fx-v4'
/** The first and the last session in a bar: the same day in a daily one, and several in the one of a week, whose `date` is the first. */
export type BarDays = { firstDay?: string; lastDay?: string }
export type AdjustedHistoryPoint = BarDays & { date: string; close: number; price_basis: 'adjusted' }

/** Those days as the answer has them. An answer from before them says only the date of the bar. */
export function barDays(row: { firstDay?: unknown; lastDay?: unknown }): BarDays {
  return typeof row.firstDay === 'string' && typeof row.lastDay === 'string' ? { firstDay: row.firstDay, lastDay: row.lastDay } : {}
}

export function normalizeAdjustedHistory(payload: unknown): AdjustedHistoryPoint[] {
  if (!Array.isArray(payload)) throw new Error('adjusted_history_unavailable')
  if (payload.some(row => !row || row.price_basis !== 'adjusted' || typeof row.date !== 'string'
    || typeof row.close !== 'number' || !Number.isFinite(row.close) || row.close <= 0)) {
    throw new Error('adjusted_price_input_invalid')
  }
  return payload.map(row => ({ date: row.date, close: row.close, price_basis: 'adjusted', ...barDays(row) }))
}

export type ChartOverlay = {
  key: string
  price_basis: 'adjusted'
  unit: 'price' | 'index_0_100'
  points: Array<{ price_basis: 'adjusted'; date: string; value: number | null; upper?: number | null; lower?: number | null }>
}
export type TechnicalChartPayload = {
  price_basis: 'adjusted'
  availability_status: 'ready' | 'stale'
  unavailable_reason: string | null
  series: ChartOverlay[]
}
export function readyAdjustedOverlays(payload: TechnicalChartPayload | null, bars: readonly { price_basis?: string }[]): ChartOverlay[] {
  if (!payload || payload.price_basis !== 'adjusted' || payload.availability_status !== 'ready'
    || payload.unavailable_reason || !bars.length || bars.some(bar => bar.price_basis !== 'adjusted')
    || !Array.isArray(payload.series) || payload.series.some(series => !series || series.price_basis !== 'adjusted'
      || typeof series.key !== 'string' || !['price', 'index_0_100'].includes(series.unit)
      || !Array.isArray(series.points) || series.points.some(point => !point || point.price_basis !== 'adjusted' || typeof point.date !== 'string'
        || [point.value, point.upper, point.lower].some(value => value !== null && value !== undefined && (typeof value !== 'number' || !Number.isFinite(value)))))) return []
  return payload.series
}
