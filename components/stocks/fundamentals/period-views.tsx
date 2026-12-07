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
import { formatFraction, type ReportedPoint } from '@/lib/statement-reading'
import { DerivedNote, PeriodControl, QuarterSeries, SplitYears, type HatchLook, type Locked, type QuarterLock, type SplitLayout, type QuarterPoint, type ValueFormat, type YearRow } from './PeriodCharts'
import { FcfBridge, FcfGrouped, FcfPlain } from './FcfYears'
import { GrowthBars, GrowthTrend, InflationChart, LensChart, LensControl, PaceChart, type Lens } from './Lenses'
import { PROTOTYPE_CPI, prototypeInflation } from '@/lib/prototype-cpi'
import { Info } from 'lucide-react'
import { GrowthChart } from './GrowthChart'
import { growthWord, growthWordGap, realGrowth, type CurrencyBreak, type GrowthPeriod, type NoGrowth } from './growth-trend'
import fundamentalsStyles from './Fundamentals.module.css'
import { GrowthBlock, GrowthCard, GrowthRatesBlock, InflationCard, PaceCard } from './GrowthBlocks'
import { FcfTotals } from './FcfTotals'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import styles from './PeriodCharts.module.css'

export type SeriesSet = {
  revenue: ReportedPoint[]
  revenueGrowth: ReportedPoint[]
  margins: ReportedPoint[]
  cashDebt: CashDebtPoint[]
  fcf: ReportedPoint[]
  /** Round 6: revenue in every reporting currency (the series above keeps only the latest). */
  revenueAll?: ReportedPoint[]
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
  revenue?: ChapterOverride & { growthChart?: ReactNode; hideUnits?: boolean; historyLocked?: boolean; aside?: ReactNode; below?: ReactNode }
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

/* ------------------------------------------------------------------ round 3 */

export type Round3Input = {
  period: StatementPeriod
  hasQuarters: boolean
  ticker: string
  currency: string
  annual: SeriesSet
  quarterly: SeriesSet
  /** `lc`: where the lens control sits. */
  lensControl: 'switch' | 'tabs'
  /** `gl`: growth as today's bars, or bars with a 3-year average line. */
  growthLook: 'bars' | 'trend'
  /** `fcf`: free cash flow in Years. */
  fcf: 'grouped' | 'bridge' | 'plain'
  /** `qlock`: the reader's plan, to draw the window's locked edge. */
  lock?: QuarterLock['kind']
}

/** Round 3 (`?qv=3`): one page period, one lens control on Revenue, FCF in Years, the locked window. */
export function round3Overrides(input: Round3Input): PeriodOverrides {
  const { annual, quarterly, ticker } = input
  const period: StatementPeriod = input.hasQuarters ? input.period : 'annual'
  const q = period === 'quarterly'
  const money: ValueFormat = { kind: 'money', currency: input.currency }
  const percent: ValueFormat = { kind: 'percent' }
  const lock: QuarterLock | undefined = input.lock ? { kind: input.lock, fake: 12 } : undefined
  const top = (
    <div className={styles.pageBar} data-period-bar="">
      <p className={styles.pageBarLabel}>{q ? 'Each fiscal quarter' : 'Each fiscal year'}</p>
      <PeriodControl quarterly={q} available={input.hasQuarters} />
    </div>
  )
  const revenueQ = quarterPoints(quarterly.revenue, quarterly.revenueGrowth)
  const fcfQ = quarterPoints(quarterly.fcf)
  const divQ = quarterPoints(quarterly.dividendsPaid)
  const window = (points: QuarterPoint[], format: ValueFormat, what: string) => (
    <QuarterSeries mode="window" points={points} format={format} ariaLabel={what} lock={lock} ticker={ticker} />
  )
  const available: Lens[] = q ? ['amount', 'growth'] : ['amount', 'growth', 'pace', 'inflation']
  const amount = q
    ? window(revenueQ, money, 'Reported revenue by fiscal quarter')
    : <SplitYears rows={yearRows(annual.revenue, input.hasQuarters ? revenueQ : [], annual.revenueGrowth)} format={money} ariaLabel="Reported revenue by fiscal year, each year made of its quarters" />
  const quarterGrowth = revenueQ.flatMap((p) => (p.growth === null || p.growth === undefined ? [] : [{ ...p, value: p.growth, derived: undefined }]))
  const growth = q
    ? window(quarterGrowth, percent, 'Revenue growth on the same quarter a year earlier')
    : input.growthLook === 'trend' ? <GrowthTrend points={annual.revenueGrowth} /> : <GrowthBars points={annual.revenueGrowth} ariaLabel="Annual revenue growth against the year before" />
  const lensChart = (
    <LensChart available={available} amount={amount} growth={growth}
      pace={<PaceChart points={annual.revenue} currency={input.currency} />}
      inflation={<InflationChart points={annual.revenue} cpi={PROTOTYPE_CPI} currency={input.currency} />} />
  )
  const fcfRows = yearRows(annual.fcf, input.hasQuarters ? fcfQ : [])
  const fcfYears = input.fcf === 'grouped' ? <FcfGrouped rows={fcfRows} currency={input.currency} /> : input.fcf === 'plain' ? <FcfPlain rows={fcfRows} currency={input.currency} /> : <FcfBridge rows={fcfRows} currency={input.currency} />
  return {
    top,
    revenue: annual.revenue.length ? {
      chart: input.lensControl === 'tabs' ? <>{<LensControl available={available} style="tabs" />}{lensChart}</> : lensChart,
      actions: input.lensControl === 'switch' ? <LensControl key="lens" available={available} style="switch" /> : undefined,
      hideUnits: true,
      historyLocked: Boolean(lock),
    } : undefined,
    margin: q ? { actions: <AnnualOnly /> } : undefined,
    cash: q && quarterly.cashDebt.length ? { chart: <CashDebtChart points={quarterly.cashDebt.slice(-8)} />, note: 'Rows are the latest 8 quarter ends.' } : undefined,
    fcf: annual.fcf.length ? { chart: q ? window(fcfQ, money, 'Free cash flow by fiscal quarter') : fcfYears } : undefined,
    dividendsPaid: annual.dividendsPaid.length ? { chart: q ? window(divQ, money, 'Total dividends paid by fiscal quarter') : <SplitYears rows={yearRows(annual.dividendsPaid, input.hasQuarters ? divQ : [])} format={money} ariaLabel="Total dividends paid by fiscal year, each year made of its quarters" /> } : undefined,
  }
}

/* ------------------------------------------------------------------ round 4 */

export type Round4Input = Omit<Round3Input, 'lensControl' | 'growthLook' | 'fcf'> & {
  /** `rc`: growth, pace and inflation as side cards, or a full-width growth block with two cards under it. */
  composition: 'side' | 'row'
  /** `fl`: free cash flow quarters stacked up and down from zero, or side by side in each year. */
  fcfLayout: SplitLayout
  /** `hatch`: the derived-quarter hatch in Years. */
  hatch: HatchLook
}

/**
 * The fake history in the window: as many quarters as the next plan adds over the
 * reader's window (signed out: free's 20 less 8). Pro has no limit, so for a free
 * reader it is one more window of the same length. Never the real history's length.
 */
function fakeQuarters(kind: QuarterLock['kind']): number {
  const free = windowPeriods('free', 'quarterly') ?? 20
  return kind === 'signed-out' ? free - (windowPeriods('anonymous', 'quarterly') ?? 8) : free
}

export function round4Overrides(input: Round4Input): PeriodOverrides {
  const { annual, quarterly, ticker } = input
  const period: StatementPeriod = input.hasQuarters ? input.period : 'annual'
  const q = period === 'quarterly'
  const money: ValueFormat = { kind: 'money', currency: input.currency }
  const lock: QuarterLock | undefined = input.lock ? { kind: input.lock, fake: fakeQuarters(input.lock) } : undefined
  const top = (
    <div className={styles.pageBar} data-period-bar="">
      <p className={styles.pageBarLabel}>{q ? 'Each fiscal quarter' : 'Each fiscal year'}</p>
      <PeriodControl quarterly={q} available={input.hasQuarters} />
    </div>
  )
  const revenueQ = quarterPoints(quarterly.revenue, quarterly.revenueGrowth)
  const fcfQ = quarterPoints(quarterly.fcf)
  const divQ = quarterPoints(quarterly.dividendsPaid)
  const window = (points: QuarterPoint[], format: ValueFormat, what: string) => (
    <QuarterSeries mode="window" points={points} format={format} ariaLabel={what} lock={lock} ticker={ticker} />
  )
  const quarterGrowth = revenueQ.flatMap((p) => (p.growth === null || p.growth === undefined ? [] : [{ ...p, value: p.growth, derived: undefined }]))
  const growthPoints = q ? quarterGrowth : annual.revenueGrowth
  const amount = q
    ? window(revenueQ, money, 'Reported revenue by fiscal quarter')
    : <SplitYears rows={yearRows(annual.revenue, input.hasQuarters ? revenueQ : [], annual.revenueGrowth)} format={money} ariaLabel="Reported revenue by fiscal year, each year made of its quarters" hatch={input.hatch} />
  const pace = <PaceCard key="pace" revenue={annual.revenue} />
  const inflation = <InflationCard key="inflation" revenue={annual.revenue} cpi={PROTOTYPE_CPI} currency={input.currency} />
  const byBusiness = <BeingBuilt label="By business">Each business’s sales and how the mix moved are being added.</BeingBuilt>
  const revenue = input.composition === 'side'
    ? { aside: <><GrowthCard key="growth" points={growthPoints} quarterly={q} />{pace}{inflation}</>, below: undefined }
    : { aside: byBusiness, below: <div key="blocks" className={styles.blockStack}><GrowthBlock key="growth" points={growthPoints} quarterly={q} /><div key="row" className={styles.blockRow}>{pace}{inflation}</div></div> }
  const fcfRows = yearRows(annual.fcf, input.hasQuarters ? fcfQ : [])
  return {
    top,
    revenue: annual.revenue.length ? { chart: amount, hideUnits: true, historyLocked: Boolean(lock), ...revenue } : undefined,
    margin: q ? { actions: <AnnualOnly /> } : undefined,
    cash: q && quarterly.cashDebt.length ? { chart: <CashDebtChart points={quarterly.cashDebt.slice(-8)} />, note: 'Rows are the latest 8 quarter ends.' } : undefined,
    fcf: annual.fcf.length ? {
      chart: q ? window(fcfQ, money, 'Free cash flow by fiscal quarter') : <SplitYears rows={fcfRows} format={money} ariaLabel="Free cash flow by fiscal year, each year made of its quarters" layout={input.fcfLayout} hatch={input.hatch} />,
      note: 'Below zero, the business used more cash than it made.',
    } : undefined,
    dividendsPaid: annual.dividendsPaid.length ? { chart: q ? window(divQ, money, 'Total dividends paid by fiscal quarter') : <SplitYears rows={yearRows(annual.dividendsPaid, input.hasQuarters ? divQ : [])} format={money} ariaLabel="Total dividends paid by fiscal year, each year made of its quarters" hatch={input.hatch} /> } : undefined,
  }
}

/* ------------------------------------------------------------------ round 5 */

export type Round5Input = Omit<Round4Input, 'composition' | 'fcfLayout'> & {
  /** `gr`: the rates by horizon as a table (option 1) or a ladder of bars (option 2). */
  rates: 'table' | 'ladder'
}

/**
 * Round 5 (`?qv=5`): growth rates by horizon inside the Growth block (no Pace or inflation
 * cards); free cash flow as one bar per year with its quarters on hover, and one continuous
 * quarterly series with year lines; on phones the window's lock is a chip on the chart.
 */
export function round5Overrides(input: Round5Input): PeriodOverrides {
  const base = round4Overrides({ ...input, composition: 'row', fcfLayout: 'side' })
  const { annual, quarterly, ticker } = input
  const period: StatementPeriod = input.hasQuarters ? input.period : 'annual'
  const q = period === 'quarterly'
  const money: ValueFormat = { kind: 'money', currency: input.currency }
  const lock: QuarterLock | undefined = input.lock ? { kind: input.lock, fake: fakeQuarters(input.lock) } : undefined
  const window = (points: QuarterPoint[], what: string, yearLines = false) => (
    <QuarterSeries mode="window" points={points} format={money} ariaLabel={what} lock={lock} ticker={ticker} yearLines={yearLines} phoneLock />
  )
  const revenueQ = quarterPoints(quarterly.revenue, quarterly.revenueGrowth)
  // Cash-flow Q2/Q3 come from year-to-date subtraction of two filed figures; only Q4 (the year less
  // three quarters) is marked as derived, or nearly every cash-flow bar would carry the hatch.
  const onlyQ4 = (points: QuarterPoint[]) => points.map((p) => (p.derived && p.derived !== 'annual_minus_q1_q2_q3' ? { ...p, derived: undefined } : p))
  const fcfQ = onlyQ4(quarterPoints(quarterly.fcf))
  const quarterGrowth = revenueQ.flatMap((p) => (p.growth === null || p.growth === undefined ? [] : [{ ...p, value: p.growth, derived: undefined }]))
  const growth = (
    <GrowthRatesBlock key="growth" points={q ? quarterGrowth : annual.revenueGrowth} quarterly={q} revenue={annual.revenue}
      latestGrowth={annual.revenueGrowth.at(-1)?.value ?? null} cpi={PROTOTYPE_CPI} look={input.rates} />
  )
  return {
    ...base,
    revenue: base.revenue ? {
      ...base.revenue,
      ...(q ? { chart: window(revenueQ, 'Reported revenue by fiscal quarter') } : {}),
      below: growth,
    } : undefined,
    fcf: annual.fcf.length ? {
      chart: q ? window(fcfQ, 'Free cash flow by fiscal quarter', true) : <FcfTotals rows={yearRows(annual.fcf, input.hasQuarters ? fcfQ : [])} currency={input.currency} />,
      note: 'Below zero, the business used more cash than it made.',
    } : undefined,
    dividendsPaid: q && base.dividendsPaid ? { ...base.dividendsPaid, chart: window(onlyQ4(quarterPoints(quarterly.dividendsPaid)), 'Total dividends paid by fiscal quarter') } : base.dividendsPaid,
  }
}

/* ------------------------------------------------------------------ rounds 6-7 */

export type Round7Input = Round5Input & {
  /** Fiscal years shorter than twelve months (`fiscalTransition` flag, proposed), with their length. */
  transitions?: Array<{ year: number; months: number }>
}

/** Years: one period per reported fiscal year, in any currency, with the reason a bar is missing. */
function yearPeriods(revenue: ReportedPoint[], growth: ReportedPoint[], transitions: Array<{ year: number; months: number }>) {
  const breaks: CurrencyBreak[] = []
  const rows = revenue.map((point, i) => {
    const before = revenue[i - 1]
    const transition = transitions.find((t) => t.year === point.year)
    let reason: NoGrowth | undefined
    if (!before || before.year !== point.year - 1) reason = i === 0 ? 'first' : 'missing'
    else if (before.currency !== point.currency) {
      reason = 'currency'
      if (before.currency && point.currency) breaks.push({ key: point.periodEnd, year: point.year, from: before.currency, to: point.currency })
    } else if (transition) reason = 'transition'
    else if (transitions.some((t) => t.year === before.year)) reason = 'after-transition'
    else if (before.value <= 0) reason = 'negative-base'
    const served = growth.find((g) => g.year === point.year)?.value ?? null
    const value = reason ? null : served
    return {
      key: point.periodEnd, year: point.year, growth: value, reason: value === null ? reason ?? 'missing' : undefined,
      months: transition?.months, inflation: prototypeInflation(point.currency, point.year), currency: point.currency,
    }
  })
  return { rows: rows as GrowthPeriod[], breaks }
}

/** Quarters: growth on the same quarter a year earlier (fixture). */
function quarterPeriods(revenue: QuarterPoint[]) {
  const rows = revenue.map((p, i) => {
    const before = revenue[i - 4]
    const growth = p.growth ?? null
    return {
      key: p.periodEnd, year: p.year, quarter: p.quarter, growth,
      reason: growth === null ? (before ? (before.value <= 0 ? 'negative-base' : 'missing') : 'first') as NoGrowth : undefined,
      inflation: null, currency: 'USD',
    }
  })
  return rows as GrowthPeriod[]
}

/** Growth figures: one decimal, always (adopted round 12). */
const growth1 = (value: number) => `${value > 0 ? '+' : value < 0 ? '-' : ''}${Math.abs(value * 100).toFixed(1)}%`

function GrowthBlock7({ rows, breaks, quarters }: { rows: GrowthPeriod[]; breaks: CurrencyBreak[]; quarters: boolean }) {
  if (rows.length < 2) return null
  const latest = rows.at(-1)!
  const word = growthWord(rows, quarters)
  const gap = word ? null : growthWordGap(rows, quarters)
  const real = quarters ? null : realGrowth(latest.growth, latest.inflation)
  const when = quarters ? `${latest.quarter} FY${latest.year} on a year earlier` : `in fiscal ${latest.year}`
  return (
    <section className={`${fundamentalsStyles.chartPanel} ${styles.block}`} data-block="growth" aria-label="Growth">
      <div className={styles.blockHead}>
        <h3 className={styles.blockTitle}>
          Growth
          {/* Round 12: the method sentence sits behind the page's existing ⓘ pattern, not in the card. */}
          {quarters && !gap ? null : (
            <span className={styles.methodInfo}>
              <button type="button" className={styles.methodButton} aria-label={quarters ? 'About the pace word' : 'About growth after inflation'} aria-describedby="growth-method">
                <Info size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <span id="growth-method" role="tooltip" className={styles.methodTip}>
                {quarters ? null : <>Inflation is the change in consumer prices in the reporting currency&rsquo;s area, averaged over the fiscal year. &lsquo;After inflation&rsquo; shows whether reported growth beat it; it is not a measure of units sold.</>}
                {gap ? <span className={styles.methodGap}>{gap}</span> : null}
              </span>
            </span>
          )}
        </h3>
        <p className={styles.blockFigure}>
          {latest.growth === null ? <strong>–</strong> : <strong className={latest.growth < 0 ? styles.down : undefined}>{growth1(latest.growth)}</strong>}
          {/* Round 13: two groups; on a narrow block the second wraps whole, so no line ends on a separator. */}
          <span className={styles.figureText}>
            <span className={styles.figureGroup}>{when}</span>
            {real !== null || word ? (
              <span className={styles.figureGroup} data-second="">
                {real !== null ? <span className={styles.afterInflation}>{`${growth1(real)} after inflation`}</span> : null}
                {real !== null && word ? ' · ' : null}
                {word ? <b className={styles.growthWord} data-word={word}>{word}</b> : null}
              </span>
            ) : null}
          </span>
        </p>
      </div>
      <GrowthChart rows={rows} breaks={breaks} quarters={quarters} />
      <span className={styles.protoMark}>{quarters ? 'Prototype: quarterly growth not served yet' : 'Prototype: inflation from fixtures'}</span>
    </section>
  )
}

/** Rounds 6-7 (`?qv=6`, `?qv=7`): round 5 with the Growth block as one chart, in Years and in Quarters. */
export function round7Overrides(input: Round7Input): PeriodOverrides {
  const base = round5Overrides(input)
  const q = (input.hasQuarters ? input.period : 'annual') === 'quarterly'
  const years = yearPeriods(input.annual.revenueAll ?? input.annual.revenue, input.annual.revenueGrowth, input.transitions ?? [])
  const quarterRevenue = quarterPoints(input.quarterly.revenue, input.quarterly.revenueGrowth)
  const growth = q
    ? <GrowthBlock7 key="growth" rows={quarterPeriods(quarterRevenue)} breaks={[]} quarters />
    : <GrowthBlock7 key="growth" rows={years.rows} breaks={years.breaks} quarters={false} />
  return { ...base, revenue: base.revenue ? { ...base.revenue, below: growth } : input.annual.revenue.length ? { below: growth } : undefined }
}
