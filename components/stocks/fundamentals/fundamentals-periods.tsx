/**
 * What each Fundamentals chapter draws for the page's period (docs/design/quarterly-view-spec.md,
 * section 6). Built on the server from served annual and quarterly statements.
 *
 * | Chapter          | Years                        | Quarters                      |
 * | Revenue          | split-year bars + Growth     | window + strip + lock         |
 * | Operating margin | year bars                    | "Years only"                  |
 * | Cash and debt    | year-end rows                | latest 8 quarter ends         |
 * | Free cash flow   | year bars, quarters on hover | one series, year lines        |
 * | Dividends paid   | split-year bars              | window (Q4 marked worked out) |
 */
import type { ReactNode } from 'react'
import CashDebtChart from '@/components/stocks/fundamentals/CashDebtChart'
import type { CashDebtPoint } from '@/lib/capital-statements'
import type { CurrencyBreak, GrowthPeriod } from '@/lib/revenue-growth'
import { onlyYearDerived, quarterPoints, yearRows, type QuarterPoint, type StatementPeriod } from '@/lib/statement-period'
import type { ReportedPoint } from '@/lib/statement-reading'
import { FcfTotals } from './FcfTotals'
import { GrowthBlock, GrowthYearsOnly } from './GrowthChart'
import { PeriodControl, QuarterWindow, SplitYears, type QuarterLock } from './PeriodCharts'
import styles from './PeriodCharts.module.css'

export type SeriesSet = {
  revenue: ReportedPoint[]
  cashDebt: CashDebtPoint[]
  fcf: ReportedPoint[]
  dividendsPaid: ReportedPoint[]
}

export type PeriodInput = {
  /** The period asked for in the address; years when the company files no quarters. */
  period: StatementPeriod
  hasQuarters: boolean
  ticker: string
  currency: string
  annual: SeriesSet
  quarterly: SeriesSet
  /** Revenue growth per fiscal year, with the reason a year has none. */
  growth: { rows: GrowthPeriod[]; breaks: CurrencyBreak[] }
  /** The plan's edge in the Quarters windows; none for a subscription or an uncut history. */
  lock?: QuarterLock
}

export type ChapterOverride = { chart?: ReactNode; actions?: ReactNode; note?: string }
export type PeriodViews = {
  /** The page bar: "Each fiscal year" or "Each fiscal quarter", and the one period control. */
  top: ReactNode
  revenue?: { chart: ReactNode; below: ReactNode }
  margin?: ChapterOverride
  cash?: ChapterOverride
  fcf?: ChapterOverride
  dividendsPaid?: ChapterOverride
}

const FCF_NOTE = 'Below zero, the business used more cash than it made.'

export function periodViews(input: PeriodInput): PeriodViews {
  const { annual, quarterly, ticker, currency, lock } = input
  const q = input.hasQuarters && input.period === 'quarterly'
  const quarters = input.hasQuarters ? quarterly : { revenue: [], cashDebt: [], fcf: [], dividendsPaid: [] }
  const revenueQ = quarterPoints(quarters.revenue)
  const fcfQ = onlyYearDerived(quarterPoints(quarters.fcf))
  const dividendsQ = onlyYearDerived(quarterPoints(quarters.dividendsPaid))
  const top = (
    <div className={styles.pageBar} data-period-bar="">
      <p className={styles.pageBarLabel}>{q ? 'Each fiscal quarter' : 'Each fiscal year'}</p>
      <PeriodControl quarterly={q} available={input.hasQuarters} />
    </div>
  )
  // Each series is written in its own rows' currency (converted only when every amount converted).
  const own = (points: readonly ReportedPoint[]) => points.at(-1)?.currency ?? currency
  const window = (points: QuarterPoint[], series: readonly ReportedPoint[], label: string, yearLines = false) => (
    <QuarterWindow points={points} currency={own(series)} ariaLabel={label} lock={lock} ticker={ticker} yearLines={yearLines} />
  )

  const years: PeriodViews = {
    top,
    revenue: annual.revenue.length ? {
      chart: <SplitYears rows={yearRows(annual.revenue, revenueQ)} currency={own(annual.revenue)} ariaLabel="Reported revenue by fiscal year, each year made of its quarters" />,
      below: <GrowthBlock rows={input.growth.rows} breaks={input.growth.breaks} />,
    } : undefined,
    fcf: annual.fcf.length ? { chart: <FcfTotals rows={yearRows(annual.fcf, fcfQ)} currency={own(annual.fcf)} />, note: FCF_NOTE } : undefined,
    dividendsPaid: annual.dividendsPaid.length ? {
      chart: <SplitYears rows={yearRows(annual.dividendsPaid, dividendsQ)} currency={own(annual.dividendsPaid)} ariaLabel="Total dividends paid by fiscal year, each year made of its quarters" />,
    } : undefined,
  }
  if (!q) return years

  // A chapter without quarters of its own keeps its Years drawing.
  return {
    top,
    revenue: revenueQ.length ? { chart: window(revenueQ, quarters.revenue, 'Reported revenue by fiscal quarter'), below: <GrowthYearsOnly /> } : years.revenue,
    margin: { actions: <span className={styles.mark} data-annual-only="">Years only</span> },
    cash: quarters.cashDebt.length ? { chart: <CashDebtChart points={quarters.cashDebt.slice(-8)} />, note: 'Rows are the latest 8 quarter ends.' } : undefined,
    fcf: fcfQ.length ? { chart: window(fcfQ, quarters.fcf, 'Free cash flow by fiscal quarter', true), note: FCF_NOTE } : years.fcf,
    dividendsPaid: dividendsQ.length ? { chart: window(dividendsQ, quarters.dividendsPaid, 'Total dividends paid by fiscal quarter') } : years.dividendsPaid,
  }
}
