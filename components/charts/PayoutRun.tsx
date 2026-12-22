'use client'

import { useCallback, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { ChartLegend, pressNearest, Reading, useDismiss } from '@/components/charts/chartKit'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import MissingValue from '@/components/ui/MissingValue'
import type { PayoutQuarter } from '@/lib/instruments/charts-funds'
import { niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { timeOf, timeTicks } from '@/lib/instruments/series'
import styles from './PayoutRun.module.css'

/**
 * How a payment is gathered: one mark for each payer on the day it pays, its size what it
 * adds to one share, standing on the running total. A line across is what was then paid.
 * Days after today are only those already announced, and hollow.
 *
 * Reading: hover, tap, or the arrow keys from one payer to the next. A company is a link.
 *
 * Usage: `<PayoutRun ariaLabel="Payers of the next payment" quarter={quarter} today="2026-12-18" max={60} />`
 */
export default function PayoutRun({ quarter, today, ariaLabel, max, mark = '¢' }: {
  quarter: PayoutQuarter
  today: string
  ariaLabel: string
  /** Top of the scale in cents, the same for every quarter. */
  max: number
  /** Written after an amount: a euro's cents have no sign of their own. */
  mark?: string
}) {
  const cents = (value: number, digits = 1) => `${value.toFixed(digits)}${mark}`
  const [active, setActive] = useState<string | null>(null)
  const clear = useCallback(() => setActive(null), [])
  const ref = useDismiss<HTMLDivElement>(active !== null, clear)
  const { sources, running } = quarter
  if (sources.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="None announced" />
  // Each stands at the height the total reached with it.
  const placed = sources.map((source, index) => ({ ...source, top: sources.slice(0, index + 1).reduce((sum, item) => sum + item.cents, 0) }))
  const most = Math.max(...sources.map((source) => source.cents))
  const stop = active ?? placed.findLast((source) => source.date <= today)?.key ?? placed[0].key

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return clear()
    const at = placed.findIndex((source) => source.key === (event.target as Element).closest('[data-payer]')?.getAttribute('data-payer'))
    if (at === -1) return
    const next = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: placed.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    ref.current?.querySelector<HTMLElement>(`[data-payer="${placed[Math.max(0, Math.min(placed.length - 1, next))].key}"]`)?.focus()
  }

  return (
    <div className={styles.root}>
      <ChartLegend items={[{ key: 'run', label: 'Running total for one share', look: 'measure' }, ...(quarter.paid ? [{ key: 'paid', label: 'Paid by the fund', look: 'reference' as const }] : [{ key: 'next', label: 'Announced, still to come', look: 'ring' as const }])]} />
      <div ref={ref} className={styles.plot} role="group" aria-label={ariaLabel} onKeyDown={onKeyDown} onClickCapture={(event) => pressNearest(event, '[data-payer]')} data-swipe-ignore="">
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const box = { left: 8, right: width - 46, top: 22, bottom: height - 26 }
            const from = timeOf(quarter.from), to = timeOf(quarter.to), now = timeOf(today)
            const x = scaleOf(from, to, box.left, box.right), y = scaleOf(0, max, box.bottom, box.top)
            const months = timeTicks(from, to, 4)
            const labels = placeXLabels(months.map((tick, index) => ({ index, label: tick.label })), months.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), box.left, box.right - box.left)
            const steps = (points: typeof running, start: { x: number; y: number }) => `M${start.x} ${start.y}${points.map((point) => `H${x(timeOf(point.date)).toFixed(1)}V${y(point.value).toFixed(1)}`).join('')}`
            const past = running.filter((point) => timeOf(point.date) <= now), later = running.filter((point) => timeOf(point.date) > now)
            const edge = Math.min(x(now), box.right)
            const reached = past.at(-1)?.value ?? 0
            const pastPath = `${steps(past, { x: box.left, y: y(0) })}H${edge}`
            const radius = (value: number) => 3 + Math.sqrt(value / most) * (compact ? 7 : 10)
            const lit = placed.find((source) => source.key === active)
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {niceTicks(0, max, 4).map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{cents(tick, 0)}</text>
                    </g>
                  ))}
                  <path d={`${pastPath}V${y(0)}H${box.left}Z`} className={styles.area} />
                  <path d={pastPath} className={styles.run} />
                  {later.length ? <path d={steps(later, { x: edge, y: y(reached) })} className={styles.later} /> : null}
                  {quarter.paid ? (
                    <>
                      <line x1={box.left} x2={box.right} y1={y(quarter.paid.cents)} y2={y(quarter.paid.cents)} className={styles.paid} />
                      <text x={box.left} y={y(quarter.paid.cents) - 7} className={styles.label}>Paid {cents(quarter.paid.cents)} on {formatInstrumentDate(quarter.paid.date)}</text>
                    </>
                  ) : now < to ? (
                    <>
                      <line x1={x(now)} x2={x(now)} y1={box.top} y2={box.bottom} className={styles.today} />
                      <text x={x(now) + 5} y={box.top + 8} className={styles.label}>Today</text>
                    </>
                  ) : null}
                  {labels.map(({ key, x: at, label }) => <text key={key} x={at} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                </svg>
                {placed.map((source) => {
                  const size = radius(source.cents) * 2, coming = timeOf(source.date) > now
                  const shared = {
                    className: styles.payer,
                    style: { left: x(timeOf(source.date)), top: y(source.top), width: size, height: size },
                    'data-payer': source.key,
                    'data-coming': coming || undefined,
                    'data-rest': source.rest || undefined,
                    tabIndex: source.key === stop ? 0 : -1,
                    'aria-label': `${source.name}, ${formatInstrumentDate(source.date)}: ${cents(source.cents, 2)} for one share, ${cents(source.top)} in all`,
                    onPointerEnter: () => setActive(source.key),
                    onPointerLeave: (event: { pointerType: string }) => { if (event.pointerType === 'mouse') clear() },
                    onFocus: () => setActive(source.key),
                    onBlur: clear,
                  }
                  return source.href
                    ? <Link key={source.key} prefetch={false} href={source.href} {...shared} onClick={(event) => { if (window.matchMedia('(hover: none)').matches && active !== source.key) event.preventDefault() }} />
                    : <span key={source.key} role="img" {...shared} />
                })}
                {lit ? <Reading at={{ x: x(timeOf(lit.date)), y: y(lit.top) }} bounds={{ width, height }} title={`${lit.name}, ${formatInstrumentDate(lit.date)}`} rows={[{ key: 'own', label: 'For one share', value: cents(lit.cents, 2) }, { key: 'all', label: 'In all', value: cents(lit.top) }]} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable caption={ariaLabel} head={['Payer', 'Date', 'For one share', 'In all']} rows={() => placed.map((source) => ({ key: source.key, cells: [source.name, formatInstrumentDate(source.date), cents(source.cents, 2), cents(source.top)] }))} />
    </div>
  )
}
