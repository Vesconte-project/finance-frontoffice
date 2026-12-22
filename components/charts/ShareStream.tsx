'use client'

import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import DateSlider, { dateInForce } from '@/components/charts/DateSlider'
import shades from '@/components/charts/PartShades.module.css'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import MissingValue from '@/components/ui/MissingValue'
import type { StreamPart, StreamPoint } from '@/lib/instruments/charts'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { bandLabelSpot, openShares, partShades, stackShares } from '@/lib/instruments/parts'
import { timeOf, timeTicks } from '@/lib/instruments/series'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './ShareStream.module.css'

const share = (value: number) => formatInstrumentValue(value, { kind: 'percent' })

/**
 * Shares of one whole through time, stacked to 100%, with the chosen date's values beside it
 * in the same order. What the parts leave short of 100 becomes a hatched part, "Not
 * disclosed"; send your own `unknown` part to name it otherwise.
 *
 * Hover reads a date, a press or the arrow keys choose it. Names stand in the bands where
 * they fit; the list beside always has them all.
 *
 * Phone: a low strip of the same bands to see the shape, the date slider right under it, then
 * that date's shares as bars. Eleven bands 350 px wide hold no names.
 *
 * Usage: `<ShareStream ariaLabel="Sector shares" parts={sectors} points={points} dateLabel="Shares in" />`.
 * Give `date` and `onDateChange` to move it together with another chart (`DatedBars`).
 */
export default function ShareStream({ parts: given, points: known, ariaLabel, dateLabel, date, defaultDate, onDateChange }: {
  /** Top to bottom, 2 to 12. */
  parts: readonly StreamPart[]
  /** Oldest first. */
  points: readonly StreamPoint[]
  ariaLabel: string
  /** Reads before the date: "Shares in". */
  dateLabel: string
  date?: InstrumentDate
  defaultDate?: InstrumentDate
  onDateChange?: (date: InstrumentDate) => void
}) {
  const open = openShares(known)
  const parts = open ? [...given, { key: 'open', name: 'Not disclosed', kind: 'unknown' as const }] : given
  const points = open ? known.map((item, index) => ({ ...item, shares: [...item.shares, open[index]] })) : known
  const dates = points.map((point) => point.date)
  const [own, setOwn] = useState(defaultDate ?? dates.at(-1) ?? '')
  const [hovered, setHovered] = useState<number | null>(null)
  const [part, setPart] = useState<string | null>(null)
  const chosen = dateInForce(dates, date ?? own)
  if (points.length < 2 || !chosen) return <MissingValue variant="label" subject={ariaLabel} reason="Too few dates" />

  const at = hovered ?? dates.indexOf(chosen)
  const point = points[at]
  const shade = partShades(parts)
  const stacks = stackShares(points, parts.length)
  const times = points.map((item) => timeOf(item.date))
  const from = times[0], to = times.at(-1)!
  const most = Math.max(...point.shares.map((value) => value ?? 0), 1)
  const choose = (index: number) => {
    const next = dates[Math.max(0, Math.min(dates.length - 1, index))]
    setOwn(next)
    onDateChange?.(next)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const index = dates.indexOf(chosen), long = Math.max(1, Math.round(dates.length / 10))
    const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, PageDown: index - long, PageUp: index + long, Home: 0, End: dates.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setHovered(null)
    choose(next)
  }
  const spoken = `${formatInstrumentDate(chosen)}: ${parts.map((item, index) => {
    const value = points[dates.indexOf(chosen)].shares[index]
    return `${item.name} ${value === null ? 'not known' : share(value)}`
  }).join(', ')}`
  // The last date of each year, newest first: every date would be a table of hundreds of rows.
  const yearly = points.filter((item, index) => item.date.slice(0, 4) !== points[index + 1]?.date.slice(0, 4)).reverse()

  return (
    <div className={styles.root} data-share-stream={chosen}>
      <div className={styles.grid}>
      <div className={styles.plot} role="slider" tabIndex={0} aria-label={`${ariaLabel}, date`} aria-valuemin={0} aria-valuemax={dates.length - 1} aria-valuenow={dates.indexOf(chosen)} aria-valuetext={spoken} onKeyDown={onKeyDown} data-swipe-ignore="">
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width < 520
            const right = compact ? 0 : 42, foot = 24
            const wide = width - right, tall = height - foot
            const xs = times.map((time) => ((time - from) / (to - from)) * wide)
            const yOf = (value: number) => 1 + (1 - value / 100) * (tall - 2)
            const read = (event: PointerEvent<SVGRectElement>) => {
              const x = event.clientX - event.currentTarget.getBoundingClientRect().left
              return xs.reduce((near, value, index) => (Math.abs(value - x) < Math.abs(xs[near] - x) ? index : near), 0)
            }
            return (
              <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                <defs>
                  <pattern id="stream-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" x2="0" y1="0" y2="6" className={styles.hatch} /></pattern>
                </defs>
                <rect x={0} y={1} width={wide} height={tall - 2} className={styles.open} />
                {parts.map((item, index) => {
                  const line = (side: 'to' | 'from') => stacks[index].map((span, order) => `${xs[order].toFixed(1)} ${yOf(span[side]).toFixed(1)}`)
                  const path = `M${line('to').join('L')}L${line('from').reverse().join('L')}Z`
                  return (
                    <g key={item.key} className={shades.shade} data-shade={shade[index]}>
                      <path d={path} className={styles.band} data-off={part && part !== item.key ? 'true' : undefined} />
                      {item.kind === 'unknown' || item.estimated ? <path d={path} fill="url(#stream-hatch)" /> : null}
                    </g>
                  )
                })}
                {compact ? null : parts.map((item, index) => {
                  const spot = bandLabelSpot(xs, stacks[index].map((span) => ({ top: yOf(span.to), bottom: yOf(span.from) })), item.name.length * 7.2 + 20, 20)
                  return spot ? <text key={item.key} x={spot.x} y={spot.y + 4.5} textAnchor="middle" className={`${shades.shade} ${styles.name}`} data-shade={shade[index]} data-off={part && part !== item.key ? 'true' : undefined}>{item.name}</text> : null
                })}
                {compact ? null : [0, 50, 100].map((value) => <text key={value} x={width - 2} y={Math.max(10, yOf(value) + (value === 0 ? 0 : 4))} textAnchor="end" className={temporal.axisValue}>{value}%</text>)}
                {timeTicks(from, to, compact ? 4 : 8).map((tick) => {
                  const x = ((tick.time - from) / (to - from)) * wide
                  return x > 14 && x < wide - 14 ? <text key={tick.time} x={x} y={height - 5} textAnchor="middle" className={temporal.axisLabel}>{tick.label}</text> : null
                })}
                <line x1={xs[at]} x2={xs[at]} y1={0} y2={tall} className={styles.halo} />
                <line x1={xs[at]} x2={xs[at]} y1={0} y2={tall} className={styles.cursor} />
                <rect
                  x={0} y={0} width={wide} height={tall} fill="transparent"
                  onPointerMove={(event) => { if (event.pointerType === 'mouse') setHovered(read(event)); if (event.buttons) choose(read(event)) }}
                  onPointerDown={(event) => choose(read(event))}
                  onPointerLeave={() => setHovered(null)}
                />
              </svg>
            )
          }}
        </ChartContainer>
      </div>

      <div className={styles.side}>
        <p className={styles.date}>{dateLabel} <time dateTime={point.date}>{formatInstrumentDate(point.date)}</time></p>
        <div className={styles.slider}><DateSlider dates={dates} date={chosen} onChange={(next) => choose(dates.indexOf(next))} label={dateLabel} showDate={false} /></div>
        <ol className={styles.list} aria-label={`${ariaLabel}, ${formatInstrumentDate(point.date)}`}>
          {parts.map((item, index) => {
            const value = point.shares[index]
            const body = (
              <>
                <span className={styles.partName}><i className={`${shades.shade} ${shades.swatch}`} data-shade={shade[index]} data-hatched={item.estimated ? 'true' : undefined} aria-hidden="true" />{item.name}{item.estimated ? <small>estimate</small> : null}</span>
                <span className={styles.track} aria-hidden="true">{value === null ? null : <i className={`${shades.shade} ${styles.bar}`} data-shade={shade[index]} style={{ width: `${(value / most) * 100}%` }} />}</span>
                <span className={styles.value}>{value === null ? <MissingValue variant="label" reason="Not known" /> : share(value)}</span>
              </>
            )
            return (
              <li key={item.key} onPointerEnter={(event) => { if (event.pointerType === 'mouse') setPart(item.key) }} onPointerLeave={() => setPart(null)}>
                {item.href && !item.kind ? <Link prefetch={false} href={item.href} className={styles.row} onFocus={() => setPart(item.key)} onBlur={() => setPart(null)}>{body}</Link> : <span className={styles.row}>{body}</span>}
              </li>
            )
          })}
        </ol>
      </div>
      </div>

      <ChartTable
        caption={`${ariaLabel}, last date of each year`}
        head={['Date', ...parts.map((item) => item.name)]}
        rows={() => yearly.map((item) => ({ key: item.date, cells: [formatInstrumentDate(item.date), ...item.shares.map((value, index) => (value === null ? <MissingValue key={parts[index].key} subject={parts[index].name} reason="Not known" /> : share(value)))] }))}
      />
    </div>
  )
}
