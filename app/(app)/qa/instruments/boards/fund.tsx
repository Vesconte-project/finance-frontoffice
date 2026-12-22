import MembersTable from '@/components/instruments/MembersTable'
import HeatStrip from '@/components/charts/HeatStrip'
import PayoutRun from '@/components/charts/PayoutRun'
import River from '@/components/charts/River'
import SeriesChart from '@/components/charts/SeriesChart'
import StackedColumns from '@/components/charts/StackedColumns'
import Treemap from '@/components/charts/Treemap'
import ViewControls from '@/components/charts/ViewControls'
import ByCurrency from '@/components/instruments/ByCurrency'
import ChapterPair from '@/components/instruments/ChapterPair'
import Choice from '@/components/instruments/Choice'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import BondLadder from '@/components/instruments/fund/BondLadder'
import ConcentrationLines from '@/components/instruments/fund/ConcentrationLines'
import GrowthChart from '@/components/instruments/fund/GrowthChart'
import MovedWith from '@/components/instruments/fund/MovedWith'
import MoveSplit from '@/components/instruments/fund/MoveSplit'
import OverlapPanel from '@/components/instruments/fund/OverlapPanel'
import PastHoldings from '@/components/instruments/fund/PastHoldings'
import PeriodFollow from '@/components/instruments/fund/PeriodFollow'
import SimilarFunds from '@/components/instruments/fund/SimilarFunds'
import TraitsPanel from '@/components/instruments/fund/TraitsPanel'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { FundExposure, FundHoldings, FundIncome, FundOverview } from '@/lib/instruments/fund'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { PAYMENT_STATES, QAWLD, QAWLD_EXPOSURE, QAWLD_HOLDINGS, QAWLD_INCOME } from '@/lib/qa/instruments/fund'
import { QABND, QABND_HOLDINGS } from '@/lib/qa/instruments/fund-bond'

const PERCENT = { kind: 'percent' } as const
const share = (value: number) => formatInstrumentValue(value, PERCENT)
const latest = (points: readonly { value: number }[]) => points[points.length - 1].value

function Overview({ fund, inside }: { fund: FundOverview; inside: string }) {
  return (
    <PeriodFollow defaultRange="10Y" periods={fund.periods.map((period) => period.key)}>
      <InstrumentPage
        facts={fund.facts}
        lead={(
          <InstrumentPanel title="Growth">
            <GrowthChart
              views={fund.growth}
              amount={fund.amount}
              amounts={[1_000, 10_000, 100_000]}
              bases={[{ key: 'nominal', label: 'Before inflation' }, { key: 'real', label: 'After inflation' }]}
              basisLabel="Inflation"
              area={{ label: 'What payouts added', between: ['return', 'price'] }}
            />
          </InstrumentPanel>
        )}
        rail={<ConnectedTo connections={fund.connections} miniPeriod="12 months" />}
      >
        <ResearchChapter id="moved" label="What moved it" measure={MEASURE.revenue}>
          <InstrumentPanel><MoveSplit moves={fund.moves} periods={fund.periods} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="inside" label="What’s inside" measure={MEASURE.dividends}>
          <InstrumentPanel><Treemap ariaLabel={inside} date={fund.inside.date} groups={fund.inside.groups} tint="group" memberName={inside === 'Bonds by borrower' ? 'Borrower' : 'Company'} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="similar" label="Similar funds" measure={MEASURE.revenue}>
          <InstrumentPanel><SimilarFunds {...fund.similar} /></InstrumentPanel>
        </ResearchChapter>
      </InstrumentPage>
    </PeriodFollow>
  )
}

function Holdings({ holdings, itemName }: { holdings: FundHoldings; itemName: string }) {
  const { concentration, price, table } = holdings
  const bonds = Boolean(holdings.ladder)
  return (
    <InstrumentPage
      lead={holdings.ladder ? (
        <InstrumentPanel title="When bonds fall due" meta="Weight by year and grade"><BondLadder {...holdings.ladder} /></InstrumentPanel>
      ) : (
        <InstrumentPanel title="Largest, then and now"><PastHoldings groupings={holdings.past!} /></InstrumentPanel>
      )}
    >
      <ChapterPair>
        <ResearchChapter id="concentration" label="How concentrated" measure={MEASURE.revenue} lead={<LeadStat value={concentration.actsLike} context={`equal ${bonds ? 'borrowers' : 'companies'} would spread it as widely`} />}>
          <InstrumentPanel><ConcentrationLines series={concentration.series} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="price" label={bonds ? 'Yield' : 'Price paid'} measure={MEASURE.dividends} lead={<LeadStat value={bonds ? `${latest(price.measures[0].series.points).toFixed(2)}%` : latest(price.measures[0].series.points).toFixed(1)} context={bonds ? 'a year, if held to the end' : 'years of earnings at today’s price'} />}>
          <InstrumentPanel note={bonds ? undefined : `Known for ${share(price.covered)} of the weight`}>
            {bonds ? (
              <SeriesChart ariaLabel="Yield and coupon" unit={{ kind: 'percent', decimals: 2 }} series={[price.measures[0].series, price.losing!]} ranges={price.measures[0].ranges} height="15rem" />
            ) : (
              <Choice
                label="Price to"
                analyticsId="fund_price_measure"
                options={[...price.measures, { key: 'losing', label: 'Losing money' }]}
                panels={Object.fromEntries([
                  ...price.measures.map((measure) => [measure.key, <SeriesChart key={measure.key} ariaLabel={`Price to ${measure.label.toLowerCase()}`} unit={{ kind: 'index' }} series={[measure.series]} ranges={measure.ranges} height="13rem" />] as const),
                  ['losing', <SeriesChart key="losing" ariaLabel="Weight in companies losing money" unit={PERCENT} series={[price.losing!]} ranges={price.losingRanges} height="13rem" />] as const,
                ])}
              />
            )}
          </InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="all" label={`Every ${itemName.toLowerCase()}`} measure={MEASURE.revenue}>
        <InstrumentPanel><MembersTable ariaLabel="All holdings" itemName={itemName} columns={table.columns} rows={table.rows} count={table.count} rest={table.rest} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="overlap" label="Shared with others" measure={MEASURE.dividends}>
        <InstrumentPanel><OverlapPanel data={holdings.overlap} itemName={bonds ? 'bonds' : 'companies'} /></InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

function Exposure({ exposure }: { exposure: FundExposure }) {
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Where $100 goes">
          <Choice
            label="Country"
            analyticsId="fund_river"
            options={exposure.paths}
            panels={Object.fromEntries(exposure.paths.map((path) => [path.key, <River key={path.key} ariaLabel="Where each $100 goes" unit={{ kind: 'money', currency: 'USD' }} stages={path.stages} nodes={path.nodes} flows={path.flows} />]))}
          />
        </InstrumentPanel>
      )}
    >
      <ResearchChapter id="moved-with" label="What it moved with" measure={MEASURE.revenue}>
        <InstrumentPanel><MovedWith {...exposure.link} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="currency" label="What currency did" measure={MEASURE.dividends}>
        <InstrumentPanel>
          <ByCurrency
            own="USD"
            panels={Object.fromEntries(Object.entries(exposure.currency).map(([code, classes]) => [code, (
              <Choice
                key={code}
                label="Share class"
                analyticsId="fund_currency_class"
                options={classes}
                panels={Object.fromEntries(classes.map((item) => [item.key, <StackedColumns key={item.key} mode="side" ariaLabel="Return by year, split by currency" unit={PERCENT} series={item.series} columns={item.columns} totalName={`Return in ${code}`} />]))}
              />
            )]))}
          />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="traits" label="What it leans to" measure={MEASURE.cash}>
        <InstrumentPanel><TraitsPanel {...exposure.traits} /></InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

function Income({ income }: { income: FundIncome }) {
  const most = Math.ceil(Math.max(...income.next.quarters.flatMap((quarter) => [quarter.gathered, quarter.paid?.cents ?? 0])) / 10) * 10
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Paid each year" measure={MEASURE.dividends}>
          <Choice
            label="For"
            analyticsId="fund_payout_basis"
            options={income.yearly}
            panels={Object.fromEntries(income.yearly.map((basis) => [basis.key, <StackedColumns key={basis.key} ariaLabel="Payouts by year" unit={basis.unit} series={basis.series} columns={basis.columns} line={basis.lineLabel || undefined} />]))}
          />
        </InstrumentPanel>
      )}
    >
      <ChapterPair>
        <ResearchChapter id="made-of" label="What it’s made of" measure={MEASURE.dividends}>
          <InstrumentPanel>
            <Choice
              label="Figures"
              analyticsId="fund_payout_origin"
              options={income.madeOf}
              panels={Object.fromEntries(income.madeOf.map((item) => [item.key, <StackedColumns key={item.key} ariaLabel="Where payouts came from" unit={PERCENT} series={item.series} columns={item.columns} />]))}
            />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="capital" label="Value and payouts" measure={MEASURE.revenue}>
          <InstrumentPanel>
            <SeriesChart ariaLabel="One share, with and without what it paid" unit={{ kind: 'money', currency: 'USD' }} series={income.capital.series} ranges={income.capital.ranges} defaultRange="2007" area={{ label: 'Collected', between: ['both', 'price'] }} height="17rem" />
          </InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="next" label="Who pays the next one" measure={MEASURE.dividends}>
        <InstrumentPanel>
          <Choice
            label="Quarter"
            analyticsId="fund_next_quarter"
            defaultKey={income.next.quarters.at(-1)!.key}
            options={income.next.quarters}
            panels={Object.fromEntries(income.next.quarters.map((quarter) => [quarter.key, <PayoutRun key={quarter.key} ariaLabel={`Payers from ${quarter.label}`} quarter={quarter} today={income.next.today} max={most} />]))}
          />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="record" label="Every payment" measure={MEASURE.dividends}>
        <InstrumentPanel><HeatStrip ariaLabel="Each payment since 2007" columns={income.record.columns} rows={income.record.rows} scale={{ kind: 'states', states: PAYMENT_STATES }} /></InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

const money = <ViewControls views={[{ param: 'currency', own: 'USD', note: 'Traded price', codes: ['EUR'] }]} />

const boards: InstrumentBoards = {
  qawld: {
    identity: QAWLD.identity,
    control: money,
    tabs: {
      overview: () => <Overview fund={QAWLD} inside="Companies by sector" />,
      holdings: () => <Holdings holdings={QAWLD_HOLDINGS} itemName="Company" />,
      exposure: () => <Exposure exposure={QAWLD_EXPOSURE} />,
      income: () => <Income income={QAWLD_INCOME} />,
    },
  },
  qabnd: {
    identity: QABND.identity,
    control: money,
    tabs: {
      overview: () => <Overview fund={QABND} inside="Bonds by borrower" />,
      holdings: () => <Holdings holdings={QABND_HOLDINGS} itemName="Bond" />,
    },
  },
}

export default boards
