'use client'

import { useCallback, useMemo, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import { ChartLegend, pressNearest } from '@/components/charts/chartKit'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import { everyOption } from '@/lib/choice'
import type { MemberChange } from '@/lib/instruments/charts-funds'
import { domainOf, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { timeOf, timeTicks } from '@/lib/instruments/series'
import styles from './MemberChanges.module.css'

const POINTS = { kind: 'points', decimals: 1 } as const
const SHARE = { kind: 'percent', decimals: 2 } as const

/**
 * What came into a list and what left it, on one line of years: joined above, left below, the
 * size its share on the day. Choosing one draws how it did against the index in the twelve
 * months before and after, beside it.
 *
 * Reading: arrow keys move by date; a press chooses. Narrow: the same line, smaller marks,
 * and the chosen one under it.
 *
 * Usage: `<MemberChanges ariaLabel="Members in and out" events={events} from="2010-01-01" to="2026-12-18" defaultKey="in-QAMY" />`
 */
export default function MemberChanges({ events, from, to, ariaLabel, defaultKey }: {
  /** By date, oldest first. */
  events: readonly MemberChange[]
  from: string
  to: string
  ariaLabel: string
  /** The one chosen on opening; the latest to join by default. */
  defaultKey?: string
}) {
  const reasons = useMemo(() => everyOption([...new Set(events.map((event) => event.reason))]), [events])
  const [reason, setReason] = useState('All')
  const [chosen, setChosen] = useState(defaultKey ?? events.findLast((event) => event.side === 'in')?.key ?? '')
  const shown = events.filter((event) => reason === 'All' || event.reason === reason)
  const picked = shown.find((event) => event.key === chosen) ?? shown.at(-1)
  const most = Math.max(...events.map((event) => event.weight))
  const pick = useCallback((key: string) => setChosen(key), [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = shown.findIndex((item) => item.key === (event.target as Element).closest('[data-change]')?.getAttribute('data-change'))
    if (at === -1) return
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: shown.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const { key } = shown[Math.max(0, Math.min(shown.length - 1, next))]
    setChosen(key)
    event.currentTarget.querySelector<HTMLElement>(`[data-change="${key}"]`)?.focus()
  }

  return (
    <div className={styles.root}>
      <ChoiceRow><ChoiceControl label="Reason" options={reasons} value={reason} onChange={setReason} analyticsId="index_change_reason" /></ChoiceRow>
      <div className={styles.grid}>
        <div className={styles.plot} role="group" aria-label={ariaLabel} onKeyDown={onKeyDown} onClickCapture={(event) => pressNearest(event, 'button')} data-swipe-ignore="">
          <ChartContainer className={styles.container} loadingText="">
            {({ width, height }) => {
              const compact = width <= 519
              const middle = (height - 24) / 2
              const x = scaleOf(timeOf(from), timeOf(to), 14, width - 14)
              const ticks = timeTicks(timeOf(from), timeOf(to), compact ? 4 : 8)
              const labels = placeXLabels(ticks.map((tick, index) => ({ index, label: tick.label })), ticks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), 14, width - 28)
              const radius = (weight: number) => 4 + Math.sqrt(weight / most) * (compact ? 5 : 11)
              // Marks of the same months stand further out, so none hides another.
              const levels = new Map((['in', 'out'] as const).flatMap((side) => {
                const own = shown.filter((event) => event.side === side)
                const taken: { x: number; level: number }[] = []
                return own.map((event) => {
                  const place = x(timeOf(event.date)), reach = compact ? 15 : 27
                  let level = 0
                  while (taken.some((item) => item.level === level && Math.abs(item.x - place) < reach)) level += 1
                  taken.push({ x: place, level })
                  return [event.key, level] as const
                })
              }))
              const most1 = Math.max(1, ...levels.values()), rise = Math.min(compact ? 20 : 34, (middle - 30) / (most1 + 0.6))
              return (
                <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                  <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                    <text x={2} y={12} className={styles.side}>Joined</text>
                    <text x={2} y={middle * 2 - 4} className={styles.side}>Left</text>
                    <line x1={0} x2={width} y1={middle} y2={middle} className={styles.axis} />
                    {ticks.map((tick) => <line key={tick.time} x1={x(tick.time)} x2={x(tick.time)} y1={middle - 4} y2={middle + 4} className={styles.axis} />)}
                    {labels.map(({ key, x: at, label }) => <text key={key} x={at} y={height - 4} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  </svg>
                  {shown.map((event) => {
                    const size = radius(event.weight) * 2, sign = event.side === 'in' ? -1 : 1
                    return (
                      <button
                        key={event.key}
                        type="button"
                        className={styles.mark}
                        data-change={event.key}
                        data-side={event.side}
                        aria-pressed={event.key === picked?.key}
                        tabIndex={event.key === picked?.key ? 0 : -1}
                        aria-label={`${event.name}, ${event.side === 'in' ? 'joined' : 'left'} ${formatInstrumentDate(event.date)}, ${event.reason.toLowerCase()}, ${formatInstrumentValue(event.weight, SHARE)} of the index`}
                        title={event.name}
                        style={{ left: x(timeOf(event.date)), top: middle + sign * ((compact ? 16 : 22) + (levels.get(event.key) ?? 0) * rise), width: size, height: size }}
                        onClick={() => pick(event.key)}
                      />
                    )
                  })}
                </div>
              )
            }}
          </ChartContainer>
        </div>
        {picked ? <Around change={picked} /> : null}
      </div>
      <ChartTable
        caption={ariaLabel}
        head={['Company', 'Date', 'Change', 'Reason', 'Share on the day']}
        rows={() => [...shown].reverse().map((event) => ({ key: event.key, cells: [event.name, formatInstrumentDate(event.date), event.side === 'in' ? 'Joined' : 'Left', event.reason, formatInstrumentValue(event.weight, SHARE)] }))}
      />
    </div>
  )
}

/** The chosen one against the index, twelve months each side of its day. */
function Around({ change }: { change: MemberChange }) {
  const { around } = change
  const end = around[around.length - 1], stopped = Boolean(change.ended)
  const said = `Before: ${formatSignedInstrumentValue(-around[0].value, POINTS)}. ${stopped ? 'Trading ended.' : `After: ${formatSignedInstrumentValue(end.value, POINTS)}.`}`
  return (
    <section className={styles.around} aria-label={`${change.name} against the index`}>
      <h3>{change.href ? <Link prefetch={false} href={change.href}>{change.name}</Link> : change.name}</h3>
      <p className={styles.fact}>{change.side === 'in' ? 'Joined' : 'Left'} {formatInstrumentDate(change.date)} · {change.reason.toLowerCase()} · {formatInstrumentValue(change.weight, SHARE)}</p>
      <dl className={styles.figures}>
        <div><dt>12 months before</dt><dd>{formatSignedInstrumentValue(-around[0].value, POINTS)}</dd></div>
        <div><dt>{stopped || end.month === 12 ? '12 months' : `${end.month} month${end.month === 1 ? '' : 's'}`} after</dt><dd>{stopped ? 'Trading ended' : formatSignedInstrumentValue(end.value, POINTS)}</dd></div>
      </dl>
      <ChartLegend items={[{ key: 'gap', label: 'Against the index', look: 'measure' }]} />
      <div className={styles.small} role="img" aria-label={said}>
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const [low, high] = domainOf([0, ...around.map((point) => point.value)], 0.1)
            const x = scaleOf(-12, 12, 4, width - 40), y = scaleOf(low, high, height - 24, 6)
            return (
              <svg width={width} height={height} className={styles.svg}>
                {niceTicks(low, high, 4).map((tick) => (
                  <g key={tick}>
                    <line x1={4} x2={width - 40} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.axis : temporal.gridLine} />
                    <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, POINTS)}</text>
                  </g>
                ))}
                <line x1={x(0)} x2={x(0)} y1={6} y2={height - 24} className={styles.day} />
                <path d={pathOf(around.map((point) => ({ x: x(point.month), y: y(point.value) })))} className={styles.line} />
                {stopped ? <circle cx={x(end.month)} cy={y(end.value)} r="4.5" className={styles.stop} /> : null}
                <text x={4} y={height - 6} className={temporal.axisLabel}>−12</text>
                <text x={x(0)} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{change.side === 'in' ? 'Joined' : 'Left'}</text>
                <text x={width - 40} y={height - 6} textAnchor="end" className={temporal.axisLabel}>+12</text>
              </svg>
            )
          }}
        </ChartContainer>
      </div>
    </section>
  )
}
