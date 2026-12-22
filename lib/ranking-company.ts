/**
 * The company card of a ranking page: the few facts beside the list, with the way into the
 * company's own page. Every one of them is free on that page already; nothing here says who
 * else is ranked.
 *
 * Pure: `app/api/stocks/[ticker]/card/route.ts` reads the pieces, this shapes them.
 */
import { currencyForTicker, formatCompactMoney, formatMoney } from './currency'
import { formatMonthYearTick, parseDate } from './format-date'
import type { PickReadingKey } from './picks-content'
import { absenceCopy, parseTickerReadings } from './ticker-readings'
import { canonicalTickerStats, tickerMarketCap } from './ticker-page-stats'

export type CompanyStanding =
  | { status: 'ranked'; position: number; universeSize: number; score: number | null }
  /** Why it has no place, in the words the company page uses. */
  | { status: 'absent'; reason: string }

export type RankingCompany = {
  symbol: string
  name: string | null
  price: string | null
  /** The past year of closes, thinned, oldest first; empty when there is no history. */
  line: number[]
  /** The change over `line`, and what it covers: "1Y", or since when for a shorter history. */
  change: { percent: number; span: string } | null
  /** Null when the standings could not be read. */
  standings: Record<PickReadingKey, CompanyStanding> | null
  marketCap: string | null
  trailingPe: string | null
  dividend: { yield: string } | { none: true } | null
}

export type CompanyCardSources = {
  summary: {
    asset?: { currency: string | null } | null
    quote: { name: string | null; price: number | null; marketCapText: string | null } | null
    marketStats: { lastPrice: number | null } | null
    profile?: { marketCap: number | null; trailingPe: number | null } | null
    fundamentalsSummary?: { marketCap: number | null; trailingPe: number | null; currency: string | null } | null
  }
  /** `/v1/tickers/{ticker}/readings` as it came, or null when it failed. */
  readings: unknown
  /** Daily closes, oldest first. */
  history: readonly { date: string; close: number }[]
  dividendYield: string | null
}

/** Enough points for a line a few hundred pixels wide. */
export const CARD_LINE_POINTS = 53
const DAY_MS = 86_400_000
/** A history that starts within two weeks of a year ago covers the year. */
const YEAR_DAYS = 351

/** Evenly spaced points that always keep the first and the last. */
export function thinned<T>(points: readonly T[], most: number): T[] {
  if (points.length <= most) return [...points]
  return Array.from({ length: most }, (_, index) => points[Math.round((index * (points.length - 1)) / (most - 1))]!)
}

function rawScores(readings: unknown): Map<unknown, number> {
  const items = (readings as { readings?: unknown } | null)?.readings
  const scores = new Map<unknown, number>()
  if (!Array.isArray(items)) return scores
  for (const item of items as { reading?: unknown; standing?: { rawScore?: unknown } | null }[]) {
    const score = item?.standing?.rawScore
    if (typeof score === 'number' && Number.isFinite(score)) scores.set(item.reading, Math.round(score))
  }
  return scores
}

function standingsOf(payload: unknown): RankingCompany['standings'] {
  const parsed = parseTickerReadings(payload)
  if (!parsed) return null
  const scores = rawScores(payload)
  return Object.fromEntries(parsed.readings.map((item) => [
    item.reading,
    item.status === 'ranked'
      ? { status: 'ranked', ...item.standing, score: scores.get(item.reading) ?? null }
      : { status: 'absent', reason: absenceCopy(item.absenceReason) },
  ])) as RankingCompany['standings']
}

function changeOver(history: CompanyCardSources['history']): RankingCompany['change'] {
  const first = history[0]
  const last = history.at(-1)
  const from = parseDate(first?.date)
  const to = parseDate(last?.date)
  if (!first || !last || !from || !to || history.length < 2 || first.close <= 0) return null
  const percent = Math.round((last.close / first.close - 1) * 100)
  const days = (to.getTime() - from.getTime()) / DAY_MS
  return { percent, span: days >= YEAR_DAYS ? '1Y' : `since ${formatMonthYearTick(from)}` }
}

export function rankingCompany(symbol: string, { summary, readings, history, dividendYield }: CompanyCardSources): RankingCompany {
  const closes = history.filter((point) => Number.isFinite(point.close))
  const currency = summary.asset?.currency ?? summary.fundamentalsSummary?.currency ?? currencyForTicker(symbol)
  const standings = standingsOf(readings)
  const { trailingPe } = canonicalTickerStats({
    snapshotProfileMarketCap: null,
    fundamentalsMarketCap: null,
    quoteMarketCapText: null,
    fundamentalsTrailingPe: summary.fundamentalsSummary?.trailingPe,
    profileTrailingPe: summary.profile?.trailingPe,
    marketStatsVolume: null,
  })
  const paysNone = (readings as { readings?: { reading?: unknown; absenceReason?: unknown }[] } | null)?.readings
    ?.some?.((item) => item?.reading === 'income' && item.absenceReason === 'pays_no_dividend')
  return {
    symbol,
    name: summary.quote?.name?.trim() || null,
    price: formatMoney(summary.quote?.price ?? summary.marketStats?.lastPrice, currency),
    line: thinned(closes, CARD_LINE_POINTS).map((point) => point.close),
    change: changeOver(closes),
    standings,
    marketCap: formatCompactMoney(tickerMarketCap(summary), currency),
    trailingPe: trailingPe === null ? null : trailingPe.toFixed(1),
    dividend: standings && paysNone ? { none: true } : dividendYield ? { yield: dividendYield } : null,
  }
}
