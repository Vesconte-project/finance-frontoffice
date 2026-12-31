import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import { PriceHistoryChapter, PricePaysForChapter } from '@/components/stocks/ownership/PriceStoryChapters'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { ChapterCard, LeadStat } from '@/components/stocks/research/ResearchChapter'
import type { CapitalHistory, ShareCounts } from '@/lib/capital-statements'
import { shortYear, type ReportedPoint } from '@/lib/statement-reading'
import ReportedBars from '@/components/stocks/research/ReportedBars'
import type { PricePeriod } from '@/lib/capital-reading'
import { formatCompactMoney } from '@/lib/currency'
import { currentResearchSnapshot } from '@/lib/research-evidence'
import { parseOwnershipSnapshot } from '@/lib/ownership-snapshot'
import { marketCapCurrency, tickerMarketCap } from '@/lib/ticker-page-stats'
import type { StockResearchData } from '@/lib/stock-research'
import styles from './StockOwnershipResearch.module.css'
import { formatFullDay } from '@/lib/format-date'


const shareCount = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
function formatDay(value: string): string {
  return formatFullDay(value.slice(0, 10)) ?? value
}

/**
 * First reported shares → bought back → issued to staff → shares today (Spec PRD-78).
 * What is reported shows: the first reported count and today's. The shares
 * bought back and issued to staff, and the rings with each share's larger
 * stake, come from the backend (ENG-167).
 */
function ShareBalanceCard({ today, todayAsOf, history = [] }: { today: number | null; todayAsOf: string | null; history?: ReportedPoint[] }) {
  const rows = [
    { key: 'start', label: history.length ? `Shares in ${history[0].year}` : 'Shares at the start', value: history.length ? shareCount.format(history[0].value) : null as string | null },
    { key: 'bought', label: 'Bought back', value: null },
    { key: 'issued', label: 'Issued to staff', value: null },
    { key: 'today', label: 'Shares today', value: today === null ? null : shareCount.format(today) },
  ]
  return (
    <ChapterCard title={'Shares over time'} meta={todayAsOf && today !== null ? `as of ${formatDay(todayAsOf)}` : undefined}>
      <dl className={styles.shareBalance} data-share-balance="">
        {rows.map((row) => (
          <div key={row.key} data-share-row={row.key}>
            <dt><span className={styles.shareSwatch} data-row={row.key} aria-hidden="true" />{row.label}</dt>
            <dd>{row.value ?? <BeingBuiltBadge />}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.cardNote}><BeingBuiltBadge /> The rings, and how much more of the company each share owns, are being added.</p>
    </ChapterCard>
  )
}

/**
 * Buybacks: the cash spent each year, as the cash-flow statements report it,
 * beside the shares bought back with it in the same year.
 */
function BuybacksChapter({
  sharesToday,
  sharesTodayAsOf,
  annual,
  counts = null,
}: {
  annual?: CapitalHistory
  counts?: ShareCounts | null
  sharesToday: number | null
  sharesTodayAsOf: string | null
}) {
  const payments=annual?.buybacks ?? []
  const balance=<ShareBalanceCard today={sharesToday} todayAsOf={sharesTodayAsOf} history={annual?.shares} />
  if (!payments.length) {
    return <ResearchChapter id="buybacks" label="Buybacks" aside={balance}>
      <BeingBuilt size="chart">What the company spent on buybacks each year is being added.</BeingBuilt>
    </ResearchChapter>
  }
  const current=payments.at(-1)!
  // The shares bought back in the same year as the cash shown (spec 3.7), never another year's.
  const bought=counts?.repurchased.find(point=>point.periodEnd===current.periodEnd) ?? null
  return <ResearchChapter id="buybacks" label="Buybacks"
    lead={<LeadStat value={formatCompactMoney(current.value,current.currency!)} context={`cash spent on buybacks · year ended ${formatDay(current.periodEnd)}`} />}
    aside={<>
      {bought ? (
        <ChapterCard title="Shares bought back" meta={`FY${bought.year}`}>
          <p className={styles.cardFigure} data-shares-repurchased="">
            <strong>{shareCount.format(bought.value)}</strong>
            <span>shares bought back that year with that cash, as the company’s filing reports them{counts?.outstandingOnCurrentBasis ? ', on today’s share basis' : ''}.</span>
          </p>
        </ChapterCard>
      ) : null}
      {balance}
    </>}>
    <ReportedBars ariaLabel="Annual cash spent on buybacks" bars={payments.map(point=>({key:point.periodEnd,value:point.value,valueLabel:formatCompactMoney(point.value,point.currency!),axisLabel:String(point.year),axisShort:shortYear(point.year)}))} />
    <p className={styles.chartNote}><BeingBuiltBadge /> What those shares are worth now is being added.</p>
  </ResearchChapter>
}

type OwnershipProps = {
  data: StockResearchData
  annual?: CapitalHistory
  sharesToday: number | null
  sharesTodayAsOf: string | null
  /** The label of the closes in the price history. */
  priceCurrency: string | null
  priceByYear: PricePeriod[]
  priceByQuarter: PricePeriod[]
  /** Shares bought back by year and whether counts are on today's basis (spec 3.7). */
  shareCounts?: ShareCounts | null
}

function EquityOwnership({ data, annual, sharesToday, sharesTodayAsOf, priceCurrency, priceByYear, priceByQuarter, shareCounts = null }: OwnershipProps) {
  const snapshot = currentResearchSnapshot(data)
  const ownership = parseOwnershipSnapshot(data.summary.ownershipSnapshot, data.ticker)
  const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
  return (
    <>
      <ResearchChapter
        id="who-owns"
        label="Who owns the shares"
        aside={<BeingBuilt label="Largest holders">The largest holders in each group, their stakes and how they changed in a year are being added.</BeingBuilt>}
      >
        {ownership && (ownership.institutionsFraction !== null || ownership.insidersFraction !== null) ? (
          <div data-ownership-snapshot="">
            <dl className={styles.ownershipReadings}>
              <div data-ownership-reading="institutions">
                <dt>Held by institutions</dt>
                <dd>{ownership.institutionsFraction === null ? <BeingBuiltBadge /> : percent.format(ownership.institutionsFraction)}</dd>
              </div>
              <div data-ownership-reading="insiders">
                <dt>Held by insiders</dt>
                <dd>{ownership.insidersFraction === null ? <BeingBuiltBadge /> : percent.format(ownership.insidersFraction)}</dd>
              </div>
            </dl>
            <p className={styles.note}>{ownership.sourceName} · Captured {formatDay(ownership.observedAt)}</p>
          </div>
        ) : <BeingBuilt size="chart">How the shares split between funds, pensions, insiders and individual investors is being added.</BeingBuilt>}
      </ResearchChapter>

      <ResearchChapter
        id="insiders"
        label="Insiders, last 90 days"
        band
        aside={<BeingBuilt label="Each trade">Who traded, how much, and whether the sale was planned are being added.</BeingBuilt>}
      >
        <BeingBuilt size="chart">What insiders sold and bought, marked on the share price, is being added.</BeingBuilt>
      </ResearchChapter>

      <BuybacksChapter
        annual={annual}
        sharesToday={sharesToday}
        sharesTodayAsOf={sharesTodayAsOf}
        counts={shareCounts}
      />

      <ResearchChapter id="shares-outstanding" label="Shares outstanding" band>
        {annual?.shares.length ? <ReportedBars ariaLabel="Annual shares outstanding" bars={annual.shares.map(point=>({key:point.periodEnd,value:point.value,valueLabel:shareCount.format(point.value),axisLabel:String(point.year),axisShort:shortYear(point.year)}))} />
          : <BeingBuilt size="chart">The number of shares outstanding over time is being added.</BeingBuilt>}
        {annual?.shares.length && shareCounts?.outstandingOnCurrentBasis ? (
          <p className={styles.chartNote} data-share-basis="">Every year is on today’s share basis: counts before a stock split are restated, as the company’s filings report the split.</p>
        ) : null}
      </ResearchChapter>

      <PricePaysForChapter marketCap={tickerMarketCap(data.summary)} marketCapAsOf={snapshot.marketCap !== null ? snapshot.reportingPeriod : null} currency={marketCapCurrency(data.summary)} cashDebt={annual?.cashDebt.at(-1) ?? null} />

      <PriceHistoryChapter byYear={priceByYear} byQuarter={priceByQuarter} currency={priceCurrency} />
    </>
  )
}

function FundStructure() {
  return (
    <>
      <ResearchChapter
        id="fund-structure"
        label="Fund structure"
        aside={<BeingBuilt label="Fund context">Issuer, assets under management and holder concentration are being added.</BeingBuilt>}
      >
        <BeingBuilt size="chart">The issuer, the assets the fund holds and how its units are created and redeemed are being added.</BeingBuilt>
        <p className={styles.note}>Funds are read with fund figures; company measures such as insider ownership, corporate debt and dilution are not applied to them.</p>
      </ResearchChapter>

      <ResearchChapter id="fund-units" label="Units over time" band>
        <BeingBuilt size="chart">How the fund’s units changed through creations and redemptions is being added.</BeingBuilt>
      </ResearchChapter>
    </>
  )
}

export default function StockOwnershipResearch(props: OwnershipProps) {
  const isFund = props.data.kind === 'fund'

  return (
    <ResearchViewShell data={props.data} title={isFund ? 'Fund Structure' : 'Ownership & Capital'} showHeader={false}>
      <div className={styles.page}>
        {isFund ? <FundStructure /> : <EquityOwnership {...props} />}
        <ResearchAdPlacement />
      </div>
    </ResearchViewShell>
  )
}
