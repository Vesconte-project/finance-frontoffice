import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import type { PlotBox } from '@/lib/chart-labels'
import { barLayout, labelledIndexes, sparseAxis } from '@/lib/reported-bars'
import styles from './ReportedBars.module.css'

export type ReportedBar = {
  key: string
  value: number
  /** The value as written on the chart. */
  valueLabel: string
  /** Name under the bar in the wide drawing; omitted bars carry no name. */
  axisLabel?: string | null
  /** Shorter name for the compact drawing ('25 for 2025). */
  axisShort?: string | null
  highlighted?: boolean
  /** Worked out from other reported totals (a Q4 from the annual report): drawn hatched. */
  derived?: boolean
}

const WIDE: PlotBox = { width: 600, height: 250 }
const COMPACT: PlotBox = { width: 320, height: 230 }
/** The slim drawing is wider than tall, to fill a chart panel without towering. */
const SLIM_WIDE: PlotBox = { width: 600, height: 205 }

/** A bar with its data end rounded and its baseline end square. */
function barPath(x: number, y: number, width: number, height: number, negative: boolean): string {
  const r = Math.min(3, width / 2, height)
  if (r <= 0) return `M${x},${y}h${width}v${height}h${-width}Z`
  return negative
    ? `M${x},${y}h${width}v${height - r}q0,${r} ${-r},${r}h${-(width - 2 * r)}q${-r},0 ${-r},${-r}Z`
    : `M${x},${y + height}v${-(height - r)}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${height - r}Z`
}

function Plot({
  bars,
  box,
  variant,
  values,
  maxAxis,
  slim,
  ghosts = 0,
  ghostLabel,
}: {
  bars: readonly ReportedBar[]
  box: PlotBox
  variant: 'wide' | 'compact'
  values: 'all' | 'ends'
  maxAxis: number
  slim: boolean
  ghosts?: number
  ghostLabel?: string
}) {
  const maxBar = slim ? (variant === 'wide' ? 34 : 22) : variant === 'wide' ? 64 : 40
  // Locked periods: empty dashed slots before the first real bar. They are drawn, never valued:
  // the withheld rows never reached this reader, so the slots carry no number, date or height of theirs.
  const real = bars.map((bar) => bar.value)
  const ghostHeight = Math.max(0, Math.min(...real.filter((value) => value > 0), Number.POSITIVE_INFINITY)) * 0.7
  const all = barLayout([...Array.from({ length: ghosts }, () => (Number.isFinite(ghostHeight) ? ghostHeight : 0)), ...real], box, { maxBar, fill: slim ? 0.5 : 0.62 })
  const layout = { ...all, bars: all.bars.slice(ghosts) }
  const ghostBars = all.bars.slice(0, ghosts)
  const picked = bars.flatMap((bar, index) => (bar.highlighted ? [index] : []))
  const written = labelledIndexes(bars.length, values, picked)
  const named = bars.map((bar) => (variant === 'wide' ? bar.axisLabel : bar.axisShort ?? bar.axisLabel) ?? null)
  const namedIndexes = named.flatMap((name, index) => (name ? [index] : []))
  const shownNames = new Set([...sparseAxis(namedIndexes.length, maxAxis)].map((position) => namedIndexes[position]))
  // Labels are centred on their bar, except at the two ends of the chart, where
  // they align with the bar's outer edge so they stay on the plot.
  const along = (index: number): { x: number; anchor: 'start' | 'middle' | 'end' } => {
    const bar = layout.bars[index]
    if (bars.length > 1 && index === 0) return { x: bar.x, anchor: 'start' }
    if (bars.length > 1 && index === bars.length - 1) return { x: bar.x + bar.width, anchor: 'end' }
    return { x: bar.centre, anchor: 'middle' }
  }

  return (
    <ChartPlot
      box={box}
      variant={variant}
      labels={(
        <>
          {ghostBars.length > 0 && ghostLabel ? (
            <ChartLabel box={box} x={ghostBars[0].x} anchor="start" y={ghostBars[0].y - 6} baseline="end" tone="muted">
              <span data-locked-label="">{ghostLabel}</span>
            </ChartLabel>
          ) : null}
          {bars.map((bar, index) => written.has(index) ? (
            <ChartLabel
              key={`value-${bar.key}`}
              box={box}
              x={along(index).x}
              anchor={along(index).anchor}
              y={layout.bars[index].labelY}
              baseline={layout.bars[index].negative ? 'start' : 'end'}
              tone={bar.value < 0 ? 'down' : undefined}
              strong={Boolean(bar.highlighted)}
            >
              {bar.valueLabel}
            </ChartLabel>
          ) : null)}
          {bars.map((bar, index) => shownNames.has(index) ? (
            <ChartLabel key={`axis-${bar.key}`} box={box} x={along(index).x} anchor={along(index).anchor} y={layout.axisY} tone="muted">
              {named[index]}
            </ChartLabel>
          ) : null)}
        </>
      )}
    >
      <line className={styles.zero} x1={0} x2={box.width} y1={layout.zeroY} y2={layout.zeroY} />
      {ghostBars.length > 0 ? (
        <g aria-hidden="true" data-locked-periods={ghostBars.length}>
          {ghostBars.map((geometry, index) => (
            <rect key={`ghost-${index}`} className={styles.ghost} x={geometry.x} y={geometry.y} width={geometry.width} height={Math.max(geometry.height, 0.5)} rx={2} />
          ))}
        </g>
      ) : null}
      {bars.map((bar, index) => {
        const geometry = layout.bars[index]
        const shared = {
          className: styles.bar,
          'data-highlighted': bar.highlighted ? 'true' : undefined,
          'data-negative': geometry.negative ? 'true' : undefined,
          'data-derived': bar.derived ? 'true' : undefined,
        }
        return slim ? (
          <path key={bar.key} {...shared} d={barPath(geometry.x, geometry.y, geometry.width, Math.max(geometry.height, 0.5), geometry.negative)} />
        ) : (
          <rect key={bar.key} {...shared} x={geometry.x} y={geometry.y} width={geometry.width} height={Math.max(geometry.height, 0.5)} />
        )
      })}
    </ChartPlot>
  )
}

/**
 * Reported values as bars from a zero line, with the numbers written on them.
 * The wide drawing names every bar it can; the compact one, for narrow spaces,
 * writes fewer numbers and shorter names.
 */
export default function ReportedBars({
  bars,
  ariaLabel,
  values = { wide: 'all', compact: 'ends' },
  maxAxis = { wide: 10, compact: 5 },
  slim = false,
  compactLast,
  locked,
}: {
  bars: readonly ReportedBar[]
  ariaLabel: string
  values?: { wide: 'all' | 'ends'; compact: 'all' | 'ends' }
  maxAxis?: { wide: number; compact: number }
  /** Narrower bars with a rounded data end. */
  slim?: boolean
  /** The compact drawing keeps only the latest bars (quarters are four times denser). */
  compactLast?: number
  /** Locked periods drawn as empty slots before the first bar, with a short label. */
  locked?: { wide: number; compact: number; label: string }
}) {
  const compactBars = compactLast && bars.length > compactLast ? bars.slice(-compactLast) : bars
  return (
    <ChartFrame ariaLabel={ariaLabel} className={styles.frame}>
      <Plot key="wide" bars={bars} box={slim ? SLIM_WIDE : WIDE} variant="wide" values={values.wide} maxAxis={maxAxis.wide} slim={slim} ghosts={locked?.wide} ghostLabel={locked?.label} />
      <Plot key="compact" bars={compactBars} box={COMPACT} variant="compact" values={values.compact} maxAxis={maxAxis.compact} slim={slim} ghosts={locked?.compact} ghostLabel={locked?.label} />
    </ChartFrame>
  )
}
