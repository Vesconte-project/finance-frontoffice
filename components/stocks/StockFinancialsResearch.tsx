import Link from 'next/link'
import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import SalesFlowChapter from '@/components/stocks/financials/SalesFlowChapter'
import styles from '@/components/stocks/fundamentals/Fundamentals.module.css'
import ResearchChapter, { LastReported } from '@/components/stocks/research/ResearchChapter'
import { lifecycleView, showsLastSession } from '@/lib/listing-lifecycle'
import type { IncomeSeries } from '@/lib/statement-reading'
import type { StockResearchIdentity } from '@/lib/stock-research'
import { companyHref } from '@/lib/instruments/href'

/** The latest period end any reported measure holds. */
function lastReportedDay(series: IncomeSeries): string | null {
  let latest: string | null = null
  for (const points of Object.values(series)) for (const point of points ?? []) if (!latest || point.periodEnd > latest) latest = point.periodEnd
  return latest?.slice(0, 10) ?? null
}

export default function StockFinancialsResearch({
  data,
  series,
  years,
}: {
  data: StockResearchIdentity
  /** Reported annual income measures, oldest first. */
  series: IncomeSeries
  /** Fiscal years with a reported result, newest first. */
  years: number[]
}) {
  return (
    // No page header: the chrome above already carries the company, the price
    // and the active tab.
    <ResearchViewShell title="Financials" showHeader={false}>
      {showsLastSession(lifecycleView(data.summary)) ? <LastReported date={lastReportedDay(series)} /> : null}
      <div className={styles.chapters} data-financials="">
        {data.kind === 'fund' ? (
          <ResearchChapter id="fund-financials" label="Fund figures">
            <p className={styles.fundNote}>
              A fund reports no sales or profit of its own. Its holdings, exposure and distributions are on{' '}
              <Link prefetch={false} className={styles.chapterLink} href={companyHref(data.ticker, 'fundamentals')}>Fundamentals →</Link>
            </p>
          </ResearchChapter>
        ) : (
          <SalesFlowChapter years={years} series={series} currency={series.revenue[0]?.currency ?? null} />
        )}
      </div>
      <ResearchAdPlacement />
    </ResearchViewShell>
  )
}
