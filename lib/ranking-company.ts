/**
 * The company card of a ranking page: the few facts beside the list, with the way into the
 * company's own page. Every one of them is free on that page already: a place in each ranking,
 * never the score behind it, which only a reader of the ranking receives with its rows.
 *
 * Pure: `app/api/stocks/[ticker]/card/route.ts` reads the pieces, this shapes them.
 */
import { formatCompactMoney, formatMoney, priceLabel } from './currency'
import { NO_DIVIDEND, dividendText } from './dividend'
import { formatMonthYearTick, parseDate } from './format-date'
import { calendarDay, lifecycleView, listingMark, type Lifecycle, type ListingMark } from './listing-lifecycle'
import type { PickReadingKey } from './picks-content'
import { absenceCopy, parseTickerReadings } from './ticker-readings'
import { canonicalTickerStats, marketCapCurrency, tickerMarketCap } from './ticker-page-stats'

export type CompanyStanding =
  | { status: 'ranked'; position: number; universeSize: number }
  /** Why it has no place, in the words the company page uses. */
  | { status: 'absent'; reason: string }

/** A price and its past year, for a row or a card. */
export type CompanyYear = {
  price: string | null
  /** A listing that is paused or not tracked any more: it has no price of today and no year up to it. */
  listingMark: ListingMark | null
  /** The past year of closes, thinned, oldest first; empty with no history, null when it could not be read. */
  line: number[] | null
  /** The change over `line`, and what it covers: "1Y", or since when for a shorter history. */
  change: { percent: number; span: string } | null
}

export type RankingCompany = CompanyYear & {
  symbol: string
  name: string | null
  /** Null when the standings could not be read. */
  standings: Record<PickReadingKey, CompanyStanding> | null
  marketCap: string | null
  trailingPe: string | null
  /** The yield, or that there was none in the last year. Null when it is not known. */
  dividend: string | null
}

/** False when a piece failed to load, so the answer is not one to keep. */
export function companyIsWhole(company: RankingCompany): boolean {
  return company.standings !== null && company.line !== null
}

export type CompanyCardSources = {
  summary: Partial<Lifecycle> & {
    asset?: { currency: string | null } | null
    quote: { name: string | null; price: number | null; marketCapText: string | null } | null
    marketStats: { lastPrice: number | null } | null
    profile?: { marketCap: number | null; trailingPe: number | null; dividendYield?: number | null } | null
    fundamentalsSummary?: { marketCap: number | null; trailingPe: number | null; currency: string | null } | null
    coverage?: { lastPriceDate: string | null } | null
  }
  /** `/v1/tickers/{ticker}/readings` as it came, or null when it failed. */
  readings: unknown
  /** Daily closes, oldest first, or null when the read failed. */
  history: readonly { date: string; close: number }[] | null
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

function standingsOf(payload: unknown): RankingCompany['standings'] {
  const parsed = parseTickerReadings(payload)
  if (!parsed) return null
  return Object.fromEntries(parsed.readings.map((item) => [
    item.reading,
    item.status === 'ranked'
      ? { status: 'ranked', position: item.standing.position, universeSize: item.standing.universeSize }
      : { status: 'absent', reason: absenceCopy(item.absenceReason) },
  ])) as RankingCompany['standings']
}

function changeOver(history: NonNullable<CompanyCardSources['history']>): RankingCompany['change'] {
  const first = history[0]
  const last = history.at(-1)
  const from = parseDate(first?.date)
  const to = parseDate(last?.date)
  if (!first || !last || !from || !to || history.length < 2 || first.close <= 0) return null
  const percent = Math.round((last.close / first.close - 1) * 100)
  const days = (to.getTime() - from.getTime()) / DAY_MS
  return { percent, span: days >= YEAR_DAYS ? '1Y' : `since ${formatMonthYearTick(from)}` }
}

export function companyYear(symbol: string, { summary, history }: Pick<CompanyCardSources, 'summary' | 'history'>): CompanyYear {
  // The rule of the company page's header: without a listing known to be current, no figure is shown as today's.
  const lifecycle = lifecycleView(summary)
  if (lifecycle.state !== 'available') {
    return { price: null, listingMark: listingMark(lifecycle, calendarDay(summary.coverage?.lastPriceDate)), line: [], change: null }
  }
  const closes = history?.filter((point) => Number.isFinite(point.close))
  return {
    price: formatMoney(summary.quote?.price ?? summary.marketStats?.lastPrice, priceLabel(symbol, summary.asset?.currency)),
    listingMark: null,
    line: closes ? thinned(closes, CARD_LINE_POINTS).map((point) => point.close) : null,
    change: closes ? changeOver(closes) : null,
  }
}

export function rankingCompany(symbol: string, { summary, readings, history }: CompanyCardSources): RankingCompany {
  const standings = standingsOf(readings)
  const dividendYield = summary.profile?.dividendYield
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
    ...companyYear(symbol, { summary, history }),
    symbol,
    name: summary.quote?.name?.trim() || null,
    standings,
    marketCap: formatCompactMoney(tickerMarketCap(summary), marketCapCurrency(summary)),
    trailingPe: trailingPe === null ? null : trailingPe.toFixed(1),
    // The figure decides. The reading speaks only for a company whose yield is not known.
    dividend: typeof dividendYield === 'number' && Number.isFinite(dividendYield) ? dividendText(dividendYield, (value) => `${value.toFixed(2)}%`) : standings && paysNone ? NO_DIVIDEND : null,
  }
}
