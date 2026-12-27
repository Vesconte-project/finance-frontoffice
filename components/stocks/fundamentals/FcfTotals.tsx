'use client'

/**
 * Free cash flow in Years (docs/design/quarterly-view-spec.md, section 5): one bar per fiscal
 * year in one colour, red when the year is below zero. A value that can go below zero gets no
 * tonal ramp inside the year. Hovering or tapping a year opens its four quarters in a label in
 * a band reserved above the bars, so it never covers data. Only a Q4 worked out from the year
 * is marked as worked out. A year without its four quarters (they do not add up to the year,
 * or the plan cut them) shows its total only.
 */
import { useState, type KeyboardEvent } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import MissingValue from '@/components/ui/MissingValue'
import { formatChartMoney } from '@/lib/currency'
import { MISSING_REASON } from '@/lib/missing-value'
import type { YearRow } from '@/lib/statement-period'
import styles from './PeriodCharts.module.css'

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const
const yy = (year: number) => `'${String(year).slice(-2)}`
const BAND = { wide: 78, compact: 108 } // reserved for the tag, above the tallest bar

function money(value: number, currency: string | null): string {
  const text = formatChartMoney(Math.abs(value), currency) ?? ''
  return value < 0 ? `−${text}` : text
}

function QuarterTag({ row, currency }: { row: YearRow; currency: string | null }) {
  const points = QUARTERS.map((q) => row.quarters.find((p) => p.quarter === q))
  const values = points.flatMap((p) => (p ? [p.value] : []))
  const high = Math.max(0, ...values)
  const low = Math.min(0, ...values)
  const h = 22
  const y = (v: number) => ((high - v) / (high - low || 1)) * h
  const derivedNames = points.flatMap((p) => (p?.derived ? [p.quarter] : []))
  const derived = derivedNames.length === 0 ? null : derivedNames.length > 2 ? `${derivedNames[0]} to ${derivedNames.at(-1)}` : derivedNames.join(', ')
  return (
    <>
      <span className={styles.ytHead}>
        <strong>{`FY${row.year}`}</strong>
        <span className={styles.tagValue} data-negative={(row.total ?? 0) < 0 ? 'true' : undefined}>{money(row.total ?? 0, currency)}</span>
        {derived ? <em className={styles.ytNote}>{`${derived} worked out`}</em> : null}
      </span>
      {/* A year whose quarters do not add up to it, or were cut by the plan, shows its total only. */}
      {row.quarters.length === 4 ? <span className={styles.ytQuarters}>
        {points.map((p, i) => (
          <span key={QUARTERS[i]} className={styles.ytQuarter}>
            <svg viewBox={`0 0 20 ${h}`} width="20" height={h} aria-hidden="true" className={styles.ytMini}>
              <line x1={0} x2={20} y1={y(0)} y2={y(0)} />
              {p ? <rect data-negative={p.value < 0 ? 'true' : undefined} x={4} width={12} y={Math.min(y(0), y(p.value))} height={Math.max(1, Math.abs(y(p.value) - y(0)))} rx={1} /> : null}
            </svg>
            <span className={styles.ytQ}>{QUARTERS[i]}</span>
            {p ? <span className={styles.tagValue} data-negative={p.value < 0 ? 'true' : undefined}>{money(p.value, currency)}</span> : <MissingValue reason={MISSING_REASON.notReported} subject={`${QUARTERS[i]} free cash flow`} />}
          </span>
        ))}
      </span> : null}
    </>
  )
}

function TotalsPlot({ rows, currency, box, compact, active, setActive }: {
  rows: YearRow[]; currency: string | null; box: PlotBox; compact: boolean; active: number | null; setActive: (year: number | null) => void
}) {
  const shown = compact ? rows.slice(-7) : rows
  const totals = shown.map((r) => r.total ?? 0)
  const high = Math.max(0, ...totals)
  const low = Math.min(0, ...totals)
  const top = compact ? BAND.compact : BAND.wide
  const bottom = box.height - 28 - (low < 0 ? 14 : 0)
  const y = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / shown.length
  const width = Math.min(compact ? 26 : 24, slot * 0.6)
  const cx = (index: number) => 4 + slot * index + slot / 2
  const last = shown.length - 1
  const activeIndex = shown.findIndex((r) => r.year === active)
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {shown.map((row, index) => {
          const total = row.total ?? 0
          if (activeIndex >= 0 && Math.abs(index - activeIndex) <= (compact ? 0 : 1) && index !== activeIndex) return null
          const show = index === activeIndex || index === last || total < 0 || (!compact && (last - index) % 3 === 0)
          if (!show) return null
          return (
            <ChartLabel key={`v-${row.year}`} box={box} x={cx(index)} y={total < 0 ? y(total) + 4 : y(total) - 4} baseline={total < 0 ? 'start' : 'end'} strong={index === last || index === activeIndex} tone={total < 0 ? 'down' : undefined}>
              {formatChartMoney(total, currency)}
            </ChartLabel>
          )
        })}
        {shown.map((row, index) => (compact || (last - index) % 2 === 0 || index === activeIndex ? (
          <ChartLabel key={`a-${row.year}`} box={box} x={cx(index)} y={box.height - 10} tone={index === activeIndex ? undefined : 'muted'} strong={index === activeIndex}>{compact ? yy(row.year) : String(row.year)}</ChartLabel>
        ) : null))}
        {activeIndex >= 0 ? (() => {
          const edge = activeIndex <= (compact ? 1 : 2) ? 'start' : activeIndex >= last - (compact ? 1 : 2) ? 'end' : 'middle'
          const x = edge === 'start' ? Math.max(2, cx(activeIndex) - width) : edge === 'end' ? Math.min(box.width - 2, cx(activeIndex) + width) : cx(activeIndex)
          return (
            <span className={styles.yearTag} data-year-tag={shown[activeIndex].year} style={labelPosition(box, x, 2, edge, 'start')}>
              <QuarterTag row={shown[activeIndex]} currency={currency} />
            </span>
          )
        })() : null}
      </>
    )}>
      {activeIndex >= 0 ? (
        <line className={styles.ytGuide} x1={cx(activeIndex)} x2={cx(activeIndex)} y1={top - 8} y2={Math.min(y(0), y(totals[activeIndex])) - 2} />
      ) : null}
      <line className={styles.zero} x1={0} x2={box.width} y1={y(0)} y2={y(0)} />
      {shown.map((row, index) => {
        const total = row.total ?? 0
        return (
          <g key={row.year}>
            <rect className={styles.pickSlot} x={4 + slot * index} y={0} width={slot} height={box.height}
              onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActive(row.year) }}
              onClick={() => setActive(active === row.year ? null : row.year)} />
            <rect className={styles.totalBar} data-negative={total < 0 ? 'true' : undefined} data-active={index === activeIndex ? 'true' : undefined} data-latest={index === last ? 'true' : undefined}
              x={cx(index) - width / 2} y={Math.min(y(0), y(total))} width={width} height={Math.max(0.5, Math.abs(y(total) - y(0)))} rx={2} />
          </g>
        )
      })}
    </ChartPlot>
  )
}

export function FcfTotals({ rows, currency }: { rows: YearRow[]; currency: string | null }) {
  const full = rows.filter((row) => row.total !== null)
  const [active, setActive] = useState<number | null>(null)
  const years = full.map((r) => r.year)
  const onKey = (event: KeyboardEvent) => {
    const index = active === null ? years.length : years.indexOf(active)
    if (event.key === 'ArrowLeft') setActive(years[Math.max(0, index - 1)])
    else if (event.key === 'ArrowRight') setActive(years[Math.min(years.length - 1, index + 1)])
    else if (event.key === 'Escape') setActive(null)
    else return
    event.preventDefault()
  }
  const row = full.find((r) => r.year === active)
  return (
    <div className={styles.totalsView} data-fcf-view="totals" tabIndex={0} role="group" aria-label="Free cash flow by fiscal year. Arrow keys open a year's quarters." onKeyDown={onKey} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null) }}>
      <ChartFrame ariaLabel={full.length ? `Annual free cash flow, fiscal ${full[0].year} to ${full.at(-1)!.year}` : 'Annual free cash flow'} className={styles.frame}>
        <TotalsPlot key="wide" rows={full} currency={currency} box={{ width: 600, height: 250 }} compact={false} active={active} setActive={setActive} />
        <TotalsPlot key="compact" rows={full} currency={currency} box={{ width: 320, height: 250 }} compact active={active} setActive={setActive} />
      </ChartFrame>
      <span className={styles.visuallyHidden} role="status">
        {row ? `FY${row.year}: ${money(row.total ?? 0, currency)}.${row.quarters.length ? ` ${row.quarters.map((q) => `${q.quarter} ${money(q.value, currency)}`).join(', ')}` : ''}` : ''}
      </span>
    </div>
  )
}
