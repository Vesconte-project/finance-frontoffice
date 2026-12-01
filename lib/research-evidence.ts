import type { StockResearchData } from '@/lib/stock-research'

export type CurrentResearchSnapshot = {
  marketCap: number | null
  sharesOutstanding: number | null
  currency: string
  reportingPeriod: string | null
  trailingPe: number | null
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_')
}

export function currentResearchSnapshot(data: StockResearchData): CurrentResearchSnapshot {
  const fundamentals = data.summary.fundamentalsSummary
  const sharesRow = data.summary.latestFundamentals.find((row) => {
    const key = normalize(`${row.metric} ${row.metricLabel}`)
    return key.includes('shares_outstanding') || key.includes('shares') && key.includes('outstanding')
  })

  return {
    marketCap: fundamentals?.marketCap ?? null,
    sharesOutstanding: sharesRow?.valueNumber ?? null,
    currency: fundamentals?.currency || data.currency,
    reportingPeriod: fundamentals?.periodEnd ?? null,
    trailingPe: fundamentals?.trailingPe ?? null,
  }
}
