'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Suspense, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChartCandlestick, ChartLine, Maximize2 } from 'lucide-react'
import TemporalLineChart, { type TemporalLinePoint } from '@/components/charts/TemporalLineChart'
import expandedChartStyles from '@/components/stocks/ExpandedChart.module.css'
import { buttonClass } from '@/components/ui/Button'
import RetryButton from '@/components/ui/RetryButton'
import SegmentedControl from '@/components/ui/SegmentedControl'
import StatePrompt from '@/components/ui/StatePrompt'
import { companyHref } from '@/lib/instruments/href'
import { ADJUSTED_PRICE_LABEL } from '@/lib/price-basis'
import { cn } from '@/lib/utils'
import { filterChartData, type HistoricalChartState, type PriceHistory } from './usePriceHistory'
import styles from './PriceChart.module.css'

// The expanded chart's code loads only when a reader opens it.
const ExpandedChartDialog = dynamic(() => import('@/components/stocks/ExpandedChartDialog'), { ssr: false })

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
  currency: string | null
}) {
  return (
    <TemporalLineChart
      className={cn(styles.chart, className)}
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
            <Link prefetch={false} href={companyHref(ticker, 'fundamentals')} className={buttonClass({ variant: 'primary', size: 'sm' })}>
              {copy.primary}
            </Link>
          )}
        />
      )}
    />
  )
}

/**
 * The price of a listing over time: a line or candles, measured by dragging, its ranges, and the expanded chart.
 *
 * Usage: `<PriceChart ticker={ticker} history={usePriceHistory(…)} facts={…} />`, inside a column. `facts` stand under the chart,
 * across from the ranges.
 */
export default function PriceChart({ ticker, history, facts, opens = 'line', onLine, onClose }: {
  ticker: string; history: PriceHistory; facts?: ReactNode
  /** What it shows first. */
  opens?: 'line' | 'candles' | 'expanded'
  /** Where the page has a line of its own: the reader goes back to that one. */
  onLine?: () => void
  /** After the expanded chart, where that is all the reader asked for. */
  onClose?: () => void
}) {
  const {
    state, fullState, fullResolution, completeOhlcData, dailyOhlcData, dailyResolution, dailyIsWholeHistory, ranges, range, chooseRange, canExpand,
    chartBars, fullChartBars, recentChartBars, barsConverted, chartCurrency, listingName, displayCurrency, chartConversion, currencyNotice, historyNotice,
  } = history
  const [expanded, setExpanded] = useState(opens === 'expanded')
  // Line or candles, shared with the expanded chart for this visit.
  const [kind, setKind] = useState<'line' | 'candles'>(opens === 'candles' ? 'candles' : 'line')
  // The corner buttons step aside while a measurement is on the chart.
  const [measuring, setMeasuring] = useState(false)
  const expandButtonRef = useRef<HTMLButtonElement>(null)
  const showCandles = kind === 'candles' && canExpand
  const points = useMemo<TemporalLinePoint[]>(
    () => filterChartData(chartBars, range).map((bar) => ({
      date: bar.date,
      value: bar.close,
      ...(showCandles ? { open: bar.open, high: bar.high, low: bar.low } : {}),
    })),
    [showCandles, chartBars, range],
  )

  return (
    <>
    <p className={styles.status}>{ADJUSTED_PRICE_LABEL}</p>
    <div className={styles.wrap}>
      <HeroPriceChart
        ticker={ticker}
        points={points}
        mode={showCandles ? 'candles' : 'line'}
        onMeasureActiveChange={setMeasuring}
        reservedCorner={canExpand ? HERO_TOOLS_CORNER : undefined}
        state={state}
        currency={chartCurrency}
      />
      {canExpand ? (
        <div className={expandedChartStyles.heroTools} hidden={measuring}>
          <button
            ref={expandButtonRef}
            type="button"
            className={expandedChartStyles.heroToolButton}
            aria-haspopup="dialog"
            aria-label="Expand chart"
            data-expand-chart=""
            onClick={() => setExpanded(true)}
          >
            <Maximize2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={expandedChartStyles.heroToolButton}
            aria-pressed={showCandles}
            aria-label={showCandles ? 'Show line' : 'Show candles'}
            data-chart-kind-toggle=""
            onClick={() => (kind === 'candles' && onLine ? onLine() : setKind(kind === 'candles' ? 'line' : 'candles'))}
          >
            {showCandles ? <ChartLine size={16} aria-hidden="true" /> : <ChartCandlestick size={16} aria-hidden="true" />}
          </button>
        </div>
      ) : null}
      {expanded ? (
        <Suspense fallback={null}>
          <ExpandedChartDialog
            open
            onClose={() => { setExpanded(false); onClose?.() }}
            ticker={ticker}
            currency={chartCurrency}
            bars={fullChartBars}
            dailyBars={recentChartBars}
            dailyResolution={dailyResolution}
            fullResolution={fullResolution}
            dailyListingBars={dailyOhlcData}
            listingCurrency={listingName ?? 'Listing'}
            listingBars={completeOhlcData}
            displayCurrency={barsConverted ? displayCurrency : null}
            wholeIsDaily={dailyIsWholeHistory}
            initialRange={range === '1D' || range === '5D' ? undefined : range}
            kind={kind}
            onKindChange={setKind}
            returnFocusRef={expandButtonRef}
          />
        </Suspense>
      ) : null}

    </div>
    <div className={styles.footer} data-chart-footer="">
      {facts}
      <div className={styles.control} data-chart-range="">
        <SegmentedControl
          options={ranges}
          value={range}
          onChange={chooseRange}
          ariaLabel="Chart timeframe"
          analyticsId="ticker_hero_timeframe"
          fill
        />
      </div>
    </div>
    {historyNotice ? (
      <p className={styles.status} role="status" data-full-history={fullState}>{historyNotice}</p>
    ) : null}
    {currencyNotice ? (
      <p className={styles.status} role="status"
        {...(chartConversion === 'error' ? { 'data-chart-currency-error': '' } : { 'data-chart-currency-loading': '' })}>
        {currencyNotice}
      </p>
    ) : null}
    </>
  )
}
