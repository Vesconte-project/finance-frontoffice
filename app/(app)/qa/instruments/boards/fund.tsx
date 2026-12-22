import MembersTable from '@/components/instruments/MembersTable'
import HeatStrip from '@/components/charts/HeatStrip'
import PayoutRun from '@/components/charts/PayoutRun'
import River from '@/components/charts/River'
import SeriesChart from '@/components/charts/SeriesChart'
import Columns from '@/components/charts/Columns'
import Treemap from '@/components/charts/Treemap'
import ViewControls from '@/components/charts/ViewControls'
import ByCurrency from '@/components/instruments/ByCurrency'
import ChapterPair from '@/components/instruments/ChapterPair'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SwitchPanel from '@/components/instruments/SwitchPanel'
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
          <GrowthChart
            views={fund.growth}
            amount={fund.amount}
            amounts={[1_000, 10_000, 100_000]}
            bases={[{ key: 'nominal', label: 'Before inflation' }, { key: 'real', label: 'After inflation' }]}
            basisLabel="Inflation"
            area={{ label: 'What payouts added', between: ['return', 'price'] }}
          />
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
          {bonds ? (
            <InstrumentPanel>
              <SeriesChart ariaLabel="Yield and coupon" headline="level" unit={{ kind: 'percent', decimals: 2 }} series={[price.measures[0].series, price.losing!]} ranges={price.measures[0].ranges} height="15rem" />
            </InstrumentPanel>
          ) : (
            <SwitchPanel
              note={`Known for ${share(price.covered)} of the weight`}
              choices={[{ key: 'to', label: 'Price to', options: [...price.measures, { key: 'losing', label: 'At a loss' }] }]}
              views={Object.fromEntries([
                  ...price.measures.map((measure) => [measure.key, <SeriesChart key={measure.key} ariaLabel={`Price to ${measure.label.toLowerCase()}`} headline="level" unit={{ kind: 'index' }} series={[measure.series]} ranges={measure.ranges} height="13rem" />] as const),
                  ['losing', <SeriesChart key="losing" ariaLabel="Weight in companies losing money" headline="level" unit={PERCENT} series={[price.losing!]} ranges={price.losingRanges} height="13rem" />] as const,
              ])}
            />
          )}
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
        <SwitchPanel
          title="Where $100 goes"
          lead
          choices={[{ key: 'by', label: 'Country', options: exposure.paths }]}
          views={Object.fromEntries(exposure.paths.map((path) => [path.key, <River key={path.key} ariaLabel="Where each $100 goes" unit={{ kind: 'money', currency: 'USD' }} stages={path.stages} nodes={path.nodes} flows={path.flows} />]))}
        />
      )}
    >
      <ResearchChapter id="moved-with" label="What it moved with" measure={MEASURE.revenue}>
        <InstrumentPanel><MovedWith {...exposure.link} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="currency" label="What currency did" measure={MEASURE.dividends}>
        <ByCurrency
          own="USD"
          panels={Object.fromEntries(Object.entries(exposure.currency).map(([code, classes]) => [code, (
            <SwitchPanel
              key={code}
              choices={[{ key: 'class', label: 'Share class', options: classes }]}
              views={Object.fromEntries(classes.map((item) => [item.key, <Columns key={item.key} layout="grouped" signed ariaLabel="Return by year, split by currency" itemName="Year" unit={PERCENT} series={item.series} items={item.columns} totalLabel={`Return in ${code}`} height="clamp(15rem, 12rem + 8vw, 20rem)" history />]))}
            />
          )]))}
        />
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
        <SwitchPanel
          title="Paid each year"
          measure={MEASURE.dividends}
          lead
          choices={[{ key: 'for', label: 'For', options: income.yearly }]}
          views={Object.fromEntries(income.yearly.map((basis) => [basis.key, <Columns key={basis.key} ariaLabel="Payouts by year" itemName="Year" unit={basis.unit} series={basis.series} items={basis.columns} totalLabel="Total" lineLabel={basis.lineLabel || undefined} height="clamp(15rem, 12rem + 8vw, 20rem)" history />]))}
        />
      )}
    >
      <ChapterPair>
        <ResearchChapter id="made-of" label="What it’s made of" measure={MEASURE.dividends}>
          <SwitchPanel
            choices={[{ key: 'figures', label: 'Figures', options: income.madeOf }]}
            views={Object.fromEntries(income.madeOf.map((item) => [item.key, <Columns key={item.key} ariaLabel="Where payouts came from" itemName="Year" unit={PERCENT} series={item.series} items={item.columns} height="clamp(15rem, 12rem + 8vw, 20rem)" history />]))}
          />
        </ResearchChapter>
        <ResearchChapter id="capital" label="Value and payouts" measure={MEASURE.revenue}>
          <InstrumentPanel>
            <SeriesChart ariaLabel="One share, with and without what it paid" headline="return" unit={{ kind: 'money', currency: 'USD' }} series={income.capital.series} ranges={income.capital.ranges} defaultRange="2007" area={{ label: 'Collected', between: ['both', 'price'] }} height="17rem" />
          </InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="next" label="Who pays the next one" measure={MEASURE.dividends}>
        <SwitchPanel
          choices={[{ key: 'quarter', label: 'Quarter', defaultValue: income.next.quarters.at(-1)!.key, options: income.next.quarters }]}
          views={Object.fromEntries(income.next.quarters.map((quarter) => [quarter.key, <PayoutRun key={quarter.key} ariaLabel={`Payers from ${quarter.label}`} quarter={quarter} today={income.next.today} max={most} />]))}
        />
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
