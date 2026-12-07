/**
 * What each Fundamentals chapter draws for the page's period (docs/design/quarterly-view-spec.md,
 * section 6). Built on the server from served annual and quarterly statements.
 *
 * | Chapter          | Years                        | Quarters                      |
 * | Revenue          | split-year bars + Growth     | window + strip + lock + Growth |
 * | Operating margin | year bars                    | "Years only"                  |
 * | Cash and debt    | year-end rows                | latest quarter ends (up to 8) |
 * | Free cash flow   | year bars, quarters on hover | one series, year lines        |
 * | Dividends paid   | split-year bars              | window (Q4 marked worked out) |
 *
 * In Quarters, a chapter without quarterly rows keeps its Years drawing and says "Years only".
 */
import type { ReactNode } from 'react'
import CashDebtChart from '@/components/stocks/fundamentals/CashDebtChart'
import type { CashDebtPoint } from '@/lib/capital-statements'
import type { CurrencyBreak, GrowthPeriod } from '@/lib/revenue-growth'
import { lockedPeriods, onlyYearDerived, quarterPoints, yearRows, type HistoryTier, type HistoryWindow, type QuarterPoint, type StatementPeriod } from '@/lib/statement-period'
import type { ReportedPoint } from '@/lib/statement-reading'
import { FcfTotals } from './FcfTotals'
import { GrowthBlock, GrowthYearsOnly } from './GrowthChart'
import { PeriodControl, QuarterWindow, SplitYears, type QuarterAvailability } from './PeriodCharts'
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
  /** Whether quarters were served: 'unknown' when a quarterly read failed or was unavailable. */
  quarters: QuarterAvailability
  ticker: string
  currency: string
  annual: SeriesSet
  quarterly: SeriesSet
  /** Revenue growth per fiscal year, with the reason a year has none. */
  growth: { rows: GrowthPeriod[]; breaks: CurrencyBreak[] }
  /**
   * Revenue growth per fiscal quarter on the same quarter a year earlier; null or absent when
   * none is served, and the Growth block then says "Years only" in Quarters.
   */
  quarterGrowth?: { rows: GrowthPeriod[]; breaks: CurrencyBreak[]; limited: boolean } | null
  /** The quarterly growth read failed: the block shows nothing rather than "Years only". */
  quarterGrowthFailed?: boolean
  /** The reader's history tier and today's date: each series' plan edge is worked out from its own first quarter. */
  tier: HistoryTier
  today: string
  /**
   * The backend's own cut per series, when served: revenue from the quarterly income read,
   * free cash flow from the quarterly cash-flow read, dividends from the corporate-actions read.
   */
  windows?: { revenue?: HistoryWindow | null; fcf?: HistoryWindow | null; dividendsPaid?: HistoryWindow | null }
  /** The plan cut the annual history: the first year's growth is "not on your plan", not "first on record". */
  historyLimited: boolean
  /**
   * Quarterly reads that failed or were unavailable, by statement: a chapter whose own read
   * failed keeps its Years drawing without "Years only", which would say no quarters exist.
   */
  failed?: { cashFlow?: boolean; balance?: boolean }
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
const YEARS_ONLY = <span className={styles.mark} data-annual-only="">Years only</span>

export function periodViews(input: PeriodInput): PeriodViews {
  const { annual, quarterly, ticker, currency, tier, today } = input
  const served = input.quarters === 'yes'
  const q = served && input.period === 'quarterly'
  const quarters = served ? quarterly : { revenue: [], cashDebt: [], fcf: [], dividendsPaid: [] }
  const revenueQ = quarterPoints(quarters.revenue)
  const fcfQ = onlyYearDerived(quarterPoints(quarters.fcf))
  const dividendsQ = onlyYearDerived(quarterPoints(quarters.dividendsPaid))
  const top = (
    <div className={styles.pageBar} data-period-bar="">
      <p className={styles.pageBarLabel}>{q ? 'Each fiscal quarter' : 'Each fiscal year'}</p>
      <PeriodControl quarterly={q} available={input.quarters} />
    </div>
  )
  // Each series is written in its own rows' currency (converted only when every amount converted).
  const own = (points: readonly ReportedPoint[]) => points.at(-1)?.currency ?? currency
  // Each series' plan edge comes from its own first quarter: a company that began paying
  // dividends recently has nothing withheld there, so that window gets no lock.
  const window = (points: QuarterPoint[], series: readonly ReportedPoint[], label: string, served: HistoryWindow | null | undefined, yearLines = false) => {
    const fake = lockedPeriods(tier, 'quarterly', points[0]?.periodEnd, today, served)
    const reader = served?.tier ?? tier
    const lock = fake > 0 && reader !== 'subscription' ? { kind: reader === 'free' ? 'free' as const : 'signed-out' as const, fake } : undefined
    return <QuarterWindow points={points} currency={own(series)} ariaLabel={label} lock={lock} ticker={ticker} yearLines={yearLines} />
  }

  const years: PeriodViews = {
    top,
    revenue: annual.revenue.length ? {
      chart: <SplitYears rows={yearRows(annual.revenue, revenueQ)} currency={own(annual.revenue)} ariaLabel="Reported revenue by fiscal year" />,
      below: <GrowthBlock rows={input.growth.rows} breaks={input.growth.breaks} limited={input.historyLimited} />,
    } : undefined,
    fcf: annual.fcf.length ? { chart: <FcfTotals rows={yearRows(annual.fcf, fcfQ)} currency={own(annual.fcf)} />, note: FCF_NOTE } : undefined,
    dividendsPaid: annual.dividendsPaid.length ? {
      chart: <SplitYears rows={yearRows(annual.dividendsPaid, dividendsQ)} currency={own(annual.dividendsPaid)} ariaLabel="Total dividends paid by fiscal year" figureLabel="Total annual dividends paid" />,
    } : undefined,
  }
  if (!q) return years

  // A chapter without quarters of its own keeps its Years drawing and says "Years only";
  // when its own quarterly read failed, it says nothing (a failed read is not "no quarters").
  const yearsOnly = (failed?: boolean) => (failed ? undefined : YEARS_ONLY)
  const cashRows = quarters.cashDebt.slice(-8)
  return {
    top,
    revenue: revenueQ.length ? {
      chart: window(revenueQ, quarters.revenue, 'Reported revenue by fiscal quarter', input.windows?.revenue),
      below: input.quarterGrowth?.rows.length
        ? <GrowthBlock rows={input.quarterGrowth.rows} breaks={input.quarterGrowth.breaks} quarters limited={input.quarterGrowth.limited} />
        : input.quarterGrowthFailed ? undefined : <GrowthYearsOnly />,
    } : years.revenue,
    margin: { actions: YEARS_ONLY },
    cash: cashRows.length
      ? { chart: <CashDebtChart points={cashRows} />, note: cashRows.length === 1 ? 'The row is the latest quarter end.' : `Rows are the latest ${cashRows.length} quarter ends.` }
      : { actions: yearsOnly(input.failed?.balance) },
    fcf: fcfQ.length ? { chart: window(fcfQ, quarters.fcf, 'Free cash flow by fiscal quarter', input.windows?.fcf, true), note: FCF_NOTE } : { ...years.fcf, actions: yearsOnly(input.failed?.cashFlow) },
    dividendsPaid: dividendsQ.length ? { chart: window(dividendsQ, quarters.dividendsPaid, 'Total dividends paid by fiscal quarter', input.windows?.dividendsPaid) } : { ...years.dividendsPaid, actions: yearsOnly(input.failed?.cashFlow) },
  }
}
