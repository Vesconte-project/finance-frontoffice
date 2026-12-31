'use client'

/**
 * Revenue's Growth block (docs/design/quarterly-view-spec.md, section 4): one bar per
 * period, reported growth on the period a year earlier.
 *
 * Every figure, case, word and reason is a typed field the backend serves (ENG-397). With
 * served inflation each year's bar splits at a dark tick on that year's inflation and the gap
 * from tick to bar end is the served change after inflation (case table in the spec). Without
 * it the bars are plain, with no tick and no legend, and the hover label gives the served reason.
 *
 * Values appear only in the hover or tap label, which sits in a band reserved at the top of
 * the plot with a thin leader to its column. Only a clipped bar's true value and the
 * currency-change tag are drawn inside the plot. A period with no bar keeps an open circle on
 * zero and says why in its label.
 */
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import { formatFraction } from '@/lib/statement-reading'
import { Info } from 'lucide-react'
import MissingValue from '@/components/ui/MissingValue'
import { clipLimit, elevenMonthsNote, formatGrowth, hasPrices, inflationWords, lengthNote, paceWords, reasonWords, type CurrencyBreak, type GrowthPeriod, type Pace } from '@/lib/revenue-growth'
import fundamentalsStyles from './Fundamentals.module.css'
import styles from './PeriodCharts.module.css'

const signed = formatGrowth
const plain1 = (value: number) => `${value < 0 ? '-' : ''}${Math.abs(value * 100).toFixed(1)}%`
const yy = (year: number) => `'${String(year).slice(-2)}`

function periodName(p: GrowthPeriod, quarters: boolean) {
  return quarters ? `${p.quarter} FY${p.year}` : `FY${p.year}`
}

function niceStep(span: number): number {
  for (const step of [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2]) if (span / step <= 2.4) return step
  return 5
}

function Plot({ rows, box, compact, quarters, activeKey, setActive, breaks, latestKey, clip, hatchId }: {
  rows: GrowthPeriod[]; box: PlotBox; compact: boolean; quarters: boolean; activeKey: string | null
  setActive: (key: string | null) => void; breaks: CurrencyBreak[]; latestKey: string; clip: number | null; hatchId: string
}) {
  const bars = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const shownBar = (v: number) => (clip === null ? v : Math.max(-clip, Math.min(clip, v)))
  // The served case; a case without its served inflation draws plain.
  const kindOf = (r: GrowthPeriod) => (quarters || r.inflation === null ? 'none' : r.priceCase)
  // High inflation keeps a quiet tick at rest, so the inflation is visible there too.
  const lineValues = rows.flatMap((r) => (kindOf(r) === 'none' ? [] : [r.inflation as number]))
  const all = [...bars.map(shownBar), ...lineValues]
  const high = Math.max(0.02, ...all) * 1.06
  const low = Math.min(0, ...all) * 1.06
  const left = 30
  // A reserved band at the top of the plot holds the hover label, so it never hides a bar.
  const top = compact ? 84 : 62
  const bottom = box.height - 24
  const y = (v: number) => top + ((high - v) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - left - 4) / rows.length
  const width = Math.min(compact ? 18 : 22, slot * 0.62)
  const cx = (i: number) => left + slot * i + slot / 2
  const last = rows.length - 1
  const activeIndex = rows.findIndex((r) => r.key === activeKey)
  const step = niceStep(Math.max(high, -low))
  const grid = [1, 2, -1, -2].map((k) => k * step).filter((v) => v < high && v > low)
  // Axis labels: at most 9 (wide) or 5 (compact), always the last; quarters name each fiscal year's Q1.
  const every = Math.max(1, Math.ceil(rows.length / (compact ? 5 : 9)))
  const axis = (r: GrowthPeriod, i: number) => {
    if (quarters) return i === last ? `${r.quarter} ${yy(r.year)}` : r.quarter === 'Q1' && last - i > 2 && (compact && rows.length > 12 ? r.year % 2 === 0 : true) ? yy(r.year) : null
    return (last - i) % every === 0 ? (compact || rows.length > 12 ? yy(r.year) : String(r.year)) : null
  }
  const shownBreaks = breaks.flatMap((b) => {
    const i = rows.findIndex((r) => r.key === b.key)
    return i > 0 ? [{ ...b, i }] : []
  })
  // Hover/tap: the Revenue chart's label, above the column (its bar and the inflation point).
  const active = activeIndex >= 0 ? rows[activeIndex] : null
  const tag = active ? (() => {
    const kind = kindOf(active)
    const edge = activeIndex <= 1 ? 'start' : activeIndex >= rows.length - 2 ? 'end' : 'middle'
    const x = edge === 'start' ? cx(activeIndex) - width / 2 : edge === 'end' ? cx(activeIndex) + width / 2 : cx(activeIndex)
    const reason = active.growth === null ? (!quarters && active.reason === 'transition' && active.months ? `${active.months}-month fiscal year` : reasonWords(active.reason, quarters)) : null
    const g = active.growth
    const inf = active.inflation as number
    // Falling prices are said in words; when both fell, one line carries both.
    // Without an adjustment the label says why, in the served reason's words.
    const unadjusted = !quarters && g !== null && kind === 'none' ? inflationWords(active.inflationReason) : null
    const prices = kind === 'none' ? null
      : inf < 0 && g !== null && g < 0 && kind === 'above' ? `Prices fell ${plain1(-inf)}, revenue fell ${plain1(-g)}`
        : inf < 0 ? `Prices fell ${plain1(-inf)}` : `Inflation ${plain1(inf)}`
    return (
      <span className={styles.pointerTag} data-stack="" data-pointer-tag="" style={labelPosition(box, x, 2, edge, 'start')}>
        <span className={styles.tagHead}>
          <strong>{periodName(active, quarters)}</strong>
          {reason ? <em>{reason}</em> : <span className={styles.tagValue} data-negative={(g as number) < 0 ? 'true' : undefined}>{signed(g as number)}</span>}
        </span>
        {/* A quarter compared with one of another length: published, with the lengths named. */}
        {active.daysDiffer ? <span className={styles.tagLine} data-note="length">{lengthNote(active.daysDiffer)}</span> : null}
        {prices ? <span className={styles.tagLine} data-series="inflation">{prices}</span> : null}
        {unadjusted ? <span className={styles.tagLine} data-series="real" data-reason={active.inflationReason ?? undefined}>{unadjusted}</span> : null}
        {kind === 'high' ? <span className={styles.tagLine} data-series="real">High inflation: not adjusted</span> : null}
        {kind === 'in-line' ? <span className={styles.tagLine} data-series="real">In line with inflation</span> : null}
        {(kind === 'above' || kind === 'below') && active.afterInflation !== null ? <span className={styles.tagLine} data-series="real" data-tone={active.afterInflation < 0 ? 'down' : undefined}>{`After inflation ${signed(active.afterInflation)}`}</span> : null}
      </span>
    )
  })() : null
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {grid.map((g) => <ChartLabel key={`g-${g}`} box={box} x={left - 6} y={y(g)} anchor="end" tone="muted">{formatFraction(g)}</ChartLabel>)}
        <ChartLabel box={box} x={left - 6} y={y(0)} anchor="end" tone="muted">0</ChartLabel>
        {rows.map((r, i) => {
          const text = axis(r, i)
          return text ? <ChartLabel key={`a-${r.key}`} box={box} x={cx(i)} y={box.height - 6} tone={i === activeIndex ? undefined : 'muted'} strong={i === activeIndex}>{text}</ChartLabel> : null
        })}
        {rows.map((r, i) => (r.growth !== null && clip !== null && Math.abs(r.growth) > clip ? (
          r.growth > 0
            ? <ChartLabel key={`c-${r.key}`} box={box} x={cx(i)} y={y(clip) - 6} baseline="end" strong>{signed(r.growth)}</ChartLabel>
            : <ChartLabel key={`c-${r.key}`} box={box} x={cx(i) + width / 2 + 4} y={y(-clip) - 2} anchor="start" baseline="end" strong tone="down">{signed(r.growth)}</ChartLabel>
        ) : null))}
        {tag}
        {shownBreaks.map((b) => (
          <span key={`br-${b.key}`} className={styles.breakTag} style={labelPosition(box, left + slot * b.i + 3, top - 14, 'start', 'middle')}>{compact ? `${b.to} from ${yy(b.year)}` : `Reports in ${b.to} from ${b.year}`}</span>
        ))}
      </>
    )}>
      <defs>
        <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" className={styles.belowHatch} />
        </pattern>
      </defs>
      {grid.map((g) => <line key={`gl-${g}`} className={styles.gridLine} x1={left} x2={box.width} y1={y(g)} y2={y(g)} />)}
      {rows.map((r, i) => {
        if (r.growth === null) {
          return r.reason && r.reason !== 'first' ? <circle key={r.key} className={styles.noBar} cx={cx(i)} cy={y(0)} r={3} /> : null
        }
        const v = shownBar(r.growth)
        const clipped = clip !== null && Math.abs(r.growth) > clip
        const yTop = Math.min(y(0), y(v))
        const h = Math.max(0.5, Math.abs(y(v) - y(0)))
        const state = activeIndex < 0 ? undefined : i === activeIndex ? 'lit' : 'dim'
        const kind = kindOf(r)
        const latest = r.key === latestKey ? 'true' : undefined
        const x = cx(i) - width / 2
        const span = (from: number, to: number) => ({ x, width, y: Math.min(y(from), y(to)), height: Math.max(0.5, Math.abs(y(from) - y(to))) })
        const parts: Array<{ part: 'plain' | 'up-to' | 'above' | 'negative' | 'below'; box: ReturnType<typeof span> }> = []
        if (kind === 'none' || kind === 'high') parts.push({ part: r.growth < 0 ? 'negative' : 'plain', box: span(0, v) })
        else {
          const inf = r.inflation as number
          if (r.growth < 0) {
            parts.push({ part: 'negative', box: span(0, v) })
            if (inf > 0 && kind === 'below') parts.push({ part: 'below', box: span(0, inf) })
          } else if (inf < 0) {
            parts.push({ part: 'above', box: span(inf, v) })
          } else if (kind === 'above') {
            parts.push({ part: 'up-to', box: span(0, inf) }, { part: 'above', box: span(inf, v) })
          } else {
            parts.push({ part: 'up-to', box: span(0, v) })
            if (kind === 'below') parts.push({ part: 'below', box: span(v, inf) })
          }
        }
        const tick = kind === 'none' ? null : y(r.inflation as number)
        return (
          <g key={r.key} data-state={state} className={styles.growthGroup}>
            {parts.map((p) => (
              <rect key={p.part} className={p.part === 'below' ? styles.belowArea : styles.growthBar} data-part={p.part} data-negative={p.part === 'negative' ? 'true' : undefined}
                data-latest={latest} data-state={state} {...p.box} rx={p.part === 'below' ? 0 : 1.5} fill={p.part === 'below' ? `url(#${hatchId})` : undefined} />
            ))}
            {tick !== null ? <line className={styles.inflationTick} data-quiet={kind === 'high' ? 'true' : undefined} x1={x - 3} x2={x + width + 3} y1={tick} y2={tick} /> : null}
            {clipped ? (() => {
              const yb = r.growth > 0 ? yTop + 9 : yTop + h - 9
              return <path className={styles.clipMark} d={`M${cx(i) - width / 2 - 2},${yb + 2} L${cx(i) + width / 2 + 2},${yb - 3} M${cx(i) - width / 2 - 2},${yb + 6} L${cx(i) + width / 2 + 2},${yb + 1}`} />
            })() : null}
          </g>
        )
      })}
      <line className={styles.zero} x1={left} x2={box.width} y1={y(0)} y2={y(0)} />
      {active ? (() => {
        const k = kindOf(active)
        const ends = [y(0), ...(active.growth !== null ? [y(shownBar(active.growth))] : []), ...(k !== 'none' ? [y(active.inflation as number)] : [])]
        return <line className={styles.tagLeader} x1={cx(activeIndex)} x2={cx(activeIndex)} y1={8} y2={Math.min(...ends) - 4} />
      })() : null}
      {shownBreaks.map((b) => <line key={`bl-${b.key}`} className={styles.breakLine} x1={left + slot * b.i} x2={left + slot * b.i} y1={top - 6} y2={bottom + 4} />)}
      {rows.map((r, i) => (
        <rect key={`hit-${r.key}`} className={styles.pickSlot} x={left + slot * i} y={0} width={slot} height={box.height}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') setActive(r.key) }} onClick={() => setActive(activeKey === r.key ? null : r.key)} />
      ))}
    </ChartPlot>
  )
}

function Strip({ rows, start, end, onMove, wide, quarters }: { rows: GrowthPeriod[]; start: number; end: number; onMove: (end: number) => void; wide: boolean; quarters: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const box = { width: wide ? 600 : 320, height: 46 }
  const slot = (box.width - 4) / rows.length
  // The strip clips by the same rule as the plot.
  const values = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const cap = clipLimit(values) ?? Math.max(0.01, ...values.map(Math.abs))
  const base = 22
  const x = (i: number) => 2 + slot * i
  const span = end - start + 1
  const move = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    onMove(Math.round(ratio * rows.length + span / 2 - 0.5))
  }
  const onKey = (event: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageUp: -5, PageDown: 5 }
    if (event.key in steps) onMove(end + steps[event.key])
    else if (event.key === 'Home') onMove(span - 1)
    else if (event.key === 'End') onMove(rows.length - 1)
    else return
    event.preventDefault()
  }
  const marks = rows.flatMap((r, i) => ((quarters ? r.quarter === 'Q1' && r.year % (wide ? 2 : 4) === 0 : r.year % (wide ? 5 : 10) === 0) ? [{ r, i }] : []))
  const name = (r: GrowthPeriod) => (quarters ? `${r.quarter} FY${r.year}` : `FY${r.year}`)
  return (
    <div className={styles.overview} ref={ref} tabIndex={0} role="slider" aria-label={quarters ? 'Quarters shown' : 'Years shown'} aria-valuemin={span - 1} aria-valuemax={rows.length - 1} aria-valuenow={end}
      aria-valuetext={`${name(rows[start])} to ${name(rows[end])}`} onKeyDown={onKey}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }} onPointerMove={(e) => { if (e.buttons) move(e.clientX) }}>
      <ChartPlot box={box} variant="any" labels={<>{marks.map(({ r, i }) => <ChartLabel key={r.key} box={box} x={x(i)} anchor="start" y={box.height - 1} baseline="end" tone="muted">{yy(r.year)}</ChartLabel>)}</>}>
        <line className={styles.zero} x1={2} x2={box.width - 2} y1={base} y2={base} />
        {rows.map((r, i) => {
          if (r.growth === null) return null
          const h = Math.min(1, Math.abs(r.growth) / cap) * (r.growth >= 0 ? 17 : 8)
          return <rect key={r.key} className={styles.mini} data-in={i >= start && i <= end ? 'true' : undefined} data-negative={r.growth < 0 ? 'true' : undefined} x={x(i) + slot * 0.15} y={r.growth >= 0 ? base - h : base} width={slot * 0.7} height={Math.max(0.5, h)} />
        })}
        <rect className={styles.brush} x={x(start)} y={1} width={slot * span} height={base + 4} rx={3} />
      </ChartPlot>
    </div>
  )
}

/**
 * Both drawings are rendered, wide and compact, and the block's own width picks one with a
 * container query (as ChartFrame does for its plots), so a phone never paints the wide window
 * first. Both share the window's position, which the block holds; each keeps its own pick.
 */
function GrowthChart({ rows, breaks, quarters, end, setEnd }: { rows: GrowthPeriod[]; breaks: CurrencyBreak[]; quarters: boolean; end: number; setEnd: (end: number) => void }) {
  return (
    <div className={styles.growthChart} data-growth-chart="">
      <GrowthView rows={rows} breaks={breaks} quarters={quarters} wide end={end} setEnd={setEnd} />
      <GrowthView rows={rows} breaks={breaks} quarters={quarters} wide={false} end={end} setEnd={setEnd} />
    </div>
  )
}

/** The periods one drawing shows when its window ends at `end`. */
function drawnWindow(rows: GrowthPeriod[], end: number, quarters: boolean, wide: boolean) {
  const span = Math.min(rows.length, quarters ? (wide ? 20 : 8) : (wide ? 18 : 9))
  const clamp = (v: number) => Math.min(rows.length - 1, Math.max(span - 1, v))
  const shownEnd = clamp(end)
  const start = shownEnd - span + 1
  return { span, clamp, start, shownEnd, shown: rows.slice(start, shownEnd + 1) }
}

function GrowthView({ rows, breaks, quarters, wide, end, setEnd }: {
  rows: GrowthPeriod[]; breaks: CurrencyBreak[]; quarters: boolean; wide: boolean; end: number; setEnd: (end: number) => void
}) {
  const hatchId = `gh-${useId().replace(/:/g, '')}`
  const [active, setActive] = useState<string | null>(null)
  const { span, clamp, start, shownEnd, shown } = drawnWindow(rows, end, quarters, wide)
  const latest = rows.at(-1)
  // Clipping is decided on the shown bars.
  const clip = clipLimit(shown.flatMap((r) => (r.growth === null ? [] : [r.growth])))
  if (!latest) return null
  const box: PlotBox = wide ? { width: 600, height: 232 } : { width: 320, height: 256 }
  return (
    <div className={styles.growthView} data-growth-variant={wide ? 'wide' : 'compact'} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }}>
      {/* Names only, under the title, one line at 390 px; only what the window draws. */}
      {(() => {
        if (quarters) return null
        const kinds = shown.map((r) => (r.inflation === null ? 'none' : r.priceCase))
        if (!kinds.some((k) => k === 'above' || k === 'below' || k === 'in-line')) return null
        const below = shown.some((r, i) => kinds[i] === 'below' && (r.inflation as number) > 0)
        return (
          <p className={styles.growthLegend} aria-hidden="true">
            {/* Short names on phones so three fit with the normal gutter. */}
            <span data-key="below"><span className={styles.long}>Up to inflation</span><span className={styles.short}>Inflation</span></span>
            <span data-key="above"><span className={styles.long}>Above inflation</span><span className={styles.short}>Above</span></span>
            {below ? <span data-key="hatch"><span className={styles.long}>Below inflation</span><span className={styles.short}>Below</span></span> : null}
          </p>
        )
      })()}
      <ChartFrame ariaLabel={`${quarters ? 'Revenue growth on the same quarter a year earlier' : 'Revenue growth on the year before'}, ${periodName(shown[0], quarters)} to ${periodName(shown.at(-1)!, quarters)}${!quarters && hasPrices(rows) ? ', split at each year\'s inflation' : ''}`} className={styles.frame}>
        <Plot rows={shown} box={box} compact={!wide} quarters={quarters} activeKey={active} setActive={setActive} breaks={breaks} latestKey={latest.key} clip={clip} hatchId={hatchId} />
      </ChartFrame>
      {rows.length > span ? <Strip rows={rows} start={start} end={shownEnd} onMove={(v) => setEnd(clamp(v))} wide={wide} quarters={quarters} /> : null}
    </div>
  )
}

const METHOD = 'Inflation compares average consumer prices in the reporting currency’s area with the same months a year earlier. ‘After inflation’ shows whether reported growth beat it; it is not a measure of units sold.'

/**
 * The block under Revenue's main chart. Header: the latest growth figure and period, the served
 * growth after inflation (Years; a dashed mark with the served reason when it is not served for a
 * year with growth), and the served pace word. The method sentence, the drawn years
 * whose inflation covers eleven months and the served reason a pace word is withheld sit behind
 * the ⓘ.
 */
export function GrowthBlock({ rows, breaks, pace, quarters = false }: { rows: GrowthPeriod[]; breaks: CurrencyBreak[]; pace: Pace; quarters?: boolean }) {
  const tipId = `growth-method-${useId().replace(/:/g, '')}`
  const [end, setEnd] = useState(rows.length - 1)
  if (rows.length < 2) return null
  const latest = rows.at(-1)!
  const prices = !quarters && hasPrices(rows)
  const word = pace.word
  const gap = word ? null : paceWords(pace.reason, quarters)
  const real = quarters ? null : latest.afterInflation
  // A year with growth but no adjustment: the slot keeps a dashed mark with the served reason.
  const unadjusted = !quarters && real === null && latest.growth !== null ? inflationWords(latest.inflationReason) : null
  const when = quarters ? `${latest.quarter} FY${latest.year} on a year earlier` : `in fiscal ${latest.year}`
  return (
    <section className={`${fundamentalsStyles.chartPanel} ${styles.block} ${styles.growthBlock}`} data-block="growth" aria-label="Growth">
      <div className={styles.blockHead}>
        <h3 className={styles.blockTitle}>
          Growth
          {prices || gap ? (
            <span className={styles.methodInfo}>
              <button type="button" className={styles.methodButton} aria-label={prices ? 'About growth after inflation' : 'About the pace word'} aria-describedby={tipId}>
                <Info size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <span id={tipId} role="tooltip" className={styles.methodTip}>
                {prices ? METHOD : null}
                {prices ? (['wide', 'compact'] as const).map((variant) => {
                  const note = elevenMonthsNote(drawnWindow(rows, end, quarters, variant === 'wide').shown)
                  return note ? <span key={variant} className={styles.monthsNote} data-note="months" data-drawn={variant}>{note}</span> : null
                }) : null}
                {gap ? <span className={styles.methodGap}>{gap}</span> : null}
              </span>
            </span>
          ) : null}
        </h3>
        <p className={styles.blockFigure}>
          {latest.growth === null ? <MissingValue variant="label" reason={reasonWords(latest.reason, quarters)} subject={`Growth in ${quarters ? `${latest.quarter} FY${latest.year}` : `fiscal ${latest.year}`}`} /> : <strong className={latest.growth < 0 ? styles.down : undefined}>{signed(latest.growth)}</strong>}
          {/* Two groups; on a narrow block the second wraps whole, so no line ends on a separator. */}
          <span className={styles.figureText}>
            <span className={styles.figureGroup}>{when}</span>
            {real !== null || unadjusted || word ? (
              <span className={styles.figureGroup} data-second="">
                {real !== null ? <span className={styles.afterInflation} data-tone={real < 0 ? 'down' : undefined}>{`${signed(real)} after inflation`}</span> : null}
                {unadjusted ? <span className={styles.afterInflation} data-after-inflation="missing"><MissingValue reason={unadjusted} subject={`Growth after inflation in fiscal ${latest.year}`} />{' after inflation'}</span> : null}
                {(real !== null || unadjusted) && word ? ' · ' : null}
                {word ? <b className={styles.growthWord} data-word={word}>{word}</b> : null}
              </span>
            ) : null}
          </span>
        </p>
      </div>
      <GrowthChart rows={rows} breaks={breaks} quarters={quarters} end={end} setEnd={setEnd} />
    </section>
  )
}

/** Quarters, when no quarterly growth is served for the company: the block says "Years only". */
export function GrowthYearsOnly() {
  return (
    <section className={`${fundamentalsStyles.chartPanel} ${styles.block}`} data-block="growth" data-years-only="" aria-label="Growth">
      <div className={styles.blockHead}>
        <h3 className={styles.blockTitle}>Growth</h3>
        <span className={styles.mark} data-annual-only="">Years only</span>
      </div>
    </section>
  )
}
