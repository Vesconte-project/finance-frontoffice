'use client'

import type { MarketResolution } from '@/lib/ohlc-data'

import { browserRead } from '@/lib/read-client'

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import MeasureSummary, { describeMeasurement } from '@/components/charts/MeasureSummary'
import Dialog from '@/components/ui/Dialog'
import StatePrompt from '@/components/ui/StatePrompt'
import { stateCopy } from '@/lib/state-copy'
import { rangesForHistory } from '@/lib/listing-lifecycle'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { measureBetween } from '@/lib/chart-measure'
import { currencyUnit, formatMoney, formatSignedMoney } from '@/lib/currency'
import { EVENT_CATEGORY_LABEL, markerBarIndex, nextSessionChange, type EventMarker } from '@/lib/event-markers'
import { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import {
  INTRADAY_RANGES,
  availableRanges,
  barsForRange,
  panView,
  rangeStartIndex,
  summarizeVisible,
  viewForRange,
  type ChartView,
  type ExpandedChartRange,
} from '@/lib/expanded-chart'
import { ADJUSTED_PRICE_LABEL, readyAdjustedOverlays, type TechnicalChartPayload } from '@/lib/price-basis'
import type { OhlcPoint } from '@/lib/ohlc-data'
import { DISPLAY_CURRENCY_PARAM, missingPriceConversions } from '@/lib/display-currency'
import CurrencyCompare from './CurrencyCompare'
import { cn } from '@/lib/utils'
import ExpandedPriceCanvas, {
  type ChartAnchor,
  type ChartDrawing,
  type ChartEvent,
  type ChartKind,
  type ChartMeasure,
  type DrawingTool,
} from './ExpandedPriceCanvas'
import styles from './ExpandedChart.module.css'
import { formatFullDay } from '@/lib/format-date'
import { changeTone, formatSignedInstrumentValue } from '@/lib/instruments/format'

type Indicator = 'moving-averages' | 'bollinger' | 'rsi'

// The help line: how to draw, or why a disabled control does nothing. It names
// no ticket: the gaps behind the disabled controls (ENG-152 indicators, ENG-153
// intraday prices) and a failed events load (ENG-156) are recorded for the
// team, not the reader. The events failure is the catalog's inline prompt.
type Status = { kind: 'info'; title: string; body: string }

/** Why the 1D and 5D ranges are disabled: the tooltip, and the help line when pressed. */
const INTRADAY_REASON = 'Daily prices only'

const KIND_OPTIONS = ['Candles', 'Line'] as const
type KindLabel = (typeof KIND_OPTIONS)[number]

const INDICATORS: Array<{ key: Indicator; label: string; about: string }> = [
  { key: 'moving-averages', label: 'Moving averages', about: 'The average of the last 20, 50 and 200 closes.' },
  { key: 'bollinger', label: 'Bollinger bands', about: 'A band two typical deviations either side of the 20-day average.' },
  { key: 'rsi', label: 'RSI', about: 'Compares recent gains with recent losses on a 0 to 100 scale over 14 days.' },
]

function indicatorKeys(indicator: Indicator): string[] {
  return indicator === 'moving-averages' ? ['sma_20', 'sma_50', 'sma_200']
    : indicator === 'bollinger' ? ['bb_20_2'] : ['rsi_14']
}

const DRAWING_HELP: Record<DrawingTool, Status> = {
  fibonacci: {
    kind: 'info',
    title: 'Fibonacci',
    body: 'Pick a low and a high. Levels at 23.6%, 38.2%, 50%, 61.8% and 78.6% appear between them.',
  },
  trend: { kind: 'info', title: 'Trend line', body: 'Pick two points to draw a line between them.' },
}

const EMPTY_BARS: readonly OhlcPoint[] = []

const VOLUME_FORMAT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

function formatDate(date: string): string {
  return formatFullDay(date) ?? date
}

export type ExpandedChartDialogProps = {
  open: boolean
  onClose: () => void
  ticker: string
  /** The label of `bars`: the display currency when they were converted. */
  currency: string | null
  bars: readonly OhlcPoint[]
  dailyBars?: readonly OhlcPoint[]
  dailyListingBars?: readonly OhlcPoint[]
  dailyResolution?: MarketResolution
  fullResolution?: MarketResolution
  /** The name of the listing's currency and its reported bars, for comparing currencies. */
  listingCurrency: string
  listingBars?: readonly OhlcPoint[]
  /** Set when `bars` are in a display currency: the indicators are asked in it too. */
  displayCurrency?: string | null
  /** A newly listed company: the daily year is the whole history, so ranges and ALL follow it. */
  wholeIsDaily?: boolean
  /** The range the overview chart shows when opened; the dialog falls back to ALL or 1Y. */
  initialRange?: ExpandedChartRange
  /** Line or candles, shared with the hero chart. */
  kind: ChartKind
  onKindChange: (kind: ChartKind) => void
  returnFocusRef: RefObject<HTMLElement | null>
}

/**
 * Mount only while open: each opening starts fresh at the default range.
 *
 * Full-screen price chart for one ticker: candles or a close line, volume,
 * zoom and pan, a reading crosshair, and two reader-drawn tools. Indicator
 * series draw only when the backend marks their adjusted basis ready.
 * Missing/stale indicators and the intraday ranges stay visible but disabled,
 * with their reason in the tooltip.
 */
export default function ExpandedChartDialog({ open, onClose, ticker, currency, bars: fullBars, dailyBars = EMPTY_BARS, dailyListingBars, dailyResolution = null, fullResolution = null, listingCurrency, listingBars, displayCurrency = null, wholeIsDaily = false, initialRange, kind, onKindChange, returnFocusRef }: ExpandedChartDialogProps) {
  const wholeDaily = wholeIsDaily && dailyResolution === 'daily' && dailyBars.length > 0
  // Only the ranges the history can fill; a newly listed company keeps the ranges the overview offers.
  const ranges = useMemo(() => {
    const all = availableRanges(fullBars)
    return wholeDaily
      ? rangesForHistory(all, { first: dailyBars[0]?.date ?? null, last: dailyBars.at(-1)?.date ?? null, sessions: dailyBars.length }) as ExpandedChartRange[]
      : all
  }, [fullBars, wholeDaily, dailyBars])
  const [range, setRange] = useState<ExpandedChartRange>(() =>
    wholeDaily ? (initialRange && ranges.includes(initialRange) ? initialRange : ranges.at(-1) ?? 'ALL') : '1Y')
  const bars = useMemo(() => barsForRange(range, fullBars, dailyBars, dailyResolution, wholeDaily), [range, fullBars, dailyBars, dailyResolution, wholeDaily])
  const resolution = bars === dailyBars ? dailyResolution : fullResolution
  const [events, setEvents] = useState<readonly EventMarker[] | null>([])
  const [eventsLoading, setEventsLoading] = useState(true)
  // Bumped by "Try again" on a failed events load.
  const [eventsAttempt, setEventsAttempt] = useState(0)
  // Coverage describes the complete converted history, independently of the selected resolution.
  const missingConversions = useMemo(() => displayCurrency && listingBars
    ? missingPriceConversions(listingBars, fullBars) : [], [displayCurrency, listingBars, fullBars])
  const [overlayPayload, setOverlayPayload] = useState<TechnicalChartPayload | null>(null)
  const [overlaysLoading, setOverlaysLoading] = useState(true)
  const [selectedIndicators, setSelectedIndicators] = useState<string[]>([])
  useEffect(() => {
    const controller = new AbortController()
    // In a display currency, price-unit indicators come converted at each day's rate; RSI does not change.
    const indicatorsQuery = displayCurrency ? `?${DISPLAY_CURRENCY_PARAM}=${encodeURIComponent(displayCurrency)}` : ''
    void browserRead(`/api/stocks/${encodeURIComponent(ticker)}/technical-series${indicatorsQuery}`, { cache: 'no-store', signal: controller.signal })
      .then(async response => response.ok ? response.json() as Promise<TechnicalChartPayload> : null)
      .then(payload => { if (!controller.signal.aborted) { setOverlayPayload(payload); setOverlaysLoading(false) } })
      .catch(() => { if (!controller.signal.aborted) { setOverlayPayload(null); setOverlaysLoading(false) } })
    return () => controller.abort()
  }, [ticker, displayCurrency])
  useEffect(() => {
    const controller = new AbortController()
    void browserRead(`/api/stocks/${encodeURIComponent(ticker)}/chart-events`, { cache: 'no-store', signal: controller.signal })
      .then(async response => response.ok ? response.json() as Promise<EventMarker[]> : null)
      .then(payload => { if (!controller.signal.aborted) { setEvents(Array.isArray(payload) ? payload : null); setEventsLoading(false) } })
      .catch(() => { if (!controller.signal.aborted) { setEvents(null); setEventsLoading(false) } })
    return () => controller.abort()
  }, [ticker, eventsAttempt])
  const readyOverlays = readyAdjustedOverlays(overlayPayload, bars)

  const [viewRequest, setViewRequest] = useState(() => ({ view: viewForRange(bars, range), id: 0 }))
  const [measure, setMeasure] = useState<ChartMeasure | null>(null)
  const [measuring, setMeasuring] = useState(false)
  const chartAreaRef = useRef<HTMLDivElement>(null)
  const [showVolume, setShowVolume] = useState(true)
  const [drawTool, setDrawTool] = useState<DrawingTool | null>(null)
  const [pending, setPending] = useState<ChartAnchor | null>(null)
  const [drawings, setDrawings] = useState<ChartDrawing[]>([])
  const [inspected, setInspected] = useState<number | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  // A failed events load, shown after the reader presses Events.
  const [eventsNotice, setEventsNotice] = useState(false)
  const [summary, setSummary] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const canvasFocusRef = useRef<HTMLCanvasElement | null>(null)
  const [showEvents, setShowEvents] = useState(false)
  // Comparing the price in several currencies replaces the price chart while on.
  const [comparing, setComparing] = useState(false)
  const compareBars = barsForRange(range, listingBars ?? fullBars, dailyListingBars ?? [], dailyResolution, wholeDaily)
  const compareCloses = useMemo(() => compareBars.map((item) => ({ date: item.date, value: item.close })), [compareBars])
  const compareStart = compareBars[rangeStartIndex(compareBars, range)]?.date ?? compareBars[0]?.date ?? ''
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null)
  const currentViewRef = useRef<ChartView>(viewRequest.view)
  // Each event on its trading day; events outside the loaded prices are left out.
  const placedEvents = useMemo(() => {
    const dates = bars.map((item) => item.date)
    return (events ?? []).flatMap((event) => {
      const index = markerBarIndex(dates, event.date)
      return index === null ? [] : [{ ...event, index }]
    })
  }, [bars, events])
  const chartEvents = useMemo<ChartEvent[]>(
    () => placedEvents.map(({ id, index, category }) => ({ id, index, category })),
    [placedEvents],
  )
  const selectedPosition = placedEvents.findIndex((event) => event.id === selectedEvent)
  const selected = selectedPosition >= 0 ? placedEvents[selectedPosition] : null
  // The close-to-close change on the session after the event's day (Spec: "efeito no dia seguinte").
  const selectedNextDay = selected ? nextSessionChange(bars.map((item) => item.close), selected.index) : null
  const closes = useMemo(() => bars.map((bar) => ({ date: bar.date, value: bar.close })), [bars])
  const measurement = measure ? measureBetween(closes, measure.first, measure.second) : null
  const formatChange = (value: number) => formatSignedMoney(value, currency)
  const currencyCode = currencyUnit(currency)?.currency ?? currency

  const onMeasure = useCallback((next: ChartMeasure | null, done: boolean) => {
    setMeasuring(!done && next !== null)
    if (done && (!next || Math.round(next.first) === Math.round(next.second))) {
      setMeasure(null)
      return
    }
    setMeasure(next)
  }, [])

  // A finished measurement stays until a tap outside the chart (or Escape on it).
  useEffect(() => {
    if (!measure || measuring) return
    const dismiss = (event: PointerEvent) => {
      if (chartAreaRef.current?.contains(event.target as Node)) return
      setMeasure(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [measure, measuring])
  const summaryTimer = useRef<number | null>(null)

  const requestRange = useCallback((next: ExpandedChartRange) => {
    setRange(next)
    const nextBars = barsForRange(next, fullBars, dailyBars, dailyResolution, wholeDaily)
    setViewRequest((current) => ({ view: viewForRange(nextBars, next), id: current.id + 1 }))
    // These interactions store bar indices; a resolution change gives them new meanings.
    setInspected(null)
    setMeasure(null)
    setPending(null)
    setDrawings([])
    setSelectedEvent(null)
  }, [fullBars, dailyBars, dailyResolution, wholeDaily])

  useEffect(() => () => {
    if (summaryTimer.current !== null) window.clearTimeout(summaryTimer.current)
  }, [])

  const onViewChange = useCallback((view: ChartView) => {
    currentViewRef.current = view
    if (summaryTimer.current !== null) window.clearTimeout(summaryTimer.current)
    summaryTimer.current = window.setTimeout(() => {
      const facts = summarizeVisible(bars, view)
      setSummary(
        facts
          ? `From ${formatDate(facts.firstDate)} to ${formatDate(facts.lastDate)}: close from ${formatMoney(facts.firstClose, currency)} to ${formatMoney(facts.lastClose, currency)}, high ${formatMoney(facts.high, currency)}, low ${formatMoney(facts.low, currency)}.`
          : '',
      )
    }, 400)
  }, [bars, currency])

  const chooseDrawTool = (tool: DrawingTool) => {
    const next = drawTool === tool ? null : tool
    setDrawTool(next)
    setPending(null)
    setEventsNotice(false)
    setStatus(next ? DRAWING_HELP[next] : null)
  }

  const onPick = useCallback((anchor: ChartAnchor) => {
    if (!drawTool) return
    if (!pending) {
      setPending(anchor)
      return
    }
    setDrawings((current) => [...current, { tool: drawTool, first: pending, second: anchor }])
    setAnnouncement(drawTool === 'fibonacci' ? 'Fibonacci levels drawn.' : 'Trend line drawn.')
    setPending(null)
    setDrawTool(null)
    setStatus(null)
  }, [drawTool, pending, setDrawings, setAnnouncement, setPending, setDrawTool, setStatus])

  /** Why an indicator is disabled, or null when its series are ready to draw. */
  const indicatorReason = (indicator: (typeof INDICATORS)[number]): string | null => {
    if (indicatorKeys(indicator.key).every(key => readyOverlays.some(series => series.key === key))) return null
    return overlaysLoading ? 'Loading' : `Not calculated for ${ticker}`
  }

  /** A disabled control pressed: its reason in the help line, nothing drawn. */
  const explainDisabled = (label: string, reason: string) => {
    setDrawTool(null)
    setPending(null)
    setEventsNotice(false)
    setStatus({ kind: 'info', title: label, body: reason })
  }

  const toggleIndicator = (indicator: (typeof INDICATORS)[number]) => {
    const reason = indicatorReason(indicator)
    if (reason) {
      explainDisabled(indicator.label, reason)
      return
    }
    const keys = indicatorKeys(indicator.key)
    setSelectedIndicators(current => keys.every(key => current.includes(key)) ? current.filter(key => !keys.includes(key)) : [...new Set([...current, ...keys])])
    setStatus(null)
    setEventsNotice(false)
  }

  // Choosing an event from the card brings it into view if it is off screen.
  const selectEventAt = (position: number) => {
    const event = placedEvents[position]
    if (!event) return
    setSelectedEvent(event.id)
    const view = currentViewRef.current
    if (event.index < view.from + 0.5 || event.index > view.to - 0.5) {
      setViewRequest((current) => ({ view: panView(view, event.index - (view.from + view.to) / 2, bars.length), id: current.id + 1 }))
    }
  }

  const toggleEvents = () => {
    if (events === null) {
      setStatus(null)
      setEventsNotice(true)
      return
    }
    // Turning the layer on marks the events; a card opens only for the one the reader picks.
    setShowEvents((value) => !value)
    setSelectedEvent(null)
  }

  const handleClose = () => {
    setDrawTool(null)
    setPending(null)
    setStatus(null)
    setEventsNotice(false)
    setInspected(null)
    onClose()
  }

  const shown = inspected ?? bars.length - 1
  const bar = bars[shown]
  const closeTone = !bar || bar.open === null ? undefined : bar.close >= bar.open ? styles.up : styles.down

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      labelledBy="expanded-chart-title"
      describedBy="expanded-chart-summary"
      initialFocusRef={canvasFocusRef}
      returnFocusRef={returnFocusRef}
      className={styles.dialog}
    >
      <div className={styles.layout}>
        <header className={styles.header}>
          <h2 id="expanded-chart-title" className={styles.title}>{ticker}</h2>
          <p className={styles.subtitle}>
            {comparing ? 'Compared across currencies · change since the start of the range' : `Price chart${resolution ? ` · ${resolution}` : ''}${currencyCode ? ` · ${currencyCode}` : ''} · ${ADJUSTED_PRICE_LABEL}`}
          </p>
          {missingConversions.length > 0 ? (
            <p className={styles.subtitle} role="status" data-conversion-coverage="">
              Full history is incomplete in {currencyCode}: {missingConversions.length} sessions have no currency conversion.
              {' '}The chart shows only converted sessions. Reported history in {listingCurrency} starts {formatDate(listingBars![0].date)}.
            </p>
          ) : null}
        </header>

        {comparing ? null : measurement ? (
          <div className={styles.legend}>
            <MeasureSummary measurement={measurement} formatChange={formatChange} inline />
          </div>
        ) : bar ? (
          <p className={styles.legend} data-expanded-chart-legend="">
            <span>{formatDate(bar.date)}</span>
            {bar.open !== null ? <span>O <b>{formatMoney(bar.open, currency)}</b></span> : null}
            {bar.high !== null ? <span>H <b>{formatMoney(bar.high, currency)}</b></span> : null}
            {bar.low !== null ? <span>L <b>{formatMoney(bar.low, currency)}</b></span> : null}
            <span>C <b className={closeTone}>{formatMoney(bar.close, currency)}</b></span>
            {showVolume && bar.volume !== null ? <span>Vol <b>{VOLUME_FORMAT.format(bar.volume)}</b></span> : null}
          </p>
        ) : null}

        <div ref={chartAreaRef} className={styles.chartArea} data-expanded-chart-canvas=""
          data-price-resolution={resolution ?? 'unknown'}
          data-price-dates={bars.map(bar => bar.date).join(',')}
          data-visible-price-count={bars.length - rangeStartIndex(bars, range)}>
          {comparing ? (
            <CurrencyCompare
              ticker={ticker}
              listing={listingCurrency}
              listingCloses={compareCloses}
              start={compareStart}
              initial={[listingCurrency, displayCurrency ?? (listingCurrency === 'USD' ? 'EUR' : 'USD')]}
            />
          ) : (
          <ExpandedPriceCanvas
            focusRef={canvasFocusRef}
            bars={bars}
            overlayPayload={overlayPayload}
            selectedIndicators={selectedIndicators}
            currency={currency}
            kind={kind}
            showVolume={showVolume}
            viewRequest={viewRequest}
            drawTool={drawTool}
            drawings={drawings}
            pending={pending}
            onPick={onPick}
            measure={measure}
            onMeasure={onMeasure}
            onInspect={setInspected}
            onViewChange={onViewChange}
            onReset={() => requestRange(range)}
            events={chartEvents}
            showEvents={showEvents}
            selectedEvent={selectedEvent}
            onSelectEvent={setSelectedEvent}
            ariaLabel={`${ticker} daily price chart. Use plus and minus to zoom and the arrow keys to move.`}
            describedBy="expanded-chart-summary"
          />
          )}
          {drawTool ? (
            <span className={styles.hint} aria-hidden="true">{pending ? 'Tap the second point' : 'Tap the first point'}</span>
          ) : null}
          <p className="sr-only" aria-live="polite">
            {measurement && !measuring ? describeMeasurement(measurement, formatChange) : ''}
          </p>
          <p id="expanded-chart-summary" className="sr-only" aria-live="polite">{summary}</p>
          <p className="sr-only" aria-live="polite">{announcement}</p>
        </div>

        {showEvents && !comparing ? (
          <div className={styles.eventCard} data-event-card="" aria-live="polite">
            {selected ? (
              <>
                <div className={styles.eventText}>
                  <p className={styles.eventMeta}>
                    <span className={styles.eventCategory} data-category={selected.category}>{EVENT_CATEGORY_LABEL[selected.category]}</span>
                    <time dateTime={selected.date}>{formatDate(selected.date)}</time>
                    <span data-event-next-day="" data-tone={selectedNextDay === null ? undefined : changeTone(formatSignedInstrumentValue(selectedNextDay, { kind: 'percent' }), 'price')}>
                      {selectedNextDay === null
                        ? 'Next day: not traded yet'
                        : `Next day ${formatSignedInstrumentValue(selectedNextDay, { kind: 'percent' })}`}
                    </span>
                  </p>
                  <p className={styles.eventTitle}>{selected.title}</p>
                  <p className={styles.eventPending} data-event-sentence=""><BeingBuiltBadge /> A sentence on what each event said is being added.</p>
                </div>
                <div className={styles.eventNav}>
                  <button type="button" className={styles.tool} onClick={() => selectEventAt(selectedPosition - 1)} disabled={selectedPosition <= 0} aria-label="Previous event">←</button>
                  <span className={styles.eventCount}>{selectedPosition + 1} / {placedEvents.length}</span>
                  <button type="button" className={styles.tool} onClick={() => selectEventAt(selectedPosition + 1)} disabled={selectedPosition >= placedEvents.length - 1} aria-label="Next event">→</button>
                </div>
              </>
            ) : placedEvents.length > 0 ? (
              // Nothing picked yet: the markers are on the chart, and the arrows reach them by keyboard.
              <div className={styles.eventNav}>
                <span className={styles.eventCount}>{placedEvents.length} {placedEvents.length === 1 ? 'event' : 'events'}</span>
                <button type="button" className={styles.tool} onClick={() => selectEventAt(0)} aria-label="First event">←</button>
                <button type="button" className={styles.tool} onClick={() => selectEventAt(placedEvents.length - 1)} aria-label="Latest event">→</button>
              </div>
            ) : (
              <p className={styles.eventTitle}>No company events are recorded for these prices.</p>
            )}
            <p className={styles.eventPending} data-events-pending=""><BeingBuiltBadge /> Insider trades are being added to this layer.</p>
          </div>
        ) : null}

        <div className={styles.controls}>
          <div className={styles.rangeGroup} role="group" aria-label="Chart range">
            {INTRADAY_RANGES.map((label) => (
              <button
                key={label}
                type="button"
                className={styles.unavailableRange}
                aria-disabled="true"
                title={INTRADAY_REASON}
                data-intraday-range={label}
                onClick={() => explainDisabled(label, INTRADAY_REASON)}
              >
                {label}
              </button>
            ))}
            <SegmentedControl
              options={ranges}
              value={range}
              onChange={requestRange}
              ariaLabel="Chart range"
              analyticsId="ticker_expanded_chart_range"
            />
          </div>
          <SegmentedControl<KindLabel>
            options={KIND_OPTIONS}
            value={kind === 'candles' ? 'Candles' : 'Line'}
            onChange={(label) => onKindChange(label === 'Candles' ? 'candles' : 'line')}
            ariaLabel="Chart type"
            analyticsId="ticker_expanded_chart_type"
          />
        </div>

        {eventsNotice ? (
          <div className={styles.notice} role="alert" data-chart-notice="chart.events.failed">
            <StatePrompt
              id="chart.events.failed"
              actions={(copy) => (
                <>
                  <button
                    type="button"
                    className={buttonClass({ variant: 'secondary', size: 'sm' })}
                    onClick={() => {
                      setEventsNotice(false)
                      setEventsLoading(true)
                      setEventsAttempt((attempt) => attempt + 1)
                    }}
                  >
                    {copy.primary}
                  </button>
                  <button type="button" className={buttonClass({ variant: 'ghost', size: 'sm' })} onClick={() => setEventsNotice(false)}>
                    {copy.secondary}
                  </button>
                </>
              )}
            />
          </div>
        ) : status ? (
          <div className={cn(styles.status, styles.statusInfo)} role="status">
            <div>
              <strong>{status.title}</strong> {status.body}
            </div>
            {!drawTool ? (
              <button type="button" className={styles.statusClose} onClick={() => setStatus(null)}>OK</button>
            ) : null}
          </div>
        ) : null}

        <div className={styles.tools} role="toolbar" aria-label="Chart tools">
          <button
            type="button"
            className={styles.tool}
            aria-pressed={comparing}
            data-compare-toggle=""
            onClick={() => {
              setComparing((value) => !value)
              setDrawTool(null)
              setPending(null)
              setStatus(null)
              setEventsNotice(false)
            }}
          >
            <span className={styles.toolDot} aria-hidden="true" />Compare currencies
          </button>
          {comparing ? null : (<>
          <button
            type="button"
            className={styles.tool}
            aria-pressed={showVolume}
            onClick={() => setShowVolume((value) => !value)}
          >
            <span className={styles.toolDot} aria-hidden="true" />Volume
          </button>
          <button
            type="button"
            className={cn(styles.tool, events === null && styles.unavailableTool)}
            aria-pressed={events === null ? undefined : showEvents}
            aria-disabled={events === null ? 'true' : undefined}
            title={events === null ? stateCopy('chart.events.failed').title : undefined}
            disabled={eventsLoading}
            data-events-toggle=""
            onClick={toggleEvents}
          >
            <span className={styles.toolDot} aria-hidden="true" />{eventsLoading ? 'Loading events…' : 'Events'}
          </button>
          <button type="button" className={cn(styles.tool, styles.drawTool)} aria-pressed={drawTool === 'fibonacci'} onClick={() => chooseDrawTool('fibonacci')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 5h18M3 10h18M3 14h18M3 19h18" /></svg>
            Fibonacci
          </button>
          <button type="button" className={cn(styles.tool, styles.drawTool)} aria-pressed={drawTool === 'trend'} onClick={() => chooseDrawTool('trend')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M4 19L20 5" /><circle cx="4" cy="19" r="2" /><circle cx="20" cy="5" r="2" /></svg>
            Trend line
          </button>
          {INDICATORS.map((indicator) => {
            const reason = indicatorReason(indicator)
            return (
              <button
                key={indicator.key}
                type="button"
                className={cn(styles.tool, reason && styles.unavailableTool)}
                aria-pressed={reason ? undefined : indicatorKeys(indicator.key).some(key => selectedIndicators.includes(key))}
                aria-disabled={reason ? 'true' : undefined}
                title={reason ?? undefined}
                data-indicator={indicator.key}
                onClick={() => toggleIndicator(indicator)}
              >
                <span className={styles.toolDot} aria-hidden="true" />{indicator.label}
              </button>
            )
          })}
          {drawings.length > 0 ? (
            <button
              type="button"
              className={styles.tool}
              onClick={() => {
                setDrawings([])
                setAnnouncement('Drawings cleared.')
              }}
            >
              Clear drawings
            </button>
          ) : null}
          </>)}
        </div>
      </div>
    </Dialog>
  )
}
