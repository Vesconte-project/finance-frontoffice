import { Fragment, type ComponentProps, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import PayoutRun from '@/components/charts/PayoutRun'
import River from '@/components/charts/River'
import SeriesChart from '@/components/charts/SeriesChart'
import Columns from '@/components/charts/Columns'
import Treemap from '@/components/charts/Treemap'
import ChapterPair from '@/components/instruments/ChapterPair'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import AllHoldings from '@/components/instruments/fund/AllHoldings'
import BondLadder from '@/components/instruments/fund/BondLadder'
import ConcentrationLines from '@/components/instruments/fund/ConcentrationLines'
import ListNote from '@/components/instruments/fund/ListNote'
import MovedWith from '@/components/instruments/fund/MovedWith'
import MoveSplit from '@/components/instruments/fund/MoveSplit'
import OverlapPanel from '@/components/instruments/fund/OverlapPanel'
import PastHoldings from '@/components/instruments/fund/PastHoldings'
import PeriodFollow, { FollowedHero } from '@/components/instruments/fund/PeriodFollow'
import SimilarFunds from '@/components/instruments/fund/SimilarFunds'
import TraitsPanel from '@/components/instruments/fund/TraitsPanel'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import type { FundExposure, FundHoldings, FundIncome, FundMap, FundOverlap, FundOverview, FundOverviewMore, FundThrough, FundValuation, RelatedFunds } from '@/lib/instruments/fund'

const PERCENT = { kind: 'percent' } as const
const share = (value: number) => formatInstrumentValue(value, PERCENT)

/** A chapter that stands around its block while it loads and when it fails, so the page keeps its shape. */
const chapter = (props: Omit<ComponentProps<typeof ResearchChapter>, 'children'>) => function AroundBlock(inside: ReactNode) { return <ResearchChapter {...props}>{inside}</ResearchChapter> }

/** What each block of a fund's tab is drawn from, as it comes. The blocks without `Answer` are drawn when their figures are held. */
type From = { /** The ticker. */ code: string; /** Its own address. */ page: string }

export function Overview({ code, page, study, inside, related, moves, periods = [], similar }: From & { study: Promise<Answer<FundOverview>>; inside: Promise<Answer<FundMap>>; related: Promise<Answer<RelatedFunds | null>> } & Partial<FundOverviewMore>) {
  const growth = { id: 'study', label: 'Growth' }, map = { id: 'inside', label: 'Holdings', measure: MEASURE.dividends }
  return (
    <PeriodFollow defaultPeriod="10Y" periods={periods.map((period) => period.key)}>
      <InstrumentPage lead={(
        <Answered answer={study} name={code} page={page} minHeight="30rem" around={chapter(growth)}>
          {(data) => (data.study ? <FollowedHero label={growth.label} view={data.study} context={data.context} defaultRange="10Y" /> : null)}
        </Answered>
      )}>
        {moves ? (
          <ResearchChapter id="moved" label="Return breakdown" measure={MEASURE.revenue}>
            <InstrumentPanel><MoveSplit moves={moves} periods={periods} /></InstrumentPanel>
          </ResearchChapter>
        ) : null}
        <Answered answer={inside} name={map.label} page={page} first={study} minHeight="26rem" around={chapter(map)}>
          {({ list, groups, ariaLabel, itemName }) => (
            <ResearchChapter {...map}>
              <InstrumentPanel note={<ListNote list={list} contracts />}><Treemap groups={groups} date={list.date} ariaLabel={ariaLabel} memberName={itemName} /></InstrumentPanel>
            </ResearchChapter>
          )}
        </Answered>
        {similar ? (
          <ResearchChapter id="similar" label="Cost and size" measure={MEASURE.revenue}>
            <InstrumentPanel><SimilarFunds {...similar} /></InstrumentPanel>
          </ResearchChapter>
        ) : null}
        <Answered answer={related} name="Related funds" page={page} first={study} minHeight="30rem" around={chapter({ id: 'related', label: 'Related funds' })}>
          {(data) => (data?.connections.length ? <Related label="Related funds" name={code} line={data.lastYear} connections={data.connections} /> : null)}
        </Answered>
      </InstrumentPage>
    </PeriodFollow>
  )
}

export function Holdings({ code, page, holdings, through, overlap, price }: From & { holdings: Promise<Answer<FundHoldings>>; through: Promise<Answer<FundThrough>>; overlap: Promise<Answer<FundOverlap | null>>; price?: FundValuation }) {
  const spread = { id: 'concentration', label: 'Concentration', measure: MEASURE.revenue }, all = { id: 'all', label: 'All holdings', measure: MEASURE.revenue }, shared = { id: 'overlap', label: 'Fund overlap', measure: MEASURE.dividends }
  return (
    <InstrumentPage
      lead={(
        <Answered answer={through} name={`${code} holdings`} page={page} minHeight="26rem">
          {({ past, ladder, only }) => (ladder
            ? <InstrumentPanel title="Bond maturities" meta={ladder.series.length > 1 ? 'Weight by year and grade' : 'Weight by year'} note={only && <DayOf date={only} />}><BondLadder {...ladder} /></InstrumentPanel>
            : past ? <InstrumentPanel title="Largest holdings" note={only && <DayOf date={only} />}><PastHoldings groupings={past} /></InstrumentPanel> : null)}
        </Answered>
      )}
    >
      <Answered answer={through} name={spread.label} page={page} first={through} around={() => null}>
        {({ concentration }) => {
          const held = concentration ? (
            <ResearchChapter {...spread} lead={<LeadStat value={formatInstrumentValue(concentration.lead.share, concentration.lead.unit)} context={concentration.lead.words} />}>
              <InstrumentPanel note={concentration.actsLike === null ? undefined : `As spread as ${concentration.actsLike.toLocaleString('en-US')} equal holdings`}><ConcentrationLines series={concentration.series} lead={concentration.lead} /></InstrumentPanel>
            </ResearchChapter>
          ) : null
          // One of them alone has the page's width.
          return held && price ? <ChapterPair>{held}<Valuation price={price} /></ChapterPair> : held ?? (price ? <Valuation price={price} /> : null)
        }}
      </Answered>
      <Answered answer={holdings} name={all.label} page={page} first={through} minHeight="30rem" around={chapter(all)}>
        {({ list, table, itemName, issuer }) => (
          <ResearchChapter {...all}>
            <InstrumentPanel note={<ListNote list={list} issuer={issuer} contracts />}><AllHoldings key={table.reference} table={table} itemName={itemName} /></InstrumentPanel>
          </ResearchChapter>
        )}
      </Answered>
      <Answered answer={overlap} name={shared.label} page={page} first={through} minHeight="26rem" around={chapter(shared)}>
        {(data) => (data ? (
          <ResearchChapter {...shared}>
            <InstrumentPanel>{data.data ? <OverlapPanel data={data.data} itemName="holdings" /> : <p>None of {data.compared.toLocaleString('en-US')} other funds shares {data.floor}% or more with {code}.</p>}</InstrumentPanel>
          </ResearchChapter>
        ) : null)}
      </Answered>
    </InstrumentPage>
  )
}

const DayOf = ({ date }: { date: string }) => <>As of <time dateTime={date}>{formatInstrumentDate(date)}</time></>

/** What the holdings are priced at: a bond fund's yield, or a share fund's price ratios. */
function Valuation({ price }: { price: FundValuation }) {
  const bonds = !price.losingRanges
  return (
    <ResearchChapter id="price" label={bonds ? 'Yield' : 'Valuation'} measure={MEASURE.dividends}>
      {bonds ? (
        <InstrumentPanel meta={price.measures[0].counts}>
          <SeriesChart ariaLabel="Yield and coupon" headline="level" unit={{ kind: 'percent', decimals: 2 }} series={[price.measures[0].series, price.losing!]} ranges={price.measures[0].ranges} height="15rem" />
        </InstrumentPanel>
      ) : (
        <SwitchPanel
          metas={{ ...Object.fromEntries(price.measures.map((measure) => [measure.key, measure.counts])), losing: 'Of the weight' }}
          note={`Known for ${share(price.covered)} of the weight`}
          choices={[{ key: 'to', label: 'Price ratio', options: [...price.measures, { key: 'losing', label: 'At a loss' }] }]}
          views={Object.fromEntries([
              ...price.measures.map((measure) => [measure.key, <SeriesChart key={measure.key} ariaLabel={`Price to ${measure.label.toLowerCase()}`} headline="level" unit={{ kind: 'index' }} series={[measure.series]} ranges={measure.ranges} height="13rem" />] as const),
              ['losing', <SeriesChart key="losing" ariaLabel="Weight in companies losing money" headline="level" unit={PERCENT} series={[price.losing!]} ranges={price.losingRanges} height="13rem" />] as const,
          ])}
        />
      )}
    </ResearchChapter>
  )
}

export function Exposure({ exposure }: { exposure: FundExposure }) {
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Exposure per $100"
          lead
          choices={[{ key: 'by', label: 'Country', options: exposure.paths }]}
          views={Object.fromEntries(exposure.paths.map((path) => [path.key, <River key={path.key} ariaLabel="Exposure per $100 invested" unit={{ kind: 'money', currency: 'USD' }} stages={path.stages} nodes={path.nodes} flows={path.flows} start={exposure.start} />]))}
        />
      )}
    >
      <ChapterPair>
        <ResearchChapter id="moved-with" label="Correlation" measure={MEASURE.revenue}>
          <InstrumentPanel><MovedWith {...exposure.link} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="traits" label="Fund profile" measure={MEASURE.cash}>
          <InstrumentPanel><TraitsPanel {...exposure.traits} /></InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="currency" label="Currency effect" measure={MEASURE.dividends}>
        <SwitchPanel
          choices={[
            { key: 'in', label: 'Currency', options: Object.keys(exposure.currency).map((code) => ({ key: code, label: `In ${code}` })) },
            { key: 'class', label: 'Share class', options: Object.values(exposure.currency)[0] },
          ]}
          views={Object.fromEntries(Object.entries(exposure.currency).flatMap(([code, classes]) => classes.map((item) => [
            `${code}/${item.key}`,
            <Columns key={item.key} layout="grouped" signed ariaLabel="Return by year, split by currency" itemName="Year" unit={PERCENT} series={item.series} items={item.columns} totalLabel={`Return in ${code}, with payouts`} height="clamp(15rem, 12rem + 8vw, 20rem)" history />,
          ])))}
        />
      </ResearchChapter>
    </InstrumentPage>
  )
}

export function Income({ income }: { income: FundIncome }) {
  const most = Math.ceil(Math.max(...income.next.quarters.flatMap((quarter) => [quarter.gathered, quarter.paid?.cents ?? 0])) / 10) * 10
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Payouts by year"
          note={`${income.dividends.share}% came from dividends in ${income.dividends.year}`}
          measure={MEASURE.dividends}
          lead
          choices={[{ key: 'for', label: 'Basis', options: income.yearly }]}
          views={Object.fromEntries(income.yearly.map((basis) => [basis.key, (
            <Fragment key={basis.key}>
              <LeadStat value={formatInstrumentValue(income.lead.share, { kind: 'money', currency: income.currency })} context={`a share in ${income.lead.year} · ${formatInstrumentValue(income.lead.ofPrice, PERCENT)} of the price`} />
              <Columns ariaLabel="Payouts by year" itemName="Year" unit={basis.unit} series={basis.series} items={basis.columns} totalLabel="Total" lineLabel={basis.lineLabel || undefined} height="clamp(15rem, 12rem + 8vw, 20rem)" history />
            </Fragment>
          )]))}
        />
      )}
    >
      <ResearchChapter id="capital" label="Value and payouts" measure={MEASURE.revenue}>
        <InstrumentPanel>
          <SeriesChart ariaLabel="Value of one share, with and without payouts" headline="return" unit={{ kind: 'money', currency: income.currency }} series={income.capital.series} ranges={income.capital.ranges} defaultRange="2007" area={{ label: 'Collected', between: ['both', 'price'] }} height="17rem" />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="next" label="Next payout" measure={MEASURE.dividends}>
        <SwitchPanel
          choices={[{ key: 'quarter', label: 'Quarter', defaultValue: income.next.quarters.at(-1)!.key, options: income.next.quarters }]}
          views={Object.fromEntries(income.next.quarters.map((quarter) => [quarter.key, <PayoutRun key={quarter.key} ariaLabel={`Payers from ${quarter.label}`} quarter={quarter} today={income.next.today} max={most} mark={income.currency === 'EUR' ? 'c' : undefined} />]))}
        />
      </ResearchChapter>
    </InstrumentPage>
  )
}
