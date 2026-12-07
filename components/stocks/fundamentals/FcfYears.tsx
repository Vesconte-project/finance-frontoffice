'use client'

/**
 * Quarterly exploration, round 3 (`?qv=3&fcf=`): free cash flow in Years. PROTOTYPE.
 *
 * Round 2 stacked the quarters of a series that goes below zero, with a tick for the
 * year; the founder could not read it. A reader needs the year's figure first, then
 * which quarters added or took cash away. Three answers:
 * - `grouped`: four thin quarter bars in each year's slot on one zero line, the year written over them;
 * - `bridge`: plain year bars; the selected year opens as a four-step bridge beside them;
 * - `plain`: plain year bars; quarters only in the page's Quarters view.
 * Every figure is reported (or a reported total less reported quarters, flagged).
 */
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import ReportedBars from '@/components/stocks/research/ReportedBars'
import type { PlotBox } from '@/lib/chart-labels'
import { formatChartMoney } from '@/lib/currency'
import type { YearRow } from './PeriodCharts'
import styles from './PeriodCharts.module.css'

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const
const SHADE: Record<string, number> = { Q1: 0.2, Q2: 0.46, Q3: 0.72, Q4: 1 }
const yy = (year: number) => `'${String(year).slice(-2)}`

function signedMoney(value: number, currency: string): string {
  const text = formatChartMoney(Math.abs(value), currency) ?? ''
  return value < 0 ? `−${text}` : `+${text}`
}

/* ------------------------------------------------------------------ (i) grouped */

function GroupedPlot({ rows, currency, box, compact }: { rows: YearRow[]; currency: string; box: PlotBox; compact: boolean }) {
  const shown = compact ? rows.slice(-5) : rows
  const values = shown.flatMap((row) => row.quarters.map((q) => q.value))
  const high = Math.max(0, ...values) * 1.1
  const low = Math.min(0, ...values) * 1.1
  const top = 30
  const bottom = box.height - 30
  const y = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / shown.length
  const inner = slot * 0.78
  const bar = Math.min(compact ? 9 : 7, (inner / 4) * 0.78)
  const step = inner / 4
  const x0 = (index: number) => 4 + slot * index + (slot - inner) / 2
  const last = shown.length - 1
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {shown.map((row, index) => {
          const total = row.total
          if (total === null) return <ChartLabel key={`t-${row.year}`} box={box} x={x0(index) + inner / 2} y={top - 6} baseline="end" tone="muted">so far</ChartLabel>
          return (
            <ChartLabel key={`t-${row.year}`} box={box} x={x0(index) + inner / 2} y={top - 6} baseline="end" strong={index === last || total < 0} tone={total < 0 ? 'down' : undefined}>
              {formatChartMoney(total, currency)}
            </ChartLabel>
          )
        })}
        {shown.map((row, index) => (compact || (last - index) % 2 === 0 || index === last ? (
          <ChartLabel key={`a-${row.year}`} box={box} x={x0(index) + inner / 2} y={box.height - 10} tone="muted">{compact ? `FY${yy(row.year)}` : String(row.year)}</ChartLabel>
        ) : null))}
      </>
    )}>
      {shown.map((row, index) => (
        <rect key={`slot-${row.year}`} className={styles.groupSlot} data-odd={index % 2 ? 'true' : undefined} x={4 + slot * index} y={top - 2} width={slot} height={bottom - top + 4} />
      ))}
      <line className={styles.zero} x1={0} x2={box.width} y1={y(0)} y2={y(0)} />
      {shown.map((row, index) => QUARTERS.map((quarter, q) => {
        const point = row.quarters.find((p) => p.quarter === quarter)
        if (!point) return null
        return (
          <rect key={`${row.year}-${quarter}`} className={styles.groupBar} data-negative={point.value < 0 ? 'true' : undefined} data-quarter={quarter}
            style={{ '--shade': SHADE[quarter] } as CSSProperties}
            x={x0(index) + step * q + (step - bar) / 2} y={Math.min(y(0), y(point.value))} width={bar} height={Math.max(0.5, Math.abs(y(point.value) - y(0)))} rx={1}>
            <title>{`${quarter} FY${row.year}: ${formatChartMoney(point.value, currency)}`}</title>
          </rect>
        )
      }))}
    </ChartPlot>
  )
}

export function FcfGrouped({ rows, currency }: { rows: YearRow[]; currency: string }) {
  return (
    <ChartFrame ariaLabel="Free cash flow by fiscal year, with each year's four quarters side by side" className={styles.frame}>
      <GroupedPlot key="wide" rows={rows} currency={currency} box={{ width: 600, height: 236 }} compact={false} />
      <GroupedPlot key="compact" rows={rows} currency={currency} box={{ width: 320, height: 240 }} compact />
    </ChartFrame>
  )
}

/* ------------------------------------------------------------------ (ii) bridge */

function YearBars({ rows, selected, currency, box, compact, onPick }: { rows: YearRow[]; selected: number; currency: string; box: PlotBox; compact: boolean; onPick: (year: number) => void }) {
  const full = rows.filter((row) => row.total !== null)
  const shown = compact ? full.slice(-6) : full
  const totals = shown.map((row) => row.total ?? 0)
  const high = Math.max(0, ...totals) * 1.12
  const low = Math.min(0, ...totals) * 1.4
  const top = 24
  const bottom = box.height - 28
  const y = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / shown.length
  const width = Math.min(compact ? 24 : 26, slot * 0.6)
  const cx = (index: number) => 4 + slot * index + slot / 2
  const last = shown.length - 1
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {shown.map((row, index) => {
          if (row.total === null) return null
          const on = row.year === selected
          const show = on || index === last || row.total < 0 || (!compact && (last - index) % 3 === 0)
          return show ? (
            <ChartLabel key={`v-${row.year}`} box={box} x={cx(index)} y={row.total < 0 ? y(row.total) + 4 : y(row.total) - 4} baseline={row.total < 0 ? 'start' : 'end'} strong={on} tone={row.total < 0 ? 'down' : undefined}>
              {formatChartMoney(row.total, currency)}
            </ChartLabel>
          ) : null
        })}
        {shown.map((row, index) => (compact || (last - index) % 3 === 0 || row.year === selected ? (
          <ChartLabel key={`a-${row.year}`} box={box} x={cx(index)} y={box.height - 10} tone={row.year === selected ? undefined : 'muted'} strong={row.year === selected}>{compact ? yy(row.year) : String(row.year)}</ChartLabel>
        ) : null))}
      </>
    )}>
      <line className={styles.zero} x1={0} x2={box.width} y1={y(0)} y2={y(0)} />
      {shown.map((row, index) => (row.total === null ? null : (
        <g key={row.year}>
          <rect className={styles.pickSlot} x={4 + slot * index} y={0} width={slot} height={box.height} onClick={() => onPick(row.year)} onPointerEnter={(event) => { if (event.pointerType === 'mouse' && row.quarters.length === 4) onPick(row.year) }} />
          <rect className={styles.yearBar} data-negative={row.total < 0 ? 'true' : undefined} data-selected={row.year === selected ? 'true' : undefined} x={cx(index) - width / 2} y={Math.min(y(0), y(row.total))} width={width} height={Math.max(0.5, Math.abs(y(row.total) - y(0)))} rx={2} />
        </g>
      )))}
    </ChartPlot>
  )
}

/** Four steps from zero to the year's figure: each quarter adds or takes away. */
function BridgePlot({ row, currency, box, compact }: { row: YearRow; currency: string; box: PlotBox; compact: boolean }) {
  const steps = QUARTERS.map((quarter) => row.quarters.find((q) => q.quarter === quarter)!).filter(Boolean)
  let running = 0
  const bars = steps.map((point) => {
    const from = running
    running += point.value
    return { point, from, to: running }
  })
  const total = row.total ?? running
  const levels = [0, total, ...bars.flatMap((b) => [b.from, b.to])]
  const high = Math.max(...levels) * 1.1 || 1
  const low = Math.min(...levels) * 1.3
  const top = 26
  const bottom = box.height - 46
  const y = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / 5
  const width = Math.min(compact ? 34 : 30, slot * 0.6)
  const cx = (index: number) => 4 + slot * index + slot / 2
  return (
    <ChartPlot box={box} variant="any" labels={(
      <>
        {bars.map((b, index) => (
          <ChartLabel key={`v-${b.point.quarter}`} box={box} x={cx(index)} y={b.point.value < 0 ? y(Math.min(b.from, b.to)) + 4 : y(Math.max(b.from, b.to)) - 4} baseline={b.point.value < 0 ? 'start' : 'end'} tone={b.point.value < 0 ? 'down' : 'up'}>
            {signedMoney(b.point.value, currency)}
          </ChartLabel>
        ))}
        <ChartLabel box={box} x={cx(4)} y={total < 0 ? y(total) + 4 : y(total) - 4} baseline={total < 0 ? 'start' : 'end'} strong tone={total < 0 ? 'down' : undefined}>{formatChartMoney(total, currency)}</ChartLabel>
        {bars.map((b, index) => <ChartLabel key={`a-${b.point.quarter}`} box={box} x={cx(index)} y={box.height - 10} tone="muted">{b.point.quarter}</ChartLabel>)}
        <ChartLabel box={box} x={cx(4)} y={box.height - 10} strong>{`FY${yy(row.year)}`}</ChartLabel>
      </>
    )}>
      <line className={styles.zero} x1={0} x2={box.width} y1={y(0)} y2={y(0)} />
      {bars.map((b, index) => (
        <g key={b.point.quarter}>
          {index > 0 ? <line className={styles.bridgeLink} x1={cx(index - 1) + width / 2} x2={cx(index) - width / 2} y1={y(b.from)} y2={y(b.from)} /> : null}
          <rect className={styles.bridgeStep} data-negative={b.point.value < 0 ? 'true' : undefined} x={cx(index) - width / 2} y={y(Math.max(b.from, b.to))} width={width} height={Math.max(1, Math.abs(y(b.to) - y(b.from)))} rx={1.5} />
        </g>
      ))}
      <line className={styles.bridgeLink} x1={cx(3) + width / 2} x2={cx(4) - width / 2} y1={y(running)} y2={y(running)} />
      <rect className={styles.yearBar} data-selected="true" data-negative={total < 0 ? 'true' : undefined} x={cx(4) - width / 2} y={Math.min(y(0), y(total))} width={width} height={Math.max(0.5, Math.abs(y(total) - y(0)))} rx={2} />
    </ChartPlot>
  )
}

export function FcfBridge({ rows, currency }: { rows: YearRow[]; currency: string }) {
  const full = rows.filter((row) => row.total !== null && row.quarters.length === 4)
  const [selected, setSelected] = useState(full.at(-1)?.year ?? 0)
  const row = full.find((r) => r.year === selected) ?? full.at(-1)
  const years = full.map((r) => r.year)
  const onKey = (event: KeyboardEvent) => {
    const index = years.indexOf(selected)
    if (event.key === 'ArrowLeft') setSelected(years[Math.max(0, index - 1)])
    else if (event.key === 'ArrowRight') setSelected(years[Math.min(years.length - 1, index + 1)])
    else return
    event.preventDefault()
  }
  return (
    <div className={styles.bridgeLayout} data-fcf-view="bridge" tabIndex={0} role="group" aria-label="Free cash flow by fiscal year. Arrow keys choose the year shown quarter by quarter." onKeyDown={onKey}>
      <div className={styles.bridgeYears}>
        <ChartFrame ariaLabel="Free cash flow by fiscal year" className={styles.frame}>
          <YearBars key="wide" rows={rows} selected={selected} currency={currency} box={{ width: 600, height: 236 }} compact={false} onPick={setSelected} />
          <YearBars key="compact" rows={rows} selected={selected} currency={currency} box={{ width: 320, height: 200 }} compact onPick={setSelected} />
        </ChartFrame>
      </div>
      {row ? (
        <div className={styles.bridgePanel} data-bridge-year={row.year}>
          <p className={styles.bridgeHead}><strong>{`FY${row.year}`}</strong> quarter by quarter</p>
          <ChartFrame ariaLabel={`Free cash flow in fiscal ${row.year}, quarter by quarter`} className={styles.frame}>
            <BridgePlot row={row} currency={currency} box={{ width: 300, height: 210 }} compact={false} />
          </ChartFrame>
        </div>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ (iii) plain */

export function FcfPlain({ rows, currency }: { rows: YearRow[]; currency: string }) {
  const shown = rows.filter((row) => row.total !== null)
  return (
    <ReportedBars
      slim
      ariaLabel="Free cash flow by fiscal year"
      bars={shown.map((row, index) => ({
        key: String(row.year), value: row.total!, valueLabel: formatChartMoney(row.total!, currency) ?? '',
        axisLabel: String(row.year), axisShort: yy(row.year), highlighted: index === shown.length - 1,
      }))}
    />
  )
}
