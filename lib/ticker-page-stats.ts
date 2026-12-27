import { amountCurrency } from './statement-reading'

export type CanonicalTickerStatInputs = {
  snapshotProfileMarketCap: number | null | undefined
  fundamentalsMarketCap: number | null | undefined
  quoteMarketCapText: string | null | undefined
  fundamentalsTrailingPe: number | null | undefined
  profileTrailingPe: number | null | undefined
  marketStatsVolume: number | null | undefined
}

function finiteNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Select only snapshot/PIT-safe ticker-summary fields for overview cards. Do
 * not substitute latest metadata or fuzzy latest-fundamental matching here:
 * P/E must be canonical or render as —.
 */
export function canonicalTickerStats(input: CanonicalTickerStatInputs) {
  return {
    marketCap: finiteNumber(input.snapshotProfileMarketCap) ?? finiteNumber(input.fundamentalsMarketCap),
    marketCapText: input.quoteMarketCapText ?? null,
    trailingPe: finiteNumber(input.fundamentalsTrailingPe) ?? finiteNumber(input.profileTrailingPe),
    volume: finiteNumber(input.marketStatsVolume),
  }
}

/** The quote's market cap: a plain number sent as text ("4980000000000"). Null when it is not one. */
export function marketCapFromText(value: string | null): number | null {
  return value?.trim() ? finiteNumber(Number(value)) : null
}

/** The currency of the market cap: its own row's, never the listing's, which can be a part of it (pence). */
export function marketCapCurrency(summary: Parameters<typeof amountCurrency>[0]): string | null {
  return amountCurrency(summary, /^market\s+cap/i)
}

/**
 * The market cap every tab shows (Spec PRD-78, "Os mesmos números em todas as
 * tabs"): the snapshot's figure, else the quote's, as the Overview reads it.
 */
export function tickerMarketCap(summary: {
  profile?: { marketCap?: number | null } | null
  fundamentalsSummary?: { marketCap?: number | null } | null
  quote?: { marketCapText?: string | null } | null
}): number | null {
  const stats = canonicalTickerStats({
    snapshotProfileMarketCap: summary.profile?.marketCap,
    fundamentalsMarketCap: summary.fundamentalsSummary?.marketCap,
    quoteMarketCapText: summary.quote?.marketCapText,
    fundamentalsTrailingPe: null,
    profileTrailingPe: null,
    marketStatsVolume: null,
  })
  return stats.marketCap ?? marketCapFromText(stats.marketCapText)
}
