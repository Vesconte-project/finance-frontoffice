'use client'

/**
 * Client pieces of the quarterly design exploration (`?qv=a|b|c`). PROTOTYPE:
 * the variant the founder picks is rebuilt properly; the others are deleted.
 */
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState, type CSSProperties, type ReactNode } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import ReportedBars, { type ReportedBar } from '@/components/stocks/research/ReportedBars'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { PlotBox } from '@/lib/chart-labels'
import { barLayout } from '@/lib/reported-bars'
import styles from './Quarterly.module.css'

export const PERIOD_OPTIONS = ['Years', 'Quarters'] as const
type PeriodOption = (typeof PERIOD_OPTIONS)[number]

/** A: one switch for the page; the choice lives in the address (`?period=quarterly`). */
export function PagePeriodSwitch({ quarterly, available }: { quarterly: boolean; available: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  if (!available) return <p className={styles.pageSwitch} data-period-switch="none"><span className={styles.mark}>Reports yearly</span></p>
  return (
    <div className={styles.pageSwitch} data-period-switch="page">
      <SegmentedControl
        options={PERIOD_OPTIONS}
        value={quarterly ? 'Quarters' : 'Years'}
        ariaLabel="Statement periods"
        onChange={(next: PeriodOption) => {
          const params = new URLSearchParams(search.toString())
          if (next === 'Quarters') params.set('period', 'quarterly')
          else params.delete('period')
          router.replace(`${pathname}?${params}`, { scroll: false })
        }}
      />
    </div>
  )
}

export type PeriodBarsView = {
  bars: ReportedBar[]
  ariaLabel: string
  compactLast?: number
  values?: { wide: 'all' | 'ends'; compact: 'all' | 'ends' }
  locked?: { wide: number; compact: number; label: string }
  note?: ReactNode
}

/** B: the chart's own Years/Quarters switch, beside the chart it changes. */
export function ChartPeriodSwitch({ annual, quarterly, id }: { annual: ReactNode; quarterly: ReactNode | null; id: string }) {
  const [view, setView] = useState<PeriodOption>('Years')
  if (!quarterly) return <>{annual}</>
  return (
    <div className={styles.chartSwitchWrap} data-period-switch="chart">
      <div className={styles.chartSwitch}>
        <SegmentedControl options={PERIOD_OPTIONS} value={view} onChange={setView} ariaLabel={`${id}: periods`} />
      </div>
      {view === 'Years' ? annual : quarterly}
    </div>
  )
}

export function PeriodBars({ view }: { view: PeriodBarsView }) {
  return (
    <>
      <ReportedBars key="bars" slim bars={view.bars} ariaLabel={view.ariaLabel} compactLast={view.compactLast} values={view.values} locked={view.locked} />
      {view.note ? <div key="note">{view.note}</div> : null}
    </>
  )
}

export type StackYear = {
  key: string
  /** Axis names: "2025", "'25". */
  axisLabel: string
  axisShort: string
  /** The reported annual total written on top; null for a year still in progress. */
  totalLabel: string | null
  /** For a year in progress: the quarters it has so far ("Q1–Q3"). */
  partialLabel: string | null
  /** Height of the bar: the annual total, or the reported quarters so far. */
  height: number
  quarters: Array<{ quarter: string; value: number; label: string; derived: boolean }>
  highlighted?: boolean
}

const STACK_WIDE: PlotBox = { width: 600, height: 205 }
const STACK_COMPACT: PlotBox = { width: 320, height: 230 }
const SHADE: Record<string, number> = { Q1: 0.34, Q2: 0.5, Q3: 0.66, Q4: 0.84 }

function StackPlot({ years, box, variant, ghosts, ghostLabel }: { years: StackYear[]; box: PlotBox; variant: 'wide' | 'compact'; ghosts: number; ghostLabel?: string }) {
  const positives = years.map((year) => year.height).filter((value) => value > 0)
  const ghostHeight = positives.length ? Math.min(...positives) * 0.7 : 0
  const all = barLayout([...Array.from({ length: ghosts }, () => ghostHeight), ...years.map((year) => year.height)], box, { maxBar: variant === 'wide' ? 34 : 22, fill: 0.5 })
  const ghostBars = all.bars.slice(0, ghosts)
  const bars = all.bars.slice(ghosts)
  const writeAll = variant === 'wide'
  return (
    <ChartPlot
      box={box}
      variant={variant}
      labels={(
        <>
          {ghostBars.length > 0 && ghostLabel ? (
            <ChartLabel box={box} x={ghostBars[0].x} anchor="start" baseline="end" y={ghostBars[0].y - 6} tone="muted">{ghostLabel}</ChartLabel>
          ) : null}
          {years.map((year, index) => {
            const last = index === years.length - 1
            if (!writeAll && !last && index !== 0) return null
            const text = year.totalLabel ?? year.partialLabel
            return text ? (
              <ChartLabel key={`v-${year.key}`} box={box} x={bars[index].centre} y={bars[index].labelY} baseline="end" strong={Boolean(year.highlighted)} tone={year.totalLabel ? undefined : 'muted'}>
                {text}
              </ChartLabel>
            ) : null
          })}
          {years.map((year, index) => (variant === 'wide' || index % 2 === (years.length - 1) % 2) ? (
            <ChartLabel key={`a-${year.key}`} box={box} x={bars[index].centre} y={all.axisY} tone="muted">
              {variant === 'wide' ? year.axisLabel : year.axisShort}
            </ChartLabel>
          ) : null)}
        </>
      )}
    >
      <line className={styles.zero} x1={0} x2={box.width} y1={all.zeroY} y2={all.zeroY} />
      {ghostBars.map((geometry, index) => (
        <rect key={`g-${index}`} className={styles.ghost} x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} rx={2} aria-hidden="true" />
      ))}
      {years.map((year, index) => {
        const geometry = bars[index]
        let base = all.zeroY
        return (
          <g key={year.key} data-stack-year={year.key} data-partial={year.partialLabel ? 'true' : undefined}>
            {year.quarters.length === 0 ? (
              <rect className={styles.solid} x={geometry.x} y={geometry.y} width={geometry.width} height={Math.max(0.5, geometry.height)} />
            ) : year.quarters.map((quarter) => {
              const height = year.height > 0 ? (quarter.value / year.height) * geometry.height : 0
              base -= height
              return (
                <rect
                  key={quarter.quarter}
                  className={styles.segment}
                  data-derived={quarter.derived ? 'true' : undefined}
                  style={{ '--shade': SHADE[quarter.quarter] ?? 0.6 } as CSSProperties}
                  x={geometry.x}
                  y={base}
                  width={geometry.width}
                  height={Math.max(0.5, height)}
                >
                  <title>{quarter.label}</title>
                </rect>
              )
            })}
          </g>
        )
      })}
    </ChartPlot>
  )
}

/** C: each year's bar split into its quarters; a year in progress shows the quarters it has. */
export function QuarterStackBars({ years, ariaLabel, locked, derivedNote }: { years: StackYear[]; ariaLabel: string; locked?: { wide: number; compact: number; label: string }; derivedNote: boolean }) {
  const anyQuarters = years.some((year) => year.quarters.length > 0)
  return (
    <>
      <ChartFrame ariaLabel={ariaLabel} className={styles.stackFrame}>
        <StackPlot key="wide" years={years} box={STACK_WIDE} variant="wide" ghosts={locked?.wide ?? 0} ghostLabel={locked?.label} />
        <StackPlot key="compact" years={years.slice(-6)} box={STACK_COMPACT} variant="compact" ghosts={locked?.compact ?? 0} ghostLabel={locked?.label} />
      </ChartFrame>
      {anyQuarters ? (
        <p className={styles.key} data-quarter-key="">
          {['Q1', 'Q2', 'Q3', 'Q4'].map((quarter) => (
            <span key={quarter} className={styles.keyItem}><span className={styles.swatch} style={{ '--shade': SHADE[quarter] } as CSSProperties} />{quarter}</span>
          ))}
          {derivedNote ? <span className={styles.keyItem}><span className={styles.swatch} data-derived="true" />Worked out</span> : null}
        </p>
      ) : null}
    </>
  )
}
