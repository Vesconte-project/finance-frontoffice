'use client'

import { useState, type ReactNode } from 'react'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import ReportedBars from '@/components/stocks/research/ReportedBars'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import ValueOrigin from '@/components/stocks/research/ValueOrigin'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { formatChartMoney, formatCompactMoney } from '@/lib/currency'
import { formatFraction, type ReportedPoint, type SeriesOrigin } from '@/lib/statement-reading'
import { FUNDAMENTALS_MEASURES } from './measures'
import styles from './Fundamentals.module.css'

/** "$B", "€B", "B kr": the unit the bars are written in, for the toggle. */
function billionsUnit(currency: string): string {
  return formatChartMoney(1e9, currency).replace('1', '')
}

/** "this year", "last year", or "in fiscal 2022" for an older latest year. */
function relativeYear(fiscalYear: number): string {
  const current = new Date().getUTCFullYear()
  if (fiscalYear >= current) return 'this year'
  if (fiscalYear === current - 1) return 'last year'
  return `in fiscal ${fiscalYear}`
}

/**
 * Revenue: the reported annual revenue as bars, with the total written on each
 * year. Growth (the five-year rate and the "% growth" view) and the split by
 * business come from the backend and are being built (ENG-170, ENG-160).
 */
export default function RevenueChapter({
  points,
  currency,
  growth = [],
  origin = null,
  amountChart,
  extraActions,
  growthChart,
  hideUnits = false,
  historyLocked = false,
  asideOverride,
  below,
}: {
  /** Quarterly exploration, round 4: the side column's cards. */
  asideOverride?: ReactNode
  /** Quarterly exploration, round 4: blocks under the main chart. */
  below?: ReactNode
  /** Quarterly exploration: older years are locked for this reader, not being built. */
  historyLocked?: boolean
  /** Quarterly exploration: replaces the % growth chart. */
  growthChart?: ReactNode
  /** Quarterly exploration: growth is drawn on the amount chart, so no unit toggle. */
  hideUnits?: boolean
  /** Quarterly exploration (`?qv=`): replaces the amount chart. */
  amountChart?: ReactNode
  /** Quarterly exploration: a control or mark beside the unit toggle. */
  extraActions?: ReactNode
  /** Reported annual revenue, oldest first. */
  points: ReportedPoint[]
  growth?: ReportedPoint[]
  currency: string
  /** Where the revenue figures come from, and the years published empty. */
  origin?: SeriesOrigin | null
}) {
  const amount = billionsUnit(points.at(-1)?.currency ?? currency)
  const options = [amount, '% growth'] as const
  const [view, setView] = useState<string>(amount)
  const latest = points.at(-1) ?? null
  const shown = points

  return (
    <ResearchChapter
      id="revenue"
      label="Revenue"
      measure={FUNDAMENTALS_MEASURES.revenue}
      lead={latest ? (
        <LeadStat
          value={formatCompactMoney(latest.value, latest.currency ?? currency)}
          context={`in sales ${relativeYear(latest.year)}`}
        />
      ) : null}
      actions={shown.length > 0 ? (
        <>
          {extraActions}
          {hideUnits ? null : <SegmentedControl options={options} value={view} onChange={setView} ariaLabel="Revenue in" analyticsId="ticker_revenue_unit" />}
        </>
      ) : null}
      aside={asideOverride ?? (
        <BeingBuilt label="By business">
          Each business’s sales, how they changed on the year before and how the mix moved are being added.
        </BeingBuilt>
      )}
    >
      {shown.length === 0 ? (
        <BeingBuilt size="chart">Ten years of revenue, split by business, is being added.</BeingBuilt>
      ) : view === amount || hideUnits ? (
        <div className={styles.chartPanel}>
          {amountChart ?? <ReportedBars
            slim
            ariaLabel={`Reported revenue by fiscal year, ${shown[0].year} to ${shown.at(-1)!.year}`}
            bars={shown.map((point, index) => ({
              key: point.periodEnd,
              value: point.value,
              valueLabel: formatChartMoney(point.value, point.currency ?? currency),
              axisLabel: String(point.year),
              axisShort: `'${String(point.year).slice(-2)}`,
              highlighted: index === shown.length - 1,
            }))}
          />}
          <p className={styles.chartNote}>
            <BeingBuiltBadge />{' '}
            {historyLocked ? 'The split by business is being added.' : growth.length > 0
              ? (shown.length < 10 ? 'Earlier years and the split by business are being added.' : 'The split by business is being added.')
              : (shown.length < 10 ? 'Growth, earlier years and the split by business are being added.' : 'Growth and the split by business are being added.')}
          </p>
        </div>
      ) : (
        growthChart ? <div className={styles.chartPanel}>{growthChart}</div> : growth.length > 0 ? <div className={styles.chartPanel}><ReportedBars
          slim
          ariaLabel="Annual revenue growth against the year before"
          bars={growth.map((point) => ({ key: point.periodEnd, value: point.value,
            valueLabel: formatFraction(point.value), axisLabel: String(point.year), axisShort: `'${String(point.year).slice(-2)}` }))}
        /></div> : <BeingBuilt size="chart">Each year’s revenue growth against the year before is being added.</BeingBuilt>
      )}
      {below}
      {shown.length > 0 && view === amount ? <ValueOrigin subject="revenue" origin={origin} /> : null}
    </ResearchChapter>
  )
}
