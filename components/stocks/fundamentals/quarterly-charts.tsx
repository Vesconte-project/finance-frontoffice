/**
 * The chart overrides each quarterly variant puts into the Fundamentals chapters
 * (`?qv=a|b|c`). PROTOTYPE for the founder's choice; not the final structure.
 *
 * A: one page switch (`?period=quarterly`) drives every eligible chart.
 * B: each eligible chart has its own Years/Quarters switch, default years.
 * C: no switch. Flows are year bars split into their quarters, with the year in
 *    progress drawn from the quarters it has; balances add the latest quarter
 *    end on top; ratios add the latest quarter beside the years.
 */
import Link from 'next/link'
import type { ReactNode } from 'react'
import CashDebtChart from '@/components/stocks/fundamentals/CashDebtChart'
import type { ReportedBar } from '@/components/stocks/research/ReportedBars'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import type { CashDebtPoint } from '@/lib/capital-statements'
import { formatChartMoney, formatCompactMoney } from '@/lib/currency'
import { formatFraction, type ReportedPoint } from '@/lib/statement-reading'
import {
  COMPACT_QUARTERS,
  HISTORY_YEARS,
  axisNames,
  periodName,
  windowPeriods,
  type QuarterlyVariant,
  type StatementPeriod,
} from '@/lib/statement-period'
import { ChartPeriodSwitch, PagePeriodSwitch, PeriodBars, QuarterStackBars, type PeriodBarsView, type StackYear } from './QuarterlyViews'
import styles from './Quarterly.module.css'

export type SeriesSet = {
  revenue: ReportedPoint[]
  margins: ReportedPoint[]
  cashDebt: CashDebtPoint[]
  fcf: ReportedPoint[]
  dividendsPaid: ReportedPoint[]
}

export type QuarterlyInput = {
  variant: QuarterlyVariant
  /** Variant A only: the page's period from `?period=`. */
  period: StatementPeriod
  /** The signed-out window is drawn (prototype: `?qlock=1`; the real build reads the reader's plan). */
  signedOut: boolean
  /** The company reports quarters at all (a 20-F or 40-F filer reports years only). */
  hasQuarters: boolean
  ticker: string
  currency: string
  annual: SeriesSet
  quarterly: SeriesSet
}

export type ChapterOverride = { chart?: ReactNode; actions?: ReactNode; note?: string }
export type QuarterlyOverrides = {
  top?: ReactNode
  revenue?: ChapterOverride
  margin?: ChapterOverride
  cash?: ChapterOverride
  fcf?: ChapterOverride
  dividendsPaid?: ChapterOverride
}

const LOCK_LABEL = 'Free account'
const DERIVED_NOTE = 'Dashed: worked out from reported totals.'

function lockedSlots(signedOut: boolean, period: StatementPeriod) {
  if (!signedOut) return undefined
  const free = windowPeriods('free', period) ?? 0
  const open = windowPeriods('anonymous', period) ?? 0
  const wide = Math.max(0, free - open)
  return { wide, compact: period === 'quarterly' ? 4 : wide, label: LOCK_LABEL }
}

function barsOf(points: readonly ReportedPoint[], label: (value: number) => string): ReportedBar[] {
  return points.map((point, index) => ({
    key: point.periodEnd,
    value: point.value,
    valueLabel: label(point.value),
    ...axisNames(points, index),
    highlighted: index === points.length - 1,
    derived: Boolean(point.derived),
  }))
}

function view(points: readonly ReportedPoint[], label: (value: number) => string, what: string, period: StatementPeriod, signedOut: boolean): PeriodBarsView {
  const quarterly = period === 'quarterly'
  const derived = points.some((point) => point.derived)
  return {
    bars: barsOf(points, label),
    ariaLabel: points.length ? `${what} by fiscal ${quarterly ? 'quarter' : 'year'}, ${periodName(points[0])} to ${periodName(points.at(-1)!)}` : what,
    compactLast: quarterly ? COMPACT_QUARTERS : undefined,
    values: quarterly ? { wide: 'ends', compact: 'ends' } : undefined,
    locked: lockedSlots(signedOut, period),
    note: derived ? <p className={styles.key} data-derived-note="">{DERIVED_NOTE}</p> : null,
  }
}

const money = (currency: string) => (value: number) => formatChartMoney(value, currency) ?? ''

/** The latest quarters of a balance, as rows of the cash-and-debt table. */
const RECENT_QUARTER_ROWS = 8

function cashTable(points: CashDebtPoint[], quarterly: boolean) {
  return <CashDebtChart points={quarterly ? points.slice(-RECENT_QUARTER_ROWS) : points} />
}

function AnnualOnly({ children = 'Annual only' }: { children?: ReactNode }) {
  return <span className={styles.mark} data-annual-only="">{children}</span>
}

/** One locked band per page: what a free account opens, in the page's period. */
function HistoryLock({ period, ticker }: { period: StatementPeriod; ticker: string }) {
  const years = HISTORY_YEARS.free
  const name = period === 'quarterly' ? `${years * 4} quarters` : `${years} years`
  const back = encodeURIComponent(`/stocks/${ticker}/fundamentals`)
  return (
    <div className={styles.lockBand} data-history-lock="">
      <StatePrompt
        id="statements.history.signed-out"
        params={{ name }}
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

/** Group a flow's quarters under its fiscal years; a year is split only when its quarters are all there and add up. */
function stackYears(annual: readonly ReportedPoint[], quarters: readonly ReportedPoint[], label: (value: number) => string): StackYear[] {
  const years = [...new Set([...annual.map((point) => point.year), ...quarters.map((point) => point.year)])].sort((a, b) => a - b)
  const rows = years.map((year): StackYear | null => {
    const total = annual.find((point) => point.year === year) ?? null
    const own = quarters.filter((point) => point.year === year).sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))
    const parts = own.map((point) => ({ quarter: point.quarter ?? '', value: point.value, label: `${point.quarter} FY${year}: ${label(point.value)}`, derived: Boolean(point.derived) }))
    const yy = `'${String(year).slice(-2)}`
    if (total) {
      const sum = own.reduce((acc, point) => acc + point.value, 0)
      const complete = own.length === 4 && Math.abs(sum - total.value) <= Math.abs(total.value) * 0.01
      return { key: String(year), axisLabel: String(year), axisShort: yy, totalLabel: label(total.value), partialLabel: null, height: total.value, quarters: complete ? parts : [] }
    }
    if (own.length === 0 || own.length === 4) return null
    const first = own[0].quarter
    const last = own.at(-1)!.quarter
    return {
      key: String(year), axisLabel: `${year} so far`, axisShort: yy,
      totalLabel: null, partialLabel: first === last ? first ?? null : `${first}–${last}`,
      height: own.reduce((acc, point) => acc + point.value, 0), quarters: parts,
    }
  })
  const list = rows.filter((row): row is StackYear => row !== null)
  if (list.length) list[list.length - 1].highlighted = true
  return list
}

export function quarterlyOverrides(input: QuarterlyInput): QuarterlyOverrides {
  const { variant, annual, quarterly, signedOut, ticker } = input
  const fmt = money(input.currency)
  const pct = (value: number) => formatFraction(value)

  if (variant === 'a') {
    const period: StatementPeriod = input.hasQuarters ? input.period : 'annual'
    const set = period === 'quarterly' ? quarterly : annual
    const q = period === 'quarterly'
    return {
      top: (
        <div className={styles.pageBar}>
          <p className={styles.pageBarLabel}>{q ? 'Each fiscal quarter' : 'Each fiscal year'}</p>
          <PagePeriodSwitch quarterly={q} available={input.hasQuarters} />
          {signedOut ? <div style={{ flexBasis: '100%' }}><HistoryLock period={period} ticker={ticker} /></div> : null}
        </div>
      ),
      revenue: set.revenue.length ? {
        chart: <PeriodBars view={view(set.revenue, fmt, 'Reported revenue', period, signedOut)} />,
        actions: q ? <AnnualOnly>% growth: years only</AnnualOnly> : undefined,
      } : undefined,
      margin: set.margins.length ? { chart: <PeriodBars view={view(set.margins, pct, 'Operating margin', period, signedOut)} />, note: q ? 'Bars show each fiscal quarter.' : undefined } : undefined,
      cash: set.cashDebt.length ? { chart: cashTable(set.cashDebt, q), note: q ? `Rows are the latest ${RECENT_QUARTER_ROWS} quarter ends.` : undefined } : undefined,
      fcf: set.fcf.length ? { chart: <PeriodBars view={view(set.fcf, fmt, 'Free cash flow', period, signedOut)} />, note: q ? 'Bars show each fiscal quarter. Below zero, the business used more cash than it made.' : undefined } : undefined,
      dividendsPaid: set.dividendsPaid.length ? { chart: <PeriodBars view={{ ...view(set.dividendsPaid, (value) => formatCompactMoney(value, input.currency), 'Total dividends paid', period, signedOut), compactLast: q ? 8 : undefined }} /> } : undefined,
    }
  }

  if (variant === 'b') {
    const pair = (points: { a: ReportedPoint[]; q: ReportedPoint[] }, label: (value: number) => string, what: string, id: string) => (
      <ChartPeriodSwitch
        id={id}
        annual={<PeriodBars view={view(points.a, label, what, 'annual', signedOut)} />}
        quarterly={input.hasQuarters && points.q.length ? <PeriodBars view={view(points.q, label, what, 'quarterly', signedOut)} /> : null}
      />
    )
    return {
      top: signedOut ? <div className={styles.pageBar}><HistoryLock period="annual" ticker={ticker} /></div> : undefined,
      revenue: annual.revenue.length ? { chart: pair({ a: annual.revenue, q: quarterly.revenue }, fmt, 'Reported revenue', 'Revenue'), actions: input.hasQuarters ? undefined : <AnnualOnly>Reports yearly</AnnualOnly> } : undefined,
      margin: annual.margins.length ? { chart: pair({ a: annual.margins, q: quarterly.margins }, pct, 'Operating margin', 'Operating margin'), note: 'Bars show each fiscal year or quarter.' } : undefined,
      cash: annual.cashDebt.length ? {
        chart: <ChartPeriodSwitch id="Cash and debt" annual={cashTable(annual.cashDebt, false)} quarterly={input.hasQuarters && quarterly.cashDebt.length ? cashTable(quarterly.cashDebt, true) : null} />,
      } : undefined,
      fcf: annual.fcf.length ? { chart: pair({ a: annual.fcf, q: quarterly.fcf }, fmt, 'Free cash flow', 'Free cash flow'), note: 'Below zero, the business used more cash than it made.' } : undefined,
      dividendsPaid: annual.dividendsPaid.length ? { chart: pair({ a: annual.dividendsPaid, q: quarterly.dividendsPaid }, (value) => formatCompactMoney(value, input.currency), 'Total dividends paid', 'Total dividends paid') } : undefined,
    }
  }

  // C
  const lockedC = lockedSlots(signedOut, 'annual')
  const stack = (a: ReportedPoint[], q: ReportedPoint[], label: (value: number) => string, what: string) => {
    const years = stackYears(a, input.hasQuarters ? q : [], label)
    return <QuarterStackBars years={years} ariaLabel={`${what} by fiscal year, split into quarters where reported`} locked={lockedC} derivedNote={q.some((point) => point.derived)} />
  }
  const latestQuarter = input.hasQuarters ? quarterly.margins.at(-1) : undefined
  const marginBars: ReportedBar[] = [
    ...barsOf(annual.margins, pct).map((bar) => ({ ...bar, highlighted: false })),
    ...(latestQuarter ? [{ key: `q-${latestQuarter.periodEnd}`, value: latestQuarter.value, valueLabel: pct(latestQuarter.value), axisLabel: periodName(latestQuarter), axisShort: latestQuarter.quarter ?? null, highlighted: true }] : []),
  ]
  const latestBalance = input.hasQuarters ? quarterly.cashDebt.at(-1) : undefined
  const balanceRows = latestBalance && !annual.cashDebt.some((point) => point.periodEnd === latestBalance.periodEnd) ? [...annual.cashDebt, latestBalance] : annual.cashDebt
  return {
    top: signedOut ? <div className={styles.pageBar}><HistoryLock period="annual" ticker={ticker} /></div> : undefined,
    revenue: annual.revenue.length ? { chart: stack(annual.revenue, quarterly.revenue, fmt, 'Reported revenue'), actions: input.hasQuarters ? undefined : <AnnualOnly>Reports yearly</AnnualOnly> } : undefined,
    margin: annual.margins.length ? {
      chart: <PeriodBars view={{ bars: marginBars, ariaLabel: 'Operating margin by fiscal year, and the latest quarter', locked: lockedC }} />,
      note: latestQuarter ? `Bars show each fiscal year, then the latest quarter, ${periodName(latestQuarter)}.` : undefined,
    } : undefined,
    cash: annual.cashDebt.length ? { chart: cashTable(balanceRows, false), note: latestBalance ? 'Yearly rows, with the latest quarter end on top.' : undefined } : undefined,
    fcf: annual.fcf.length ? { chart: stack(annual.fcf, quarterly.fcf, fmt, 'Free cash flow') } : undefined,
    dividendsPaid: annual.dividendsPaid.length ? { chart: stack(annual.dividendsPaid, quarterly.dividendsPaid, (value) => formatCompactMoney(value, input.currency), 'Total dividends paid') } : undefined,
  }
}
