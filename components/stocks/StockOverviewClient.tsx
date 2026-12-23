'use client'

import { browserRead } from '@/lib/read-client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import { ChartCandlestick, ChartLine, Maximize2 } from 'lucide-react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import TemporalLineChart, { type TemporalLinePoint } from '@/components/charts/TemporalLineChart'
import { ADJUSTED_PRICE_LABEL, ADJUSTED_CHART_VERSION } from '@/lib/price-basis'
import { barsForRange, chartCurrencySeries } from '@/lib/expanded-chart'
import { canExpandHistory, conversionNotice, fullHistoryState, longRangeNotice, technicalBaseNotice, type ConversionState } from '@/lib/stock-history-state'
import type { MarketResolution, OhlcLoadResult } from '@/lib/ohlc-data'
import type { OhlcPoint } from '@/lib/finance'
import type { Scorecard } from '@/lib/scorecard-types'
import {
  buildTechnicalSummary,
  distanceFromAverage,
  type TechnicalAction,
  type TechnicalGaugeData,
  gaugeVotes,
  type TechnicalTimeframe,
} from '@/lib/technicalSignals'
import type { ScorecardAxis } from '@/lib/scorecard-types'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import MiniBars from '@/components/stocks/research/MiniBars'
import { formatCompactMoney } from '@/lib/currency'
import {
  currencyDecomposition,
  DISPLAY_CURRENCY_PARAM,
  isoCurrency,
  parseConvertedCloses,
  type ConvertedClose,
} from '@/lib/display-currency'
import { shortYear, type ReportedPoint } from '@/lib/statement-reading'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { hasUsableMaterializedScorecard } from '@/lib/ticker-page-scorecard'
import { cn } from '@/lib/utils'
import styles from './StockOverviewClient.module.css'
import expandedChartStyles from './ExpandedChart.module.css'
import ScorecardDisc from './ScorecardDisc'
import CurrencyStory from './CurrencyStory'
import { SIGNALS_PUBLISHED } from '@/lib/signals-publication'
import StatePrompt from '@/components/ui/StatePrompt'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import { formatDay as formatCurrentYearDay, formatFullDay } from '@/lib/format-date'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { dailyYearIsWholeHistory, rangesForHistory, shortHistoryStart } from '@/lib/listing-lifecycle'

// The expanded chart's code loads only when a reader opens it.
const ExpandedChartDialog = dynamic(() => import('./ExpandedChartDialog'), { ssr: false })

type ChartTimeframe = '1D' | '5D' | '1M' | '3M' | 'YTD' | '1Y' | '5Y' | '10Y' | 'ALL'
type HistoricalChartState = 'loaded' | 'empty' | 'error'

type OverviewStat = {
  label: string
  value: string
}

type OverviewRelatedAsset = {
  symbol: string
  name: string | null
  changePercent: number | null
  strength: number | null
}

/** A latest reported figure and the date it refers to. */
type OverviewFigure = {
  currency?: string | null
  value: number
  asOf: string | null
}

type OverviewHolding = {
  symbol: string
  name: string
  weightPercent: number | null
}

type OverviewSectorWeight = {
  sector: string
  weightPercent: number | null
}

type OverviewEarnings = {
  date: string | null
  time: string | null
  fiscalPeriod: string | null
}

type StockOverviewClientProps = {
  ticker: string
  currency: string
  /** From the registry's instrument type (Spec "Instrument type as the single source V1"). */
  isFund: boolean
  /** The first paint's chart state, from the last year. */
  historicalChartState: HistoricalChartState
  /**
   * The complete history, streamed (ENG-272): it walks its pages one after another, so the page
   * renders with the last year and upgrades the chart and the technical read when it arrives.
   */
  fullOhlc: Promise<Pick<OhlcLoadResult, 'rows' | 'status' | 'resolution'>>
  dailyOhlcData: OhlcPoint[]
  dailyResolution: MarketResolution
  /**
   * The bars in the display currency, for the charts only, streamed like the complete history:
   * null without a display currency; resolves to null when the conversion failed.
   */
  displayOhlc: Promise<{ full: OhlcPoint[]; daily: OhlcPoint[] } | null> | null
  /** Formatted market cap, or null when the summary has none. */
  marketCap: string | null
  /**
   * The display currency the URL asks for (`?currency=`, listed by the
   * backend), or null. It only offers the price chart in that currency, on
   * request; everything else on the page stays in `currency`.
   */
  displayCurrency?: string | null
  holdings: OverviewHolding[]
  sectorWeights: OverviewSectorWeight[]
  nextEarnings: OverviewEarnings | null
  relatedAssets: Promise<OverviewRelatedAsset[]>
  /** `signedOut` when the atlas keeps a company's ties for signed-in readers. */
  relationshipsGate?: 'signedOut' | null
  scorecard: Scorecard
  /** Reported annual revenue, oldest first, the same series the Fundamentals tab draws; null when unavailable. */
  revenue: Promise<ReportedPoint[] | null>
  /** The same latest figures the Fundamentals tab shows. */
  operatingMargin: OverviewFigure | null
  netCash: OverviewFigure | null
  /** Why an empty headline figure is empty, in the reader's words (`currentEmptyReasonText`); null when not sent. */
  operatingMarginReason?: string | null
  netCashReason?: string | null
}

const HERO_TIMEFRAMES: ChartTimeframe[] = ['1D', '5D', '1M', '3M', 'YTD', '1Y', '5Y', '10Y', 'ALL']
const SIGNAL_TIMEFRAMES: TechnicalTimeframe[] = ['1D', '1W', '1M']

function formatCompactPercent(value: number): string {
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}%`
}

function scorecardReadinessMessage(scorecard: Scorecard): string | null {
  if (hasUsableMaterializedScorecard(scorecard)) return null
  if (scorecard.readiness === 'unavailable_missing_inputs') return 'Partial coverage'
  // The score could not be read: nobody knows it, which is not "not scored".
  if (scorecard.readiness === 'error') return MISSING_REASON.notKnown
  // Pending or not tracked for this company: the score is missing, not a feature being built.
  return MISSING_REASON.notScored
}

function actionTone(action: TechnicalAction): string {
  if (action === 'Buy') return styles.positiveText
  if (action === 'Sell') return styles.negativeText
  return styles.neutralText
}

function directionToneClass(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return styles.deltaNeutral
  if (value > 0) return styles.deltaPositive
  if (value < 0) return styles.deltaNegative
  return styles.deltaNeutral
}

function parseChartDate(value: string): number {
  return new Date(`${value}T00:00:00Z`).getTime()
}

function startDateForHeroTimeframe(timeframe: ChartTimeframe, latestDate: Date): number | null {
  if (timeframe === 'ALL') return null
  if (timeframe === '1D') return latestDate.getTime() - 1 * 24 * 60 * 60 * 1000
  if (timeframe === '5D') return latestDate.getTime() - 5 * 24 * 60 * 60 * 1000
  if (timeframe === '1M') return latestDate.getTime() - 30 * 24 * 60 * 60 * 1000
  if (timeframe === '3M') return latestDate.getTime() - 90 * 24 * 60 * 60 * 1000
  if (timeframe === 'YTD') return Date.UTC(latestDate.getUTCFullYear(), 0, 1)
  if (timeframe === '1Y') return latestDate.getTime() - 365 * 24 * 60 * 60 * 1000
  if (timeframe === '5Y') return latestDate.getTime() - 1825 * 24 * 60 * 60 * 1000
  return latestDate.getTime() - 3650 * 24 * 60 * 60 * 1000
}

function filterChartData<T extends { date: string }>(data: readonly T[], timeframe: ChartTimeframe): T[] {
  if (timeframe === 'ALL') return [...data]
  if (data.length <= 2) return [...data]
  if (timeframe === '1D') return data.slice(-2)
  if (timeframe === '5D') return data.slice(-5)

  const latest = data[data.length - 1]
  if (!latest) return [...data]
  const start = startDateForHeroTimeframe(timeframe, new Date(`${latest.date}T00:00:00Z`))
  if (start === null) return [...data]

  const filtered = data.filter((point) => parseChartDate(point.date) >= start)
  return filtered.length >= 2 ? filtered : [...data]
}

function gaugeArcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const toPoint = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
  }
  const start = toPoint(startDeg)
  const end = toPoint(endDeg)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

// The expand and candle buttons over the chart's top-left corner, with a margin.
const HERO_TOOLS_CORNER = { width: 102, height: 54 }

function HeroPriceChart({
  ticker,
  points,
  mode,
  state,
  className,
  currency,
  onMeasureActiveChange,
  reservedCorner,
}: {
  ticker: string
  points: TemporalLinePoint[]
  mode: 'line' | 'candles'
  onMeasureActiveChange: (active: boolean) => void
  reservedCorner?: { width: number; height: number }
  state: HistoricalChartState
  className?: string
  currency: string
}) {
  return (
    <TemporalLineChart
      className={cn(styles.heroChart, className)}
      points={points}
      mode={mode}
      measurable
      onMeasureActiveChange={onMeasureActiveChange}
      reservedCorner={reservedCorner}
      ariaLabel={mode === 'candles' ? 'Daily price candles' : 'Historical closing price'}
      valueFormat="currency"
      currency={currency}
      showRangeChange
      emptyState={state === 'error' ? (
        <StatePrompt
          id="company.prices.failed"
          params={{ ticker }}
          actions={(copy) => (
            <RetryButton feedback={false} variant="primary" size="sm" analyticsId="ticker_prices_retry">
              {copy.primary}
            </RetryButton>
          )}
        />
      ) : (
        <StatePrompt
          id="company.prices.empty"
          params={{ ticker }}
          actions={(copy) => (
            <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}/fundamentals`} className={buttonClass({ variant: 'primary', size: 'sm' })}>
              {copy.primary}
            </Link>
          )}
        />
      )}
    />
  )
}

/** "Moves with it" for a positive association; a negative one moves the other way. */
function movesCopy(strength: number | null): string | null {
  if (strength === null || !Number.isFinite(strength) || strength === 0) return null
  return strength > 0 ? 'Moves with it' : 'Moves against it'
}

/**
 * Relationships (Spec PRD-78): one row per company with its ticker, name,
 * "Moves with it", the strength as a bar and the day's change.
 */
function RelatedAssetsContent({
  ticker,
  relatedAssetsPromise,
  gate,
}: {
  ticker: string
  relatedAssetsPromise: Promise<OverviewRelatedAsset[]>
  gate: 'signedOut' | null
}) {
  const relatedAssets = use(relatedAssetsPromise)
  const rankedAssets = [...relatedAssets]
    .sort((left, right) => Math.abs(right.strength ?? 0) - Math.abs(left.strength ?? 0))
    .slice(0, 5)

  return (
    <ResearchChapter
      id="relationships"
      label="Relationships"
      band
      actions={<Link prefetch={false} href={`/stocks/${ticker}/relationships`} className={styles.inlineArrow}>View all →</Link>}
    >
      {rankedAssets.length > 0 ? (
        <ul className={styles.relatedAssets} aria-label={`Companies related to ${ticker}`}>
          {rankedAssets.map((asset) => {
            const strength = asset.strength !== null && Number.isFinite(asset.strength) ? asset.strength : null
            const change = asset.changePercent !== null && Number.isFinite(asset.changePercent) ? asset.changePercent : null
            const moves = movesCopy(strength)
            return (
              <li key={asset.symbol}>
                <Link prefetch={false} href={`/stocks/${asset.symbol}`} className={styles.relatedRow} data-related-row="">
                  <span className={styles.relatedIdentity}>
                    <span className={styles.chipTicker}>{asset.symbol}</span>
                    {asset.name ? <span className={styles.relatedName}>{asset.name}</span> : null}
                  </span>
                  {moves ? <span className={styles.relatedMoves}>{moves}</span> : <span />}
                  {strength !== null ? (
                    <span className={styles.relationshipMagnitude}>
                      <span className={styles.strengthBar} aria-hidden="true" data-strength-bar="">
                        <span style={{ width: `${Math.max(0, Math.min(1, Math.abs(strength))) * 100}%` }} />
                      </span>
                      <strong aria-label={`Strength ${Math.abs(strength).toFixed(2)}`}>{Math.abs(strength).toFixed(2)}</strong>
                    </span>
                  ) : (
                    <span className={styles.relationshipMagnitude}><BeingBuiltBadge /></span>
                  )}
                  {change !== null ? (
                    <span className={cn(styles.relatedChange, directionToneClass(change))}>Today {formatCompactPercent(change)}</span>
                  ) : <span />}
                </Link>
              </li>
            )
          })}
        </ul>
      ) : gate === 'signedOut' ? (
        <p className={styles.chartStatus}>
          <Link prefetch={false} href={`/sign-up?redirect_url=/stocks/${ticker}`}>Create a free account</Link> to see the companies that move most closely with {ticker}.
        </p>
      ) : (
        <BeingBuilt size="inline">The companies that move most closely with {ticker} are being added.</BeingBuilt>
      )}
    </ResearchChapter>
  )
}

/** Sell, neutral and buy counts in words, for the split bar and its rows. */
function countsLabel(counts: TechnicalGaugeData['counts']): string {
  const votes = `${counts.sell} sell · ${counts.neutral} neutral · ${counts.buy} buy`
  return counts.notCalculated ? `${votes} · ${counts.notCalculated} not calculated` : votes
}

/** The technical summary: a dial, the verdict with its position, and every indicator's vote. */
function TechnicalSummaryPanel({ gauge }: { gauge: TechnicalGaugeData }) {
  const clamped = Math.max(0, Math.min(100, gauge.position))
  const needleAngle = (clamped / 100) * 180 - 90
  const { voted, all } = gaugeVotes(gauge)
  const share = (count: number) => (all ? `${(count / all) * 100}%` : '0%')
  return (
    <div className={styles.technicalSummary} data-technical-summary="">
      <div className={styles.dialFrame}>
      <svg viewBox="0 0 120 70" className={styles.technicalDial} role="img" aria-label={`${gauge.verdict}, ${Math.round(clamped)} of 100`}>
        <path d={gaugeArcPath(60, 62, 46, -90, 90)} className={styles.gaugeArcTrack} />
        <path d={gaugeArcPath(60, 62, 46, -90, -34)} className={styles.gaugeArcSell} />
        <path d={gaugeArcPath(60, 62, 46, -30, 30)} className={styles.gaugeArcNeutral} />
        <path d={gaugeArcPath(60, 62, 46, 34, 90)} className={styles.gaugeArcBuy} />
        <g className={styles.gaugeNeedle} style={{ transform: `rotate(${needleAngle}deg)` }}>
          <path d="M 57.8 62 L 60 24.5 L 62.2 62 Z" />
        </g>
        <circle cx={60} cy={62} r={5.5} className={styles.gaugeHub} />
        <circle cx={60} cy={62} r={2.2} className={styles.gaugeHubCore} />
      </svg>
        {/* The dial runs from "Strong sell" to "Strong buy", written at its ends. */}
        <span className={styles.dialEnd} data-end="sell" aria-hidden="true">Strong sell</span>
        <span className={styles.dialEnd} data-end="buy" aria-hidden="true">Strong buy</span>
      </div>
      <div className={styles.technicalVerdict}>
        <span className={styles.technicalCaption} data-technical-voters="">
          {voted === all ? `All ${all} indicators` : `${voted} of ${all} indicators`}
        </span>
        <p>
          <strong className={actionTone(gauge.verdictAction)}>{gauge.verdict}</strong>
          <span>{Math.round(clamped)}/100</span>
        </p>
        <div className={styles.technicalSplit} aria-hidden="true">
          <span data-vote="sell" style={{ width: share(gauge.counts.sell) }} />
          <span data-vote="neutral" style={{ width: share(gauge.counts.neutral) }} />
          <span data-vote="buy" style={{ width: share(gauge.counts.buy) }} />
          <span data-vote="none" style={{ width: share(gauge.counts.notCalculated) }} />
        </div>
        <p className={styles.technicalCounts}>{countsLabel(gauge.counts)}</p>
      </div>
    </div>
  )
}

const TAKES = ['Overdone', 'Fair', 'Not sure yet'] as const

/**
 * "What do you make of it?" (Spec PRD-78, founder decision 10): the take
 * buttons are visible and answer with an explicit message. Nothing is saved.
 */
function TakeButtons() {
  const [open, setOpen] = useState(false)
  return (
    <div className={styles.takes} data-takes="">
      <span className={styles.takesLabel} id="takes-label">What do you make of it?</span>
      <div className={styles.takeButtons} role="group" aria-labelledby="takes-label">
        {TAKES.map((take) => (
          <button key={take} type="button" className={styles.takeButton} onClick={() => setOpen(true)}>{take}</button>
        ))}
      </div>
      {open ? (
        <div className={styles.takeMessage} role="status" data-take-message="">
          <p>Opinions can’t be saved yet. Saving your take and following how the evidence changes is coming in a later version.</p>
          <button type="button" className={styles.takeOk} onClick={() => setOpen(false)}>OK</button>
        </div>
      ) : null}
    </div>
  )
}

/** One family of indicators (oscillators, moving averages) as a compact row. */
function TechnicalRow({ label, gauge }: { label: string; gauge: TechnicalGaugeData }) {
  const clamped = Math.max(0, Math.min(100, gauge.position))
  return (
    <div className={styles.technicalRow} data-technical-row="">
      <span className={styles.technicalRowLabel}>{label}</span>
      <span className={styles.technicalTrack} aria-hidden="true">
        <span className={styles.technicalMarker} style={{ left: `${clamped}%` }} />
      </span>
      <strong className={cn(styles.technicalRowVerdict, actionTone(gauge.verdictAction))}>{gauge.verdict}</strong>
      <span className={styles.technicalRowCounts} aria-label={countsLabel(gauge.counts)}>
        {gauge.counts.sell} · {gauge.counts.neutral} · {gauge.counts.buy}
        {gauge.counts.notCalculated ? <span className={styles.technicalRowNone} data-none="">{gauge.counts.notCalculated} not calculated</span> : null}
      </span>
    </div>
  )
}

function formatDay(value: string): string {
  return formatFullDay(value.slice(0, 10)) ?? value
}

/**
 * One Fundamentals card (Spec PRD-78): the value, a short line and the available
 * bars. What has not arrived carries the badge and no value.
 */
function FundamentalCard({
  label,
  figure,
  context,
  tone,
  bars,
  pending,
  missing,
}: {
  label: string
  figure: string | null
  context: string
  tone?: 'down'
  bars?: React.ReactNode
  /** The sentence for the part that is still being built, if any. */
  pending?: string | null
  /**
   * A built figure published empty for now: "Not available now" in the value's place, with the
   * reason when it is known; never Being built (design-system.md, "Missing values").
   */
  missing?: { reason: string | null }
}) {
  const empty = !figure && missing
  return (
    <div className={styles.fundamentalCard} data-fundamental-card={label.toLowerCase().replace(/\s+/g, '-')}>
      <div className={styles.fundamentalHead}>
        <h3>{label}</h3>
        {figure || empty ? null : <BeingBuiltBadge />}
      </div>
      {figure ? (
        <p className={styles.fundamentalValue}>
          <strong data-tone={tone}>{figure}</strong>
          <span>{context}</span>
        </p>
      ) : empty ? (
        <p className={styles.fundamentalValue} data-summary-unavailable="">
          <strong><MissingValue variant="label" subject={label} reason={MISSING_REASON.notAvailableNow} /></strong>
          {missing.reason ? <span>{missing.reason}</span> : null}
        </p>
      ) : null}
      {bars ?? null}
      {pending ? (
        <p className={styles.fundamentalNote}>
          {figure || empty ? <><BeingBuiltBadge />{' '}</> : null}
          {pending}
        </p>
      ) : null}
    </div>
  )
}

/** Revenue: the latest reported year and all reported years of bars, the last one highlighted. */
function RevenueCard({ revenuePromise, currency }: { revenuePromise: Promise<ReportedPoint[] | null>; currency: string }) {
  const points = (use(revenuePromise) ?? [])
  const latest = points.at(-1) ?? null
  if (!latest) {
    return <FundamentalCard label="Revenue" figure={null} context="" pending="The latest revenue and its available history are being added." />
  }
  return (
    <FundamentalCard
      label="Revenue"
      figure={formatCompactMoney(latest.value, latest.currency ?? currency)}
      context={`reported for FY${latest.year}`}
      bars={points.length >= 2 ? (
        <MiniBars
          bars={points.map((point) => ({ key: point.periodEnd, value: point.value }))}
          firstLabel={shortYear(points[0].year)}
          lastLabel={shortYear(latest.year)}
          ariaLabel={`Reported revenue by fiscal year, ${points[0].year} to ${latest.year}`}
        />
      ) : null}
      pending={points.length < 10 ? 'Earlier years are being added.' : null}
    />
  )
}

export default function StockOverviewClient({
  ticker,
  currency,
  isFund,
  historicalChartState: firstChartState,
  fullOhlc,
  dailyOhlcData,
  dailyResolution,
  displayOhlc,
  marketCap,
  holdings,
  sectorWeights,
  nextEarnings,
  relatedAssets: relatedAssetsPromise,
  relationshipsGate = null,
  scorecard,
  revenue: revenuePromise,
  operatingMargin,
  netCash,
  operatingMarginReason = null,
  netCashReason = null,
  displayCurrency = null,
}: StockOverviewClientProps) {
  // Until the complete history arrives, the chart draws the last year and says so on long ranges;
  // a failed or pending history is never presented as loaded (ENG-272 review).
  type FullHistory = Pick<OhlcLoadResult, 'rows' | 'status' | 'resolution'>
  const [historyResult, setHistoryResult] = useState<{ source: typeof fullOhlc; value: FullHistory | null; failed: boolean } | null>(null)
  useEffect(() => {
    let active = true
    fullOhlc.then(
      (value) => { if (active) setHistoryResult({ source: fullOhlc, value, failed: false }) },
      () => { if (active) setHistoryResult({ source: fullOhlc, value: null, failed: true }) },
    )
    return () => { active = false }
  }, [fullOhlc])
  // A refreshed server render supplies a new promise. Its predecessor's data/error must not
  // masquerade as the new request while the new history is still pending.
  const currentHistory = historyResult?.source === fullOhlc ? historyResult : null
  const fullHistory = currentHistory?.value ?? null
  const fullState = fullHistoryState(fullHistory, currentHistory?.failed ?? false)
  const fullLoaded = fullState === 'loaded' && fullHistory !== null
  // Reported prices only: the technical read never uses the display-currency bars.
  // The complete history as served (weekly over long spans): the expanded chart's own source.
  const completeOhlcData = fullLoaded ? fullHistory.rows : dailyOhlcData
  // A newly listed company: the last year of daily prices already holds its whole history,
  // so the hero chart and the technical readings keep those daily bars rather than the
  // complete history's weekly ones (docs/operations/listing-lifecycle.md, "Newly listed").
  // A listing resumed after a long suspension has a recent daily year but an old complete
  // history: it is not new, so the complete history's first row must fall inside that year too.
  const dailyIsWholeHistory = dailyResolution === 'daily'
    && dailyYearIsWholeHistory(
      { first: dailyOhlcData[0]?.date ?? null, last: dailyOhlcData.at(-1)?.date ?? null },
      fullLoaded ? fullHistory.rows[0]?.date ?? null : null,
    )
  const ohlcData = dailyIsWholeHistory ? dailyOhlcData : completeOhlcData
  const fullResolution: MarketResolution = fullLoaded ? fullHistory.resolution ?? null : dailyResolution
  const historicalChartState: HistoricalChartState = fullLoaded ? 'loaded' : firstChartState
  // The display-currency bars: undefined while loading, null when the conversion failed.
  type DisplaySeries = { full: OhlcPoint[]; daily: OhlcPoint[] }
  const [displayResult, setDisplayResult] = useState<{ source: typeof displayOhlc; value: DisplaySeries | null } | null>(null)
  useEffect(() => {
    if (!displayOhlc) return
    let active = true
    displayOhlc.then(
      (value) => { if (active) setDisplayResult({ source: displayOhlc, value }) },
      () => { if (active) setDisplayResult({ source: displayOhlc, value: null }) },
    )
    return () => { active = false }
  }, [displayOhlc])
  const displaySeries = displayResult?.source === displayOhlc ? displayResult?.value : undefined
  const displayBars = displaySeries?.full ?? null
  const dailyDisplayBars = displaySeries?.daily ?? null
  const [heroTimeframe, setHeroTimeframe] = useState<ChartTimeframe>('1Y')
  // A newly listed company (a history shorter than a year): the ranges that would draw
  // the same line as ALL are not offered, and ALL stands in for the default 1Y
  // (docs/operations/listing-lifecycle.md). Before the complete history arrives this
  // reads the last year, which is the whole history when the history is short.
  const historyFirst = ohlcData[0]?.date ?? null
  const historyLast = ohlcData.at(-1)?.date ?? null
  const heroRanges = useMemo(
    () => rangesForHistory(HERO_TIMEFRAMES, { first: historyFirst, last: historyLast, sessions: ohlcData.length }),
    [historyFirst, historyLast, ohlcData.length],
  )
  const heroRange: ChartTimeframe = heroRanges.includes(heroTimeframe) ? heroTimeframe : 'ALL'
  const historySince = shortHistoryStart(historyFirst, historyLast)
  const [signalTimeframe, setSignalTimeframe] = useState<TechnicalTimeframe>('1D')
  const [selectedAxis, setSelectedAxis] = useState<ScorecardAxis['key'] | null>(null)
  const [chartExpanded, setChartExpanded] = useState(false)
  // Line or candles, shared by the hero and the expanded chart for this visit.
  const [chartKind, setChartKind] = useState<'line' | 'candles'>('line')
  // The corner buttons step aside while a measurement is on the chart.
  const [heroMeasuring, setHeroMeasuring] = useState(false)
  const expandButtonRef = useRef<HTMLButtonElement>(null)
  // The expanded chart offers ALL: it opens only over the loaded complete history.
  const canExpandChart = historicalChartState === 'loaded' && canExpandHistory(fullState, completeOhlcData.length)
  const scorecardMessage = scorecardReadinessMessage(scorecard)

  // The chart in the display currency: chosen once, in the header, for the whole page.
  const [convertedSeries, setConvertedSeries] = useState<ConvertedClose[] | null>(null)
  const [convertedState, setConvertedState] = useState<'loading' | 'loaded' | 'error'>('loading')
  useEffect(() => {
    if (!displayCurrency) return
    let active = true
    void browserRead(`/api/stocks/${encodeURIComponent(ticker)}/history?${DISPLAY_CURRENCY_PARAM}=${encodeURIComponent(displayCurrency)}&price_basis=${ADJUSTED_CHART_VERSION}`, { cache: 'no-store' })
      .then(async (response) => {
        const points = parseConvertedCloses(await response.json().catch(() => null))
        if (!response.ok || points.length < 2) throw new Error('Converted history unavailable.')
        if (!active) return
        setConvertedSeries(points)
        setConvertedState('loaded')
      })
      .catch(() => { if (active) setConvertedState('error') })
    return () => { active = false }
  }, [ticker, displayCurrency])
  const showConverted = Boolean(displayCurrency) && convertedSeries !== null
  // Every day of the visible range, with or without a conversion; days without one are left out of the line.
  const convertedRange = useMemo(
    () => (showConverted && convertedSeries ? filterChartData(convertedSeries, heroRange) : []),
    [showConverted, convertedSeries, heroRange],
  )
  const decomposition = useMemo(() => currencyDecomposition(convertedRange), [convertedRange])

  // Use one currency for both resolutions, including after a failed conversion.
  const { full: fullChartBars, recent: recentChartBars, converted: barsConverted } = chartCurrencySeries(
    completeOhlcData, dailyOhlcData,
    displayCurrency && convertedState !== 'error' ? displayBars : null,
    displayCurrency && convertedState !== 'error' ? dailyDisplayBars : null,
  )
  const chartBars = dailyIsWholeHistory && recentChartBars.length > 0
    ? recentChartBars
    : barsForRange(heroRange, fullChartBars, recentChartBars, dailyResolution)
  const chartCurrency = barsConverted && displayCurrency ? displayCurrency : currency
  const chartConversion: ConversionState = !displayCurrency
    ? 'none'
    : convertedState === 'error' || displaySeries === null ? 'error'
      : barsConverted ? 'loaded'
        : displaySeries === undefined ? 'loading' : 'error'
  const currencyNotice = conversionNotice(chartConversion, displayCurrency, isoCurrency(currency) ?? currency)
  // The last year is the whole history of a newly listed company: nothing more is on its way.
  const historyNotice = historicalChartState === 'loaded' && !dailyIsWholeHistory ? longRangeNotice(fullState, heroRange) : null
  const technicalNotice = dailyIsWholeHistory ? null : technicalBaseNotice(fullState, signalTimeframe)
  const showCandles = chartKind === 'candles' && canExpandChart
  const heroPoints = useMemo<TemporalLinePoint[]>(
    () => filterChartData(chartBars, heroRange).map((bar) => ({
      date: bar.date,
      value: bar.close,
      ...(showCandles ? { open: bar.open, high: bar.high, low: bar.low } : {}),
    })),
    [showCandles, chartBars, heroRange],
  )
  const technicalSummary = useMemo(
    () => buildTechnicalSummary(ohlcData, signalTimeframe),
    [ohlcData, signalTimeframe]
  )
  // Fewer than half of the indicators calculable: the board would be a verdict from a few votes, so the
  // short-history state takes its place (the Key readings card still shows what can be read).
  const summaryVotes = gaugeVotes(technicalSummary.gauges.summary)
  const hasTechnicalData = ohlcData.length >= 30 && summaryVotes.voted > 0 && summaryVotes.voted * 2 >= summaryVotes.all
  const technicalGauges = [
    { key: 'summary', label: 'Summary', gauge: technicalSummary.gauges.summary },
    { key: 'oscillators', label: 'Oscillators', gauge: technicalSummary.gauges.oscillators },
    { key: 'moving-averages', label: 'Moving averages', gauge: technicalSummary.gauges.movingAverages },
  ] as const
  const availableScorecardAxes = scorecard.axes.filter((axis) => axis.available && axis.score !== null).length
  const selectedAxisData = selectedAxis ? scorecard.axes.find((axis) => axis.key === selectedAxis) ?? null : null
  const toggleAxis = (key: ScorecardAxis['key']) => setSelectedAxis((current) => (current === key ? null : key))

  // Full history and daily bars are already loaded; range changes are local.
  const selectHeroTimeframe = (timeframe: ChartTimeframe) => setHeroTimeframe(timeframe)

  const researchVerdicts = [
    {
      label: `Technical · ${signalTimeframe}`,
      value: hasTechnicalData ? technicalSummary.gauges.summary.verdict : null,
      tone: hasTechnicalData ? actionTone(technicalSummary.gauges.summary.verdictAction) : undefined,
      detail: hasTechnicalData ? `${Math.round(technicalSummary.gauges.summary.position)}/100` : null,
    },
  ]
  const nextEarningsReference = nextEarnings?.date
    ? formatCurrentYearDay(nextEarnings.date)
    : null
  const referenceFacts = [
    // A newly listed company: when its prices start, so a short line reads as a short history.
    historySince ? { label: 'Prices since', value: formatFullDay(historySince) } : null,
    marketCap ? { label: 'Market cap', value: marketCap } : null,
    nextEarningsReference
      ? { label: 'Next earnings', value: nextEarningsReference }
      : null,
  ].filter((fact): fact is OverviewStat => fact !== null)

  const summaryGauge = technicalSummary.gauges.summary
  const readings = technicalSummary.readings
  const periodUnit = signalTimeframe === '1D' ? 'day' : signalTimeframe === '1W' ? 'week' : 'month'
  const keyReadings = [
    { label: 'RSI (14)', value: readings.rsi14 === null ? null : readings.rsi14.toFixed(0), tone: undefined },
    ...readings.averagePeriods.map((period, index) => {
      const distance = distanceFromAverage(readings.close, index === 0 ? readings.shortAverage : readings.longAverage)
      return {
        label: `vs ${period}-${periodUnit} average`,
        value: distance === null ? null : `${distance > 0 ? '+' : distance < 0 ? '−' : ''}${Math.abs(distance).toFixed(1)}%`,
        tone: distance === null || distance === 0 ? undefined : distance > 0 ? 'up' : 'down',
      }
    }),
    {
      label: 'MACD',
      value: readings.macd === null || readings.macdSignal === null
        ? null
        : readings.macd > readings.macdSignal ? 'above signal' : readings.macd < readings.macdSignal ? 'below signal' : 'on signal',
      tone: readings.macd === null || readings.macdSignal === null || readings.macd === readings.macdSignal
        ? undefined
        : readings.macd > readings.macdSignal ? 'up' : 'down',
    },
  ]

  const timingSection = (
    <ResearchChapter
      id="signals"
      label="Technicals"
      actions={(
        <SegmentedControl
          options={SIGNAL_TIMEFRAMES}
          value={signalTimeframe}
          onChange={setSignalTimeframe}
          ariaLabel="Technical timeframe"
          analyticsId="ticker_technical_timeframe"
        />
      )}
      aside={(
        <ChapterCard title={`Key readings · ${signalTimeframe}`}>
          <dl className={styles.keyReadings} data-key-readings="">
            {keyReadings.map((reading) => (
              <div key={reading.label}>
                <dt>{reading.label}</dt>
                <dd data-tone={reading.tone}>{reading.value ?? <MissingValue reason={MISSING_REASON.notCalculated} subject={reading.label} detail="Not enough price history" />}</dd>
              </div>
            ))}
          </dl>
          {technicalNotice ? <p className={styles.chartStatus} role="status" data-technical-base="">{technicalNotice}</p> : null}
          {SIGNALS_PUBLISHED ? (
            <Link prefetch={false} href={`/stocks/${ticker}/signals`} className={styles.inlineArrow}>Indicator details →</Link>
          ) : null}
        </ChapterCard>
      )}
    >
      {hasTechnicalData ? (
        <div className={styles.technicalBoard} data-technical-board="">
          <TechnicalSummaryPanel gauge={summaryGauge} />
          {technicalGauges.slice(1).map(({ key, label, gauge }) => (
            <TechnicalRow key={key} label={label} gauge={gauge} />
          ))}
          <p className={styles.technicalNote} data-technical-note="">
            “Buy” means more indicators point up than down. It comes from a formula and is not personal advice.
          </p>
        </div>
      ) : (
        <StatePrompt
          id="company.technicals.short"
          actions={(copy) => (
            <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}/fundamentals`} className={buttonClass({ variant: 'primary', size: 'sm' })}>
              {copy.primary}
            </Link>
          )}
        />
      )}
    </ResearchChapter>
  )

  const sinceSection = (
    <ResearchChapter id="since-last-visit" label="Since your last visit" band>
      <BeingBuilt size="inline">
        Results, standing, insider trades and sector moves for {ticker} since your last look are being added.
      </BeingBuilt>
    </ResearchChapter>
  )

  const questionsSection = (
    <ResearchChapter id="questions" label="Questions worth asking" band>
      <BeingBuilt>
        The questions a careful reader would ask about {ticker} right now, each with its evidence and the other side, are being added.
      </BeingBuilt>
      <TakeButtons />
    </ResearchChapter>
  )

  const fundCards = [
    { key: 'holdings', label: 'Holdings', value: holdings.length ? String(holdings.length) : null, context: 'holdings covered' },
    { key: 'exposures', label: 'Sector exposure', value: sectorWeights.length ? String(sectorWeights.length) : null, context: 'sectors covered' },
  ]

  const fundamentalsSection = (
    <ResearchChapter
      id="fundamentals"
      label="Fundamentals"
      actions={<Link prefetch={false} href={`/stocks/${ticker}/fundamentals`} className={styles.inlineArrow}>Full fundamentals →</Link>}
    >
      <div className={styles.fundamentalCards} data-fundamental-cards="">
        {isFund ? fundCards.map((card) => (
          <div key={card.key} className={styles.fundamentalCard} data-fundamental-card={card.key}>
            <div className={styles.fundamentalHead}>
              <h3>{card.label}</h3>
              {card.value ? null : <BeingBuiltBadge />}
            </div>
            {card.value ? (
              <p className={styles.fundamentalValue}>
                <strong>{card.value}</strong>
                <span>{card.context}</span>
              </p>
            ) : null}
            <p className={styles.fundamentalNote}>
              {card.value ? <><BeingBuiltBadge />{' '}How this changed over time is being added.</> : `The ${card.label.toLowerCase()} and how it changed over time are being added.`}
            </p>
          </div>
        )) : (
          <>
            <Suspense fallback={<FundamentalCard label="Revenue" figure={null} context="" pending="Ten years of reported revenue is being added." />}>
              <RevenueCard revenuePromise={revenuePromise} currency={currency} />
            </Suspense>
            <FundamentalCard
              label="Operating margin"
              figure={operatingMargin ? `${Math.round(operatingMargin.value)}%` : null}
              tone={operatingMargin && operatingMargin.value < 0 ? 'down' : undefined}
              context={`operating profit per dollar of sales${operatingMargin?.asOf ? ` · as of ${formatDay(operatingMargin.asOf)}` : ''}`}
              pending="The margin history is being added."
              missing={{ reason: operatingMarginReason }}
            />
            <FundamentalCard
              label="Net cash"
              figure={netCash ? formatCompactMoney(netCash.value, netCash.currency ?? currency) : null}
              tone={netCash && netCash.value < 0 ? 'down' : undefined}
              context={`cash minus debt${netCash?.asOf ? ` · as of ${formatDay(netCash.asOf)}` : ''}`}
              pending="The cash and debt history is being added."
              missing={{ reason: netCashReason }}
            />
          </>
        )}
      </div>
    </ResearchChapter>
  )

  const relationshipsSection = (
    <Suspense fallback={<ResearchChapter id="relationships" label="Relationships" band><p className={styles.chartStatus} role="status">Loading related companies.</p></ResearchChapter>}>
      <RelatedAssetsContent ticker={ticker} relatedAssetsPromise={relatedAssetsPromise} gate={relationshipsGate} />
    </Suspense>
  )

  return (
    <div className={styles.page}>
      <section className={styles.overviewLead}>
        <div className={styles.heroBody}>
          <div className={styles.heroChartColumn}>
            <h2 className="sr-only">Quick Read</h2>
            <p className={styles.chartStatus}>{ADJUSTED_PRICE_LABEL}</p>
            <div className={styles.heroChartWrap}>
              <HeroPriceChart
                ticker={ticker}
                points={heroPoints}
                mode={showCandles ? 'candles' : 'line'}
                onMeasureActiveChange={setHeroMeasuring}
                reservedCorner={canExpandChart ? HERO_TOOLS_CORNER : undefined}
                state={historicalChartState}
                currency={chartCurrency}
              />
              {canExpandChart ? (
                <div className={expandedChartStyles.heroTools} hidden={heroMeasuring}>
                  <button
                    ref={expandButtonRef}
                    type="button"
                    className={expandedChartStyles.heroToolButton}
                    aria-haspopup="dialog"
                    aria-label="Expand chart"
                    data-expand-chart=""
                    onClick={() => setChartExpanded(true)}
                  >
                    <Maximize2 size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={expandedChartStyles.heroToolButton}
                    aria-pressed={showCandles}
                    aria-label={showCandles ? 'Show line' : 'Show candles'}
                    data-chart-kind-toggle=""
                    onClick={() => setChartKind((kind) => (kind === 'candles' ? 'line' : 'candles'))}
                  >
                    {showCandles ? <ChartLine size={16} aria-hidden="true" /> : <ChartCandlestick size={16} aria-hidden="true" />}
                  </button>
                </div>
              ) : null}
              {chartExpanded ? (
                <Suspense fallback={null}>
                  <ExpandedChartDialog
                    open
                    onClose={() => setChartExpanded(false)}
                    ticker={ticker}
                    currency={chartCurrency}
                    bars={fullChartBars}
                    dailyBars={recentChartBars}
                    dailyResolution={dailyResolution}
                    fullResolution={fullResolution}
                    dailyListingBars={dailyOhlcData}
                    listingCurrency={isoCurrency(currency) ?? currency}
                    listingBars={completeOhlcData}
                    displayCurrency={barsConverted ? displayCurrency : null}
                    wholeIsDaily={dailyIsWholeHistory}
                    initialRange={heroRange === '1D' || heroRange === '5D' ? undefined : heroRange}
                    kind={chartKind}
                    onKindChange={setChartKind}
                    returnFocusRef={expandButtonRef}
                  />
                </Suspense>
              ) : null}

            </div>
            <div className={styles.chartFooter} data-chart-footer="">
              {referenceFacts.length > 0 ? (
                <dl className={styles.referenceLine} aria-label="Market reference" data-chart-facts="">
                  {referenceFacts.map((fact) => (
                    <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
                  ))}
                </dl>
              ) : null}
              <div className={styles.chartFooterControl} data-chart-range="">
                <SegmentedControl
                  options={heroRanges}
                  value={heroRange}
                  onChange={selectHeroTimeframe}
                  ariaLabel="Chart timeframe"
                  analyticsId="ticker_hero_timeframe"
                  fill
                />
              </div>
            </div>
            {historyNotice ? (
              <p className={styles.chartStatus} role="status" data-full-history={fullState}>{historyNotice}</p>
            ) : null}
            {currencyNotice ? (
              <p className={styles.chartStatus} role="status"
                {...(chartConversion === 'error' ? { 'data-chart-currency-error': '' } : { 'data-chart-currency-loading': '' })}>
                {currencyNotice}
              </p>
            ) : null}
          </div>

          <aside className={styles.snapshotEditorial} aria-label="Research score and verdicts" data-overview-grade="">
            {isFund ? (
              // A fund is not scored on company measures: no score, no disc, and no
              // company dimensions presented as a fund's grade.
              <div className={styles.snapshotScorecard}>
                <div className={styles.snapshotSummary}>
                  <span>Research score</span>
                  <strong>Not scored</strong>
                  <p>Funds are not scored as companies. Their composition and exposures are below.</p>
                </div>
              </div>
            ) : (
              <div className={styles.snapshotGradeBlock}>
                <div className={styles.snapshotScorecard}>
                  {/* Each slice is the button for its axis; the axis names are page text around the disc. */}
                  <div className={styles.discFrame}>
                    <ScorecardDisc
                      scorecard={scorecard}
                      size={124}
                      compact
                      className={styles.overviewScorecardDisc}
                      selectedAxis={selectedAxis}
                      onSelectAxis={toggleAxis}
                      textLabels
                    />
                  </div>
                  <div className={styles.snapshotSummary}>
                    <span>Research score</span>
                    {scorecardMessage === MISSING_REASON.notScored || scorecardMessage === MISSING_REASON.notKnown ? (
                      // Not built or not readable: one missing value, never a word in the score's place (FV-19).
                      <strong><MissingValue reason={scorecardMessage} subject="Research score" variant="label" /></strong>
                    ) : (
                      <strong>{scorecardMessage ?? scorecard.overall.label}</strong>
                    )}
                    <p>{availableScorecardAxes} of {scorecard.axes.length} dimensions observed</p>
                  </div>
                </div>
                {selectedAxisData ? (
                  <div className={styles.axisCard} data-axis-card={selectedAxisData.key}>
                    <div className={styles.axisCardHead}>
                      <h3>{selectedAxisData.label}</h3>
                      {selectedAxisData.available && selectedAxisData.score !== null ? <span>{Math.round(selectedAxisData.score)}/100</span> : <BeingBuiltBadge />}
                      <button type="button" className={styles.axisCardClose} aria-label={`Close ${selectedAxisData.label}`} onClick={() => setSelectedAxis(null)}>×</button>
                    </div>
                    <BeingBuilt size="inline">What this score means, and the three measures behind it, are being added.</BeingBuilt>
                  </div>
                ) : null}
              </div>
            )}
            <dl className={styles.snapshotVerdicts} aria-label="Current research snapshot">
              {researchVerdicts.map((verdict) => (
                <div key={verdict.label} className={styles.snapshotVerdict}>
                  <dt>{verdict.label}</dt>
                  <dd>
                    {verdict.value === null ? (
                      <strong><MissingValue reason={MISSING_REASON.notCalculated} subject={verdict.label} detail="Not enough price history" variant="label" /></strong>
                    ) : (
                      <strong className={verdict.tone}>{verdict.value}</strong>
                    )}
                    {verdict.detail ? <span> · {verdict.detail}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>

      <div className={styles.editorialSequence}>
        {displayCurrency ? (
          <CurrencyStory
            ticker={ticker}
            listing={isoCurrency(currency) ?? currency}
            display={displayCurrency}
            range={heroRange}
            points={convertedRange}
            split={decomposition.result}
            excludedDays={decomposition.excludedDays}
            state={convertedState}
          />
        ) : null}
        {sinceSection}
        {timingSection}
        {questionsSection}
        {fundamentalsSection}
        {relationshipsSection}
      </div>

      {process.env.NODE_ENV !== 'production' ? <aside className={styles.adPlacement} aria-label="Advertisement placement preview">Advertisement placement <span>Preview · zero runtime space without a campaign</span></aside> : null}

    </div>
  )
}
