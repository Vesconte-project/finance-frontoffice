'use client'

import { useEffect, useMemo, useState } from 'react'
import { currencyUnit } from '@/lib/currency'
import { currencyDecomposition, DISPLAY_CURRENCY_PARAM, parseConvertedCloses, type ConvertedClose } from '@/lib/display-currency'
import { barsForRange, chartCurrencySeries } from '@/lib/expanded-chart'
import type { OhlcPoint } from '@/lib/finance'
import { dailyYearIsWholeHistory, rangesForHistory, shortHistoryStart } from '@/lib/listing-lifecycle'
import type { MarketResolution, OhlcLoadResult } from '@/lib/ohlc-data'
import { ADJUSTED_CHART_VERSION } from '@/lib/price-basis'
import { browserRead } from '@/lib/read-client'
import { canExpandHistory, conversionNotice, fullHistoryState, longRangeNotice, type ConversionState } from '@/lib/stock-history-state'

export type ChartTimeframe = '1D' | '5D' | '1M' | '3M' | 'YTD' | '1Y' | '5Y' | '10Y' | 'ALL'
export type HistoricalChartState = 'loaded' | 'empty' | 'error'

const HERO_TIMEFRAMES: ChartTimeframe[] = ['1D', '5D', '1M', '3M', 'YTD', '1Y', '5Y', '10Y', 'ALL']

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

export function filterChartData<T extends { date: string }>(data: readonly T[], timeframe: ChartTimeframe): T[] {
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

export type PriceHistoryInput = {
  ticker: string
  /** The label of the listing's prices, or null when they have none. */
  currency: string | null
  /** The currency of the address (`?currency=`), or null. */
  displayCurrency: string | null
  /** What the last year alone says, until the complete history is here. */
  firstState: HistoricalChartState
  fullOhlc: Promise<Pick<OhlcLoadResult, 'rows' | 'status' | 'resolution'>>
  dailyOhlcData: OhlcPoint[]
  dailyResolution: MarketResolution
  /** The bars in the display currency: null without one; resolves to null when the conversion failed. */
  displayOhlc: Promise<{ full: OhlcPoint[]; daily: OhlcPoint[] } | null> | null
  /** False where nothing beside the chart needs each day's close in both currencies (`convertedRange`): it is then not asked for. */
  closes?: boolean
}

/**
 * The prices of a listing as its chart draws them: the last year and then the whole history, the range that is chosen, and the
 * currency of the address. Usage: `const history = usePriceHistory(…)`, for `PriceChart` and for what else reads the same bars.
 */
export function usePriceHistory({ ticker, currency, displayCurrency, firstState, fullOhlc, dailyOhlcData, dailyResolution, displayOhlc, closes = true }: PriceHistoryInput) {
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
  // Reported prices only: the technical readings never use the display-currency bars.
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
  const historicalChartState: HistoricalChartState = fullLoaded ? 'loaded' : firstState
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
  // The expanded chart offers ALL: it opens only over the loaded complete history.
  const canExpand = historicalChartState === 'loaded' && canExpandHistory(fullState, completeOhlcData.length)

  // The chart in the display currency: chosen once, in the header, for the whole page.
  const [convertedSeries, setConvertedSeries] = useState<ConvertedClose[] | null>(null)
  const [convertedState, setConvertedState] = useState<'loading' | 'loaded' | 'error'>('loading')
  useEffect(() => {
    if (!displayCurrency || !closes) return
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
  }, [ticker, displayCurrency, closes])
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
  const listingName = currencyUnit(currency)?.currency ?? currency
  const chartConversion: ConversionState = !displayCurrency
    ? 'none'
    : convertedState === 'error' || displaySeries === null ? 'error'
      : barsConverted ? 'loaded'
        : displaySeries === undefined ? 'loading' : 'error'
  const currencyNotice = conversionNotice(chartConversion, displayCurrency, listingName)
  // The last year is the whole history of a newly listed company: nothing more is on its way.
  const historyNotice = historicalChartState === 'loaded' && !dailyIsWholeHistory ? longRangeNotice(fullState, heroRange) : null

  return {
    currency, firstState, state: historicalChartState, fullState, fullLoaded, fullResolution, completeOhlcData, dailyOhlcData, dailyResolution, dailyIsWholeHistory,
    ranges: heroRanges, range: heroRange, chooseRange: setHeroTimeframe, since: historySince,
    canExpand, chartBars, fullChartBars, recentChartBars, barsConverted, chartCurrency, listingName, displayCurrency,
    convertedRange, convertedState, decomposition, chartConversion, currencyNotice, historyNotice,
  }
}

export type PriceHistory = ReturnType<typeof usePriceHistory>
