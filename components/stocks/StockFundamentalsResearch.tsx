import Link from 'next/link'
import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import CashDebtChart from '@/components/stocks/fundamentals/CashDebtChart'
import CashForOwnersChapter from '@/components/stocks/fundamentals/CashForOwnersChapter'
import type { CashForOwners } from '@/lib/cash-for-owners'
import type { CapitalHistory } from '@/lib/capital-statements'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import RevenueChapter from '@/components/stocks/fundamentals/RevenueChapter'
import styles from '@/components/stocks/fundamentals/Fundamentals.module.css'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import ReportedBars from '@/components/stocks/research/ReportedBars'
import ValueOrigin from '@/components/stocks/research/ValueOrigin'
import MissingValue from '@/components/ui/MissingValue'
import ResearchChapter, { ChapterCard, ChapterNote, LeadStat } from '@/components/stocks/research/ResearchChapter'
import { currencyUnit, formatChartMoney, formatCompactMoney, formatMoney } from '@/lib/currency'
import {
  formatFraction,
  shortYear,
  summaryDate,
  summaryFigure,
  type DividendHistory,
  type ReportedPoint,
  type SeriesOrigin,
} from '@/lib/statement-reading'
import type { StockResearchData } from '@/lib/stock-research'
import type { ChapterOverride, PeriodViews } from '@/components/stocks/fundamentals/fundamentals-periods'
import { formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'

function formatDay(value: string): string {
  return formatFullDay(value.slice(0, 10)) ?? value
}

/** "As of Sep 30, 2025. " once per chapter, however many figures share the date. */
function asOfNote(dates: ReadonlyArray<string | null | undefined>): string {
  const days = [...new Set(dates.filter((date): date is string => Boolean(date)).map(formatDay))]
  return days.length ? `Latest figures as of ${days.join(' and ')}. ` : ''
}

/**
 * A headline figure the source publishes empty for now: its place keeps the label, the
 * dashed missing mark and, when the backend says why, the reason in a few words. Never
 * "Being built", which is for a block that does not exist yet.
 */
function MissingLead({ label, subject, reason }: { label: string; subject: string; reason: string | null }) {
  return (
    <div data-summary-unavailable="">
      <LeadStat
        label={label}
        value={<MissingValue variant="label" subject={subject} reason={MISSING_REASON.notAvailableNow} />}
        context={reason ?? undefined}
      />
    </div>
  )
}

function OperatingMarginChapter({ data, history, override }: { data: StockResearchData; history: ReportedPoint[]; override?: ChapterOverride }) {
  const rows = data.summary.latestFundamentals
  const operatingFigure = summaryFigure(rows, /operating\s+margin/i, 'percent')
  const netFigure = summaryFigure(rows, /net\s+(profit\s+)?margin/i, 'percent')
  const operating = operatingFigure.state === 'value' ? operatingFigure.value : null
  const net = netFigure.state === 'value' ? netFigure.value : null
  // An empty figure has no "as of" date: the date belongs to a value.
  const operatingDate = operating !== null ? summaryDate(rows, /operating\s+margin/i) : null
  const netDate = net !== null ? summaryDate(rows, /net\s+(profit\s+)?margin/i) : null
  const sales = data.displayCurrency ?? data.revenueCurrency
  // One whole unit of the sales' currency, whatever part of it the label names.
  const perUnit = formatChartMoney(1, currencyUnit(sales)?.currency ?? sales)
  return (
    <ResearchChapter
      id="operating-margin"
      label="Operating margin"
      band
      measure={FUNDAMENTALS_MEASURES.margin}
      actions={override?.actions}
      lead={operating !== null ? (
        <LeadStat
          label={`Out of every ${perUnit} of sales`}
          value={`${Math.round(operating)}¢`}
          context="is left as operating profit"
          tone={operating < 0 ? 'down' : undefined}
        />
      ) : (
        <MissingLead label={`Operating profit per ${perUnit} of sales`} subject="Operating margin" reason={operatingFigure.state === 'unavailable' ? operatingFigure.reason : null} />
      )}
      aside={(
        // No "since <first year>" horizon (founder, 2026-12-07): the first year is the plan's
        // cut or the start of the record, not a horizon the reader chose.
        <BeingBuilt label="Margin changes">
          What raised or lowered the margin, in percentage points, is being added.
        </BeingBuilt>
      )}
    >
      {history.length > 0 ? <div className={styles.chartPanel}>
        {override?.chart ?? <ReportedBars slim ariaLabel="Annual operating margin" bars={history.map((point, index) => ({
          key: point.periodEnd, value: point.value, valueLabel: formatFraction(point.value),
          axisLabel: String(point.year), axisShort: shortYear(point.year), highlighted: index === history.length - 1,
        }))} />}
        <p className={styles.chartNote}><BeingBuiltBadge /> The sector comparison is being added.</p>
      </div> : <BeingBuilt size="chart">The operating margin and sector comparison are being added.</BeingBuilt>}
      {/* Spec PRD-78: the net margin is the chapter's footer. */}
      {net !== null ? (
        <p className={styles.chapterFooter} data-net-margin="">
          <span>Net margin</span>
          <strong>{`${Math.round(net)}¢`}</strong>
          <span>of every {perUnit} of sales is left after all costs and tax</span>
        </p>
      ) : (
        <p className={styles.chapterFooter} data-net-margin="" data-summary-unavailable="">
          <span>Net margin</span>
          <MissingValue variant="label" subject="Net margin" reason={MISSING_REASON.notAvailableNow} />
          {netFigure.state === 'unavailable' && netFigure.reason ? <span>{netFigure.reason}</span> : null}
        </p>
      )}
      <ChapterNote>{asOfNote([operatingDate, netDate])}{override?.note ?? 'Bars show each fiscal year.'}</ChapterNote>
    </ResearchChapter>
  )
}

function CashAndDebtChapter({ data, history, leases, maturities = null, origin, override }: {
  override?: ChapterOverride
  data: StockResearchData
  history: CapitalHistory['cashDebt']
  leases: CapitalHistory['leases']
  maturities?: CapitalHistory['maturities']
  origin: SeriesOrigin | null
}) {
  const cashThen = maturities ? history.find((point) => point.periodEnd === maturities.periodEnd && point.currency === maturities.currency) ?? null : null
  // Leases sit beside debt, never in it (spec 3.8): the year of the latest debt row, else the latest reported.
  const latestDebt = history.at(-1) ?? null
  const lease = latestDebt
    ? leases.find((point) => point.periodEnd === latestDebt.periodEnd && point.currency === latestDebt.currency) ?? null
    : leases.at(-1) ?? null
  const netCashFigure = summaryFigure(data.summary.latestFundamentals, /^net\s+cash\b/i, 'amount')
  const netCash = netCashFigure.state === 'value' ? netCashFigure.value : null
  const netCashRow = data.summary.latestFundamentals.find((row) => /^net\s+cash\b/i.test(row.metricLabel || row.metric.replace(/_/g, ' ')))
  const netCashCurrency = netCashRow?.currency
  const netCashDate = netCash !== null ? summaryDate(data.summary.latestFundamentals, /^net\s+cash\b/i) : null
  return (
    <ResearchChapter
      id="cash-and-debt"
      label="Cash and debt"
      measure={FUNDAMENTALS_MEASURES.cash}
      actions={override?.actions}
      lead={netCash !== null ? (
        <LeadStat
          label={netCash < 0 ? 'Net debt' : 'Net cash'}
          value={formatCompactMoney(Math.abs(netCash), netCashCurrency)}
          context={netCash < 0 ? 'more debt than cash on hand' : 'more cash than debt: it could repay all of it'}
          tone={netCash < 0 ? 'down' : undefined}
        />
      ) : (
        <MissingLead label="Net cash" subject="Net cash" reason={netCashFigure.state === 'unavailable' ? netCashFigure.reason : null} />
      )}
      aside={(
        <>
          {lease && lease.currency ? (
            <ChapterCard title="Leases" meta={`FY${lease.year}`}>
              <p className={styles.cardFigure} data-card-figure="" data-leases="">
                <strong>{formatCompactMoney(lease.value, lease.currency)}</strong>
                <span>
                  owed on operating leases at the year end.
                  {/* Only our filing definition is known to leave leases out; a provider's total may include them. */}
                  {origin?.latest?.definitionId?.startsWith('sec_selection.') ? ' Leases are not borrowings, so they are kept out of debt.' : ''}
                </span>
              </p>
            </ChapterCard>
          ) : null}
          {maturities ? (
            <ChapterCard title="When the debt falls due" meta={`At the FY${maturities.year} year end`}>
              <div data-debt-maturities="">
                <dl className={styles.factList}>
                  {maturities.buckets.map((bucket) => (
                    <div key={bucket.lineItemId} data-maturity={bucket.lineItemId}>
                      <dt>{bucket.label}</dt>
                      <dd>{formatCompactMoney(bucket.value, maturities.currency)}</dd>
                    </div>
                  ))}
                </dl>
                {cashThen ? (
                  <p className={styles.cardNote} data-maturity-cash="">Cash at that year end: {formatCompactMoney(cashThen.cash, cashThen.currency)}.</p>
                ) : null}
                <p className={styles.cardNote}>
                  The long-term debt the company owes, by the year it is due, as its filing reports it. A year not listed was not reported.
                </p>
              </div>
            </ChapterCard>
          ) : null}
          <BeingBuilt label="If a bad year came">
            {maturities
              ? 'How many times profit covers interest and the room left if sales fell 30% are being added.'
              : 'How many times profit covers interest, the next debt to fall due and the room left if sales fell 30% are being added.'}
          </BeingBuilt>
        </>
      )}
    >
      {history.length ? <div className={styles.chartPanel}>{override?.chart ?? <CashDebtChart points={history} />}</div> : <BeingBuilt size="chart">Cash and debt for each year, side by side, are being added.</BeingBuilt>}
      <ValueOrigin subject="debt" origin={origin} />
      <ChapterNote>{asOfNote([netCashDate])}{history.length ? (override?.note ?? 'Yearly rows are at each fiscal year end.') : ''}</ChapterNote>
    </ResearchChapter>
  )
}

function DividendsChapter({
  ticker,
  dividends,
  annualPayments,
  paid,
}: {
  paid?: ChapterOverride
  annualPayments: ReportedPoint[]
  ticker: string
  dividends: DividendHistory | null
}) {
  const payments = dividends?.payments ?? []
  const lastAnnual = annualPayments.at(-1) ?? null
  const latest = payments.at(-1) ?? null
  const firstOfYear = new Set<number>()
  const seenYears = new Set<string>()
  payments.forEach((payment, index) => {
    const year = payment.exDate.slice(0, 4)
    if (!seenYears.has(year)) {
      seenYears.add(year)
      firstOfYear.add(index)
    }
  })

  return (
    <ResearchChapter
      id="dividends"
      label="Dividends"
      measure={FUNDAMENTALS_MEASURES.dividends}
      lead={latest ? (
        <>
          <LeadStat
            label="Latest dividend"
            value={formatMoney(latest.amount, latest.currency)}
            context="paid for each share"
          />
          <p className={styles.leadNote}><BeingBuiltBadge /> How many years in a row it has risen is being added.</p>
        </>
      ) : null}
      aside={(
        <>
          {lastAnnual ? (
            <ChapterCard title="Total dividends paid" meta={paid?.actions ? <>{`FY${lastAnnual.year}`} {paid.actions}</> : `FY${lastAnnual.year}`}>
              <p className={styles.cardFigure} data-card-figure="">
                <strong>{formatCompactMoney(lastAnnual.value, lastAnnual.currency!)}</strong>
                <span>paid to shareholders that year</span>
              </p>
              {paid?.chart ?? <ReportedBars
                slim
                ariaLabel="Total annual dividends paid"
                bars={annualPayments.map((point, index) => ({
                  key: point.periodEnd,
                  value: point.value,
                  valueLabel: formatCompactMoney(point.value, point.currency!),
                  axisLabel: String(point.year),
                  axisShort: shortYear(point.year),
                  highlighted: index === annualPayments.length - 1,
                }))}
              />}
            </ChapterCard>
          ) : <BeingBuilt label="Total dividends paid">Annual dividend payments are being added.</BeingBuilt>}
          <BeingBuilt label="Each $100 of profit">How each $100 of profit went to buybacks, dividends and what the company kept is being added.</BeingBuilt>
          <Link prefetch={false} className={styles.chapterLink} href={`/stocks/${ticker}/ownership`}>Ownership & Capital →</Link>
        </>
      )}
    >
      {latest ? (
        <div className={styles.chartPanel}><ReportedBars
          slim
          ariaLabel={`Dividends per share${dividends?.adjusted ? ', adjusted for splits' : ''}, by ex-dividend date, ${formatDay(payments[0].exDate)} to ${formatDay(latest.exDate)}`}
          values={{ wide: 'ends', compact: 'ends' }}
          maxAxis={{ wide: 10, compact: 5 }}
          bars={payments.map((payment, index) => {
            const year = Number(payment.exDate.slice(0, 4))
            return {
              key: payment.exDate,
              value: payment.amount,
              valueLabel: formatMoney(payment.amount, payment.currency),
              axisLabel: firstOfYear.has(index) ? String(year) : null,
              axisShort: firstOfYear.has(index) ? shortYear(year) : null,
              highlighted: index === payments.length - 1,
            }
          })}
        /></div>
      ) : (
        <BeingBuilt size="chart">Ten years of dividends per share is being added.</BeingBuilt>
      )}
      {latest ? <ChapterNote>Latest ex-dividend date {formatDay(latest.exDate)}. Bars show each payment per share.</ChapterNote> : null}
    </ResearchChapter>
  )
}

function FundChapters({ data }: { data: StockResearchData }) {
  const chapters = [
    { key: 'portfolio', label: 'Portfolio' },
    { key: 'exposure', label: 'Exposure' },
    { key: 'distributions', label: 'Distributions' },
    { key: 'risk', label: 'Risk' },
  ]
  const themes = new Map(data.themes.map((theme) => [theme.key, theme]))
  return (
    <>
      {chapters.map((chapter, index) => {
        const metrics = themes.get(chapter.key)?.metrics ?? []
        return (
          <ResearchChapter key={chapter.key} id={chapter.key} label={chapter.label} band={index % 2 === 1}>
            {metrics.length > 0 ? (
              <dl className={styles.factList}>
                {metrics.map((metric) => (
                  <div key={metric.key}>
                    <dt>{metric.label}</dt>
                    <dd>{metric.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <BeingBuilt>The fund’s {chapter.label.toLowerCase()} figures are being added.</BeingBuilt>
            )}
          </ResearchChapter>
        )
      })}
    </>
  )
}

export default function StockFundamentalsResearch({
  data,
  revenue,
  dividends,
  revenueGrowth = [],
  operatingMargins = [],
  capital,
  revenueOrigin = null,
  debtOrigin = null,
  cash = null,
  periods,
  historyLimited = false,
}: {
  /** What each chapter draws in the page's period, years or quarters (quarterly-view-spec.md). */
  periods?: PeriodViews
  /** The reader's plan cuts the statement history. */
  historyLimited?: boolean
  /** Free cash flow and what it is made of (spec 3.2, 3.3). */
  cash?: CashForOwners | null
  data: StockResearchData
  capital?: CapitalHistory
  /** Where the revenue and debt figures come from, as the backend states it. */
  revenueOrigin?: SeriesOrigin | null
  debtOrigin?: SeriesOrigin | null
  /** Reported annual revenue, oldest first. */
  revenue: ReportedPoint[]
  revenueGrowth?: ReportedPoint[]
  operatingMargins?: ReportedPoint[]
  /** Reported dividends; null when they could not be read. */
  dividends: DividendHistory | null
}) {
  return (
    // No page header: the chrome above already carries the company, the price
    // and the active tab.
    <ResearchViewShell data={data} title="Fundamentals" showHeader={false}>
      <div className={styles.chapters} data-fundamentals="">
        {data.kind === 'fund' ? (
          <FundChapters data={data} />
        ) : (
          <>
            {periods?.top}
            {/* A series is labelled in its own rows' currency: converted only when every amount converted. */}
            <RevenueChapter points={revenue} growth={revenueGrowth} origin={revenueOrigin} chart={periods?.revenue?.chart} below={periods?.revenue?.below} historyLimited={historyLimited} />
            <OperatingMarginChapter data={data} history={operatingMargins} override={periods?.margin} />
            <CashAndDebtChapter data={data} history={capital?.cashDebt ?? []} leases={capital?.leases ?? []} maturities={capital?.maturities ?? null} origin={debtOrigin} override={periods?.cash} />
            <CashForOwnersChapter cash={cash} band override={periods?.fcf} />
            <DividendsChapter ticker={data.ticker} dividends={dividends} annualPayments={capital?.dividends ?? []} paid={periods?.dividendsPaid} />
          </>
        )}
      </div>
      <ResearchAdPlacement />
    </ResearchViewShell>
  )
}
