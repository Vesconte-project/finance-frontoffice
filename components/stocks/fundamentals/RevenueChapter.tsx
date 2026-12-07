import type { ReactNode } from 'react'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import ValueOrigin from '@/components/stocks/research/ValueOrigin'
import { formatCompactMoney } from '@/lib/currency'
import type { ReportedPoint, SeriesOrigin } from '@/lib/statement-reading'
import { FUNDAMENTALS_MEASURES } from './measures'
import styles from './Fundamentals.module.css'

/** "this year", "last year", or "in fiscal 2022" for an older latest year. */
function relativeYear(fiscalYear: number): string {
  const current = new Date().getUTCFullYear()
  if (fiscalYear >= current) return 'this year'
  if (fiscalYear === current - 1) return 'last year'
  return `in fiscal ${fiscalYear}`
}

/**
 * Revenue: reported revenue in the page's period (split-year bars in Years, the quarters
 * window in Quarters), with the Growth block under it (docs/design/quarterly-view-spec.md).
 * There is no $ / % growth switch: growth has its own block. The split by business comes
 * from the backend and is being built (ENG-160).
 */
export default function RevenueChapter({
  points,
  currency,
  growth = [],
  origin = null,
  chart,
  below,
  historyLimited = false,
}: {
  /** Reported annual revenue, oldest first. */
  points: ReportedPoint[]
  /** Served annual growth; without it the note says growth is being added. */
  growth?: ReportedPoint[]
  currency: string
  /** Where the revenue figures come from, and the years published empty. */
  origin?: SeriesOrigin | null
  /** The period's revenue chart. */
  chart?: ReactNode
  /** The Growth block. */
  below?: ReactNode
  /** The reader's plan cuts the history, so fewer years are not "being added". */
  historyLimited?: boolean
}) {
  const latest = points.at(-1) ?? null
  const fewYears = points.length < 10 && !historyLimited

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
      aside={(
        <BeingBuilt label="By business">
          Each business’s sales, how they changed on the year before and how the mix moved are being added.
        </BeingBuilt>
      )}
    >
      {points.length === 0 ? (
        <BeingBuilt size="chart">Ten years of revenue, split by business, is being added.</BeingBuilt>
      ) : (
        <div className={styles.chartPanel}>
          {chart}
          <p className={styles.chartNote}>
            <BeingBuiltBadge />{' '}
            {growth.length > 0
              ? (fewYears ? 'Earlier years and the split by business are being added.' : 'The split by business is being added.')
              : (fewYears ? 'Growth, earlier years and the split by business are being added.' : 'Growth and the split by business are being added.')}
          </p>
        </div>
      )}
      {points.length > 0 ? below : null}
      {points.length > 0 ? <ValueOrigin subject="revenue" origin={origin} /> : null}
    </ResearchChapter>
  )
}
