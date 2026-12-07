/**
 * Quarterly exploration, round 2 (`?qv=1`): what each Fundamentals chapter draws
 * for the page's period. PROTOTYPE for the founder's choice.
 *
 * Query: `period=quarterly` (default years) · `qm=window|focus|multiples` (the
 * Quarters treatment) · `qc=bar|annotate` (how the period and the unit choice
 * live together) · `qlock=1` (draw the signed-out window).
 */
import Link from 'next/link'
import type { ReactNode } from 'react'
import CashDebtChart from '@/components/stocks/fundamentals/CashDebtChart'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import type { CashDebtPoint } from '@/lib/capital-statements'
import { HISTORY_YEARS, windowPeriods, type StatementPeriod } from '@/lib/statement-period'
import type { ReportedPoint } from '@/lib/statement-reading'
import { DerivedNote, PeriodControl, QuarterSeries, SplitYears, type Locked, type QuarterPoint, type ValueFormat, type YearRow } from './PeriodCharts'
import styles from './PeriodCharts.module.css'

export type SeriesSet = {
  revenue: ReportedPoint[]
  revenueGrowth: ReportedPoint[]
  margins: ReportedPoint[]
  cashDebt: CashDebtPoint[]
  fcf: ReportedPoint[]
  dividendsPaid: ReportedPoint[]
}

export type QuarterMode = 'window' | 'focus' | 'multiples'
export type ControlsArrangement = 'bar' | 'annotate'

export type PeriodInput = {
  period: StatementPeriod
  mode: QuarterMode
  controls: ControlsArrangement
  signedOut: boolean
  hasQuarters: boolean
  ticker: string
  currency: string
  annual: SeriesSet
  quarterly: SeriesSet
}

export type ChapterOverride = { chart?: ReactNode; actions?: ReactNode; note?: string }
export type PeriodOverrides = {
  top?: ReactNode
  revenue?: ChapterOverride & { growthChart?: ReactNode; hideUnits?: boolean; historyLocked?: boolean }
  margin?: ChapterOverride
  cash?: ChapterOverride
  fcf?: ChapterOverride
  dividendsPaid?: ChapterOverride
}

const LOCK_LABEL = 'Free account'

function locked(signedOut: boolean, period: StatementPeriod): Locked | undefined {
  if (!signedOut) return undefined
  return { slots: Math.max(0, (windowPeriods('free', period) ?? 0) - (windowPeriods('anonymous', period) ?? 0)), label: LOCK_LABEL }
}

function quarterPoints(points: readonly ReportedPoint[], growth: readonly ReportedPoint[] = []): QuarterPoint[] {
  return points.filter((point) => point.quarter).map((point) => ({
    periodEnd: point.periodEnd, year: point.year, quarter: point.quarter!, value: point.value,
    ...(point.derived ? { derived: point.derived } : {}),
    growth: growth.find((g) => g.periodEnd === point.periodEnd)?.value ?? null,
  }))
}

/** A year's bar is split only when its four quarters are all there and add up to the reported year. */
function yearRows(annual: readonly ReportedPoint[], quarters: QuarterPoint[], growth: readonly ReportedPoint[] = []): YearRow[] {
  const years = [...new Set([...annual.map((p) => p.year), ...quarters.map((p) => p.year)])].sort((a, b) => a - b)
  return years.flatMap((year): YearRow[] => {
    const total = annual.find((p) => p.year === year) ?? null
    const own = quarters.filter((p) => p.year === year)
    if (total) {
      const sum = own.reduce((acc, p) => acc + p.value, 0)
      const complete = own.length === 4 && Math.abs(sum - total.value) <= Math.max(1, Math.abs(total.value) * 0.01)
      return [{ year, total: total.value, growth: growth.find((g) => g.year === year)?.value ?? null, quarters: complete ? own : [] }]
    }
    // A year in progress: only the quarters it has; never a total.
    return own.length && own.length < 4 ? [{ year, total: null, growth: null, quarters: own }] : []
  })
}

function HistoryLock({ period, ticker }: { period: StatementPeriod; ticker: string }) {
  const years = HISTORY_YEARS.free
  const back = encodeURIComponent(`/stocks/${ticker}/fundamentals`)
  return (
    <div className={styles.lock} data-history-lock="">
      <StatePrompt
        id="statements.history.signed-out"
        params={{ name: period === 'quarterly' ? `${years * 4} quarters` : `${years} years` }}
        actions={(copy) => (
          <>
            <Link href={`/sign-up?redirect_url=${back}`} className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>
            <Link href={`/sign-in?redirect_url=${back}`} className={buttonClass({ variant: 'ghost', size: 'sm' })}>{copy.secondary}</Link>
          </>
        )}
      />
    </div>
  )
}

function AnnualOnly({ children = 'Years only' }: { children?: ReactNode }) {
  return <span className={styles.mark} data-annual-only="">{children}</span>
}

export function periodOverrides(input: PeriodInput): PeriodOverrides {
  const { annual, quarterly, signedOut, ticker } = input
  const period: StatementPeriod = input.hasQuarters ? input.period : 'annual'
  const q = period === 'quarterly'
  const money: ValueFormat = { kind: 'money', currency: input.currency }
  const percent: ValueFormat = { kind: 'percent' }
  const annotate = input.controls === 'annotate'
  const lockYears = locked(signedOut, 'annual')
  const lockQuarters = locked(signedOut, 'quarterly')

  const top = (
    <>
      <div className={styles.pageBar} data-period-bar="">
        <p className={styles.pageBarLabel}>{q ? 'Each fiscal quarter' : 'Each fiscal year'}</p>
        <PeriodControl quarterly={q} available={input.hasQuarters} />
      </div>
      {signedOut ? <HistoryLock period={period} ticker={ticker} /> : null}
    </>
  )

  const revenueQ = quarterPoints(quarterly.revenue, quarterly.revenueGrowth)
  const fcfQ = quarterPoints(quarterly.fcf)
  const divQ = quarterPoints(quarterly.dividendsPaid)
  const hasQ = input.hasQuarters
  const series = (points: QuarterPoint[], format: ValueFormat, what: string) => (
    <>
      <QuarterSeries mode={input.mode} points={points} format={format} ariaLabel={`${what} by fiscal quarter`} locked={lockQuarters} />
      <DerivedNote show={points.some((p) => p.derived)} />
    </>
  )
  const split = (a: ReportedPoint[], points: QuarterPoint[], format: ValueFormat, what: string, growth: ReportedPoint[] = []) => (
    <SplitYears rows={yearRows(a, hasQ ? points : [], growth)} format={format} ariaLabel={`${what} by fiscal year, each year made of its quarters`} locked={lockYears} growthRow={annotate && growth.length > 0} />
  )

  if (!q) {
    const latestBalance = hasQ ? quarterly.cashDebt.at(-1) : undefined
    const balanceRows = latestBalance && !annual.cashDebt.some((p) => p.periodEnd === latestBalance.periodEnd) ? [...annual.cashDebt, latestBalance] : annual.cashDebt
    return {
      top,
      revenue: annual.revenue.length ? { chart: split(annual.revenue, revenueQ, money, 'Reported revenue', annual.revenueGrowth), hideUnits: annotate, historyLocked: signedOut } : undefined,
      cash: annual.cashDebt.length ? { chart: <CashDebtChart points={balanceRows} />, note: latestBalance ? 'Yearly rows, with the latest quarter end on top.' : undefined } : undefined,
      fcf: annual.fcf.length ? { chart: split(annual.fcf, fcfQ, money, 'Free cash flow'), note: 'Below zero, the business used more cash than it made.' } : undefined,
      dividendsPaid: annual.dividendsPaid.length ? { chart: split(annual.dividendsPaid, divQ, money, 'Total dividends paid') } : undefined,
    }
  }

  return {
    top,
    revenue: revenueQ.length ? {
      chart: series(revenueQ, money, 'Reported revenue'),
      growthChart: annotate ? undefined : (revenueQ.some((p) => p.growth !== null)
        ? <QuarterSeries mode={input.mode} points={revenueQ.flatMap((p) => (p.growth === null || p.growth === undefined ? [] : [{ ...p, value: p.growth, derived: undefined }]))} format={percent} ariaLabel="Revenue growth on the same quarter a year earlier" />
        : undefined),
      hideUnits: annotate,
      historyLocked: signedOut,
    } : undefined,
    margin: { actions: <AnnualOnly /> },
    cash: quarterly.cashDebt.length ? { chart: <CashDebtChart points={quarterly.cashDebt.slice(-8)} />, note: 'Rows are the latest 8 quarter ends.' } : undefined,
    fcf: fcfQ.length ? { chart: series(fcfQ, money, 'Free cash flow'), note: 'Below zero, the business used more cash than it made.' } : undefined,
    dividendsPaid: divQ.length ? { chart: series(divQ, money, 'Total dividends paid') } : undefined,
  }
}
