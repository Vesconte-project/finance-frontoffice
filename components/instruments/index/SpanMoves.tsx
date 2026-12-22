'use client'

import { useState } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import DateSlider from '@/components/charts/DateSlider'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import Waterfall from '@/components/charts/Waterfall'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import type { SpanGrouping, SpanPeriod, SpanStop } from '@/lib/instruments/charts-funds'
import { domainOf, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate } from '@/lib/instruments/format'
import { timeOf } from '@/lib/instruments/series'
import styles from './SpanMoves.module.css'

const OTHER = { key: 'other', label: 'Other dates' }
const PERCENT = { kind: 'percent', decimals: 2 } as const

/**
 * What moved an index over a period, or between two dates the reader sets: a small line of
 * the year with the stretch shaded, and the largest parts of the change between its ends.
 * "Other dates" opens a slider for each end, where the last period left them.
 */
export default function SpanMoves({ stops, periods, groupings }: { stops: readonly SpanStop[]; periods: readonly SpanPeriod[]; groupings: readonly SpanGrouping[] }) {
  const dates = stops.map((stop) => stop.date)
  const [period, setPeriod] = useState(periods.at(-1)!.key)
  const [own, setOwn] = useState({ from: dates[0], to: dates.at(-1)! })
  const { from, to } = periods.find((item) => item.key === period) ?? own
  const [by, setBy] = useState(groupings[0].key)
  const grouping = groupings.find((item) => item.key === by)!
  const result = grouping.results[`${from}>${to}`]
  const [low, high] = domainOf(stops.map((stop) => stop.value), 0.1)
  return (
    <div className={styles.root}>
      <div className={styles.span}>
        <ChoiceRow>
          <ChoiceControl
            options={[...periods, OTHER]}
            value={period}
            onChange={(key) => {
              if (key === OTHER.key) setOwn({ from, to })
              setPeriod(key)
            }}
            label="Period"
            listed={false}
            analyticsId="index_moves_period"
          />
          <ChoiceControl options={groupings} value={by} onChange={setBy} label="Group" analyticsId="index_moves_by" />
        </ChoiceRow>
        <div className={styles.line} role="img" aria-label={`From ${formatInstrumentDate(from)} to ${formatInstrumentDate(to)}`}>
          <ChartContainer className={styles.container} loadingText="">
            {({ width, height }) => {
              const x = scaleOf(timeOf(dates[0]), timeOf(dates.at(-1)!), 6, width - 44), y = scaleOf(low, high, height - 8, 8)
              const point = (stop: SpanStop) => ({ x: x(timeOf(stop.date)), y: y(stop.value) })
              const inside = stops.filter((stop) => stop.date >= from && stop.date <= to)
              return (
                <svg width={width} height={height} className={styles.svg}>
                  <rect x={x(timeOf(from))} y={0} width={Math.max(1, x(timeOf(to)) - x(timeOf(from)))} height={height} className={styles.shaded} />
                  <line x1={6} x2={width - 44} y1={y(0)} y2={y(0)} className={temporal.gridLine} />
                  <text x={width - 2} y={y(0) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(0, PERCENT)}</text>
                  <path d={pathOf(stops.map(point))} className={styles.year} />
                  <path d={pathOf(inside.map(point))} className={styles.chosen} />
                  {stops.map((stop) => <circle key={stop.date} cx={point(stop).x} cy={point(stop).y} r={stop.date === from || stop.date === to ? 5 : 2} className={styles.stop} data-end={stop.date === from || stop.date === to || undefined} />)}
                </svg>
              )
            }}
          </ChartContainer>
        </div>
        {period === OTHER.key ? (
          <>
            <DateSlider dates={dates} date={from} notAfter={dates[dates.indexOf(to) - 1]} onChange={(date) => setOwn({ from: date, to })} label="Start" />
            <DateSlider dates={dates} date={to} notBefore={dates[dates.indexOf(from) + 1]} onChange={(date) => setOwn({ from, to: date })} label="End" />
          </>
        ) : null}
      </div>
      <Waterfall
        ariaLabel="Return breakdown"
        unit={PERCENT}
        stepUnit={{ kind: 'points' }}
        tone="price"
        parts={result.parts.map(([key, value]) => ({ key, value, ...grouping.parts[key] }))}
        total={{ name: 'With dividends', value: result.total }}
      />
    </div>
  )
}
