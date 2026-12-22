import MembersTable from '@/components/instruments/MembersTable'
import HeatStrip from '@/components/charts/HeatStrip'
import PayoutRun from '@/components/charts/PayoutRun'
import River from '@/components/charts/River'
import SeriesChart from '@/components/charts/SeriesChart'
import Columns from '@/components/charts/Columns'
import Treemap from '@/components/charts/Treemap'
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
import { LIST_FIRST } from '@/lib/instruments/rows'
import type { BoardView, InstrumentBoards } from '@/lib/qa/instruments/board'
import { PAYMENT_STATES, QAWLD, QAWLD_EXPOSURE, QAWLD_HOLDINGS, QAWLD_INCOME } from '@/lib/qa/instruments/fund'
import { QABND, QABND_HOLDINGS } from '@/lib/qa/instruments/fund-bond'

const PERCENT = { kind: 'percent' } as const
const share = (value: number) => formatInstrumentValue(value, PERCENT)

/** The reader's currency, when the tab offers it and the figures hold it. */
const moneyOf = (view: BoardView, known: Readonly<Record<string, unknown>>) => (view.currency && Object.hasOwn(known, view.currency) ? view.currency : 'USD')

function Overview({ fund, currency, itemName }: { fund: FundOverview; currency: string; itemName: string }) {
  return (
    <PeriodFollow defaultRange="10Y" periods={fund.periods.map((period) => period.key)}>
      <InstrumentPage
        facts={fund.facts[currency]}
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
        rail={<ConnectedTo connections={fund.connections[currency]} miniPeriod={currency === 'EUR' ? '12 months, in euros' : '12 months, price'} />}
      >
        <ResearchChapter id="moved" label="What moved it" measure={MEASURE.revenue}>
          <InstrumentPanel><MoveSplit moves={fund.moves} periods={fund.periods} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="inside" label="What’s inside" measure={MEASURE.dividends}>
          <InstrumentPanel><Treemap {...fund.inside[currency]} ariaLabel={itemName === 'Company' ? 'Companies by sector' : 'Bonds by borrower'} memberName={itemName} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="similar" label="Similar funds" measure={MEASURE.revenue}>
          <InstrumentPanel><SimilarFunds {...fund.similar[currency]} /></InstrumentPanel>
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
        <ResearchChapter id="concentration" label="How concentrated" measure={MEASURE.revenue} lead={<LeadStat value={formatInstrumentValue(concentration.lead.share, concentration.lead.unit)} context={concentration.lead.words} />}>
          <InstrumentPanel note={bonds ? undefined : `As spread as ${concentration.actsLike} equal holdings`}><ConcentrationLines series={concentration.series} lead={concentration.lead} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="price" label={bonds ? 'Yield' : 'Price paid'} measure={MEASURE.dividends}>
          {bonds ? (
            <InstrumentPanel meta={price.measures[0].counts}>
              <SeriesChart ariaLabel="Yield and coupon" headline="level" unit={{ kind: 'percent', decimals: 2 }} series={[price.measures[0].series, price.losing!]} ranges={price.measures[0].ranges} height="15rem" />
            </InstrumentPanel>
          ) : (
            <SwitchPanel
              metas={{ ...Object.fromEntries(price.measures.map((measure) => [measure.key, measure.counts])), losing: 'Of the weight' }}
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
        <InstrumentPanel><MembersTable ariaLabel="All holdings" itemName={itemName} columns={table.columns} rows={table.rows} others={table.others} phone={LIST_FIRST} /></InstrumentPanel>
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
          views={Object.fromEntries(exposure.paths.map((path) => [path.key, <River key={path.key} ariaLabel="Where each $100 goes" unit={{ kind: 'money', currency: 'USD' }} stages={path.stages} nodes={path.nodes} flows={path.flows} start={exposure.start} />]))}
        />
      )}
    >
      <ChapterPair>
        <ResearchChapter id="moved-with" label="What it moved with" measure={MEASURE.revenue}>
          <InstrumentPanel><MovedWith {...exposure.link} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="traits" label="What it leans to" measure={MEASURE.cash}>
          <InstrumentPanel><TraitsPanel {...exposure.traits} /></InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="currency" label="What currency did" measure={MEASURE.dividends}>
        <SwitchPanel
          choices={[
            { key: 'in', label: 'Return in', options: Object.keys(exposure.currency).map((code) => ({ key: code, label: `In ${code}` })) },
            { key: 'class', label: 'Share class', options: Object.values(exposure.currency)[0] },
          ]}
          views={Object.fromEntries(Object.entries(exposure.currency).flatMap(([code, classes]) => classes.map((item) => [
            `${code}/${item.key}`,
            <Columns key={item.key} layout="grouped" signed ariaLabel="Return by year, split by currency" itemName="Year" unit={PERCENT} series={item.series} items={item.columns} totalLabel={`Return in ${code}`} height="clamp(15rem, 12rem + 8vw, 20rem)" history />,
          ])))}
        />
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
          note={`${income.dividends.share}% came from dividends in ${income.dividends.year}`}
          measure={MEASURE.dividends}
          lead
          choices={[{ key: 'for', label: 'For', options: income.yearly }]}
          views={Object.fromEntries(income.yearly.map((basis) => [basis.key, <Columns key={basis.key} ariaLabel="Payouts by year" itemName="Year" unit={basis.unit} series={basis.series} items={basis.columns} totalLabel="Total" lineLabel={basis.lineLabel || undefined} height="clamp(15rem, 12rem + 8vw, 20rem)" history />]))}
        />
      )}
    >
      <ChapterPair>
        <ResearchChapter id="capital" label="Value and payouts" measure={MEASURE.revenue}>
          <InstrumentPanel>
            <SeriesChart ariaLabel="One share, with and without what it paid" headline="return" unit={{ kind: 'money', currency: income.currency }} series={income.capital.series} ranges={income.capital.ranges} defaultRange="2007" area={{ label: 'Collected', between: ['both', 'price'] }} height="17rem" />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="record" label="Every payment" measure={MEASURE.dividends}>
          <InstrumentPanel><HeatStrip ariaLabel="Each payment since 2007" columns={income.record.columns} rows={income.record.rows} scale={{ kind: 'states', states: PAYMENT_STATES }} /></InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="next" label="Who pays the next one" measure={MEASURE.dividends}>
        <SwitchPanel
          choices={[{ key: 'quarter', label: 'Quarter', defaultValue: income.next.quarters.at(-1)!.key, options: income.next.quarters }]}
          views={Object.fromEntries(income.next.quarters.map((quarter) => [quarter.key, <PayoutRun key={quarter.key} ariaLabel={`Payers from ${quarter.label}`} quarter={quarter} today={income.next.today} max={most} mark={income.currency === 'EUR' ? 'c' : undefined} />]))}
        />
      </ResearchChapter>
    </InstrumentPage>
  )
}

const boards: InstrumentBoards = {
  qawld: {
    identity: QAWLD.identity,
    tabs: {
      overview: (view) => <Overview fund={QAWLD} currency={moneyOf(view, QAWLD.facts)} itemName="Company" />,
      holdings: () => <Holdings holdings={QAWLD_HOLDINGS} itemName="Company" />,
      exposure: () => <Exposure exposure={QAWLD_EXPOSURE} />,
      income: (view) => <Income income={QAWLD_INCOME[moneyOf(view, QAWLD_INCOME)]} />,
    },
  },
  qabnd: {
    identity: QABND.identity,
    tabs: {
      overview: (view) => <Overview fund={QABND} currency={moneyOf(view, QABND.facts)} itemName="Borrower" />,
      holdings: () => <Holdings holdings={QABND_HOLDINGS} itemName="Bond" />,
    },
  },
}

export default boards
