'use client'

import { useMemo, useState, type ReactNode } from 'react'
import TemporalLineChart from '@/components/charts/TemporalLineChart'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import SegmentedControl from '@/components/ui/SegmentedControl'
import styles from './PausedListing.module.css'

type Range = '1Y' | '5Y' | 'Max'
const YEARS: Record<Exclude<Range, 'Max'>, number> = { '1Y': 1, '5Y': 5 }

function yearsBefore(day: string, years: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCFullYear(date.getUTCFullYear() - years)
  return date.toISOString().slice(0, 10)
}

/**
 * A suspended listing's price history, up to its last session, as a research
 * chapter: the last close, a range control and the line, which stops there; the
 * dashed zone after it says nothing follows. A range shorter than the history is
 * offered only when the history is longer than it. Long range by default.
 */
export default function PausedPriceHistory({ points, currency, ticker, lead, note, children }: {
  points: { date: string; value: number }[]
  currency: string | null
  ticker: string
  /** The chapter's large number: the last close. */
  lead?: ReactNode
  /** The chapter's foot note: the price basis and currency. */
  note?: ReactNode
  /** In place of the chart: the history's own state (it failed to load). */
  children?: ReactNode
}) {
  const first = points[0]?.date ?? null
  const last = points.at(-1)?.date ?? null
  const ranges = useMemo<Range[]>(() => {
    if (!first || !last) return ['Max']
    return [...(['1Y', '5Y'] as const).filter((range) => first < yearsBefore(last, YEARS[range])), 'Max']
  }, [first, last])
  const [range, setRange] = useState<Range>('Max')
  const shown = useMemo(() => {
    if (range === 'Max' || !last) return points
    const from = yearsBefore(last, YEARS[range])
    return points.filter((point) => point.date >= from)
  }, [points, range, last])

  return (
    <ResearchChapter
      id="price-history"
      label="Price history"
      lead={lead}
      actions={!children && ranges.length > 1 ? (
        <SegmentedControl<Range>
          options={ranges}
          value={range}
          onChange={setRange}
          ariaLabel="Price history range"
          analyticsId="suspended_history_range"
        />
      ) : undefined}
    >
      {children ?? (
        <div className={styles.chart} data-suspended-history="">
          <TemporalLineChart
            points={shown}
            ariaLabel={`${ticker} price history up to its last session`}
            valueFormat={currency ? 'currency' : 'number'}
            currency={currency ?? undefined}
            showRangeChange
            measurable
            pausedTail={{ label: 'Paused' }}
          />
        </div>
      )}
      {children ? null : note}
    </ResearchChapter>
  )
}
