import EventLanes from '@/components/charts/EventLanes'
import MemberChanges from '@/components/charts/MemberChanges'
import SeriesChart from '@/components/charts/SeriesChart'
import ViewControls from '@/components/charts/ViewControls'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MembersTable from '@/components/instruments/MembersTable'
import ConcentrationLines from '@/components/instruments/fund/ConcentrationLines'
import GrowthChart from '@/components/instruments/fund/GrowthChart'
import PeriodFollow from '@/components/instruments/fund/PeriodFollow'
import BesideLines from '@/components/instruments/index/BesideLines'
import MarketMap from '@/components/instruments/index/MarketMap'
import SpanMoves from '@/components/instruments/index/SpanMoves'
import ThenMembers from '@/components/instruments/index/ThenMembers'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import type { IndexMembers, IndexOverview } from '@/lib/instruments/fund'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { SP500, SP500_MEMBERS } from '@/lib/qa/instruments/index-fund'

function Overview({ index }: { index: IndexOverview }) {
  return (
    <PeriodFollow defaultRange="All" periods={[]}>
      <InstrumentPage
        facts={index.facts}
        lead={(
          <InstrumentPanel title="Growth">
            <GrowthChart
              views={index.history}
              amount={100}
              bases={[{ key: 'before', label: 'Before tax' }, { key: 'after', label: 'After 30% dividend tax' }]}
              basisLabel="Dividends"
              of={index.through.name}
              spans={index.falls}
            />
          </InstrumentPanel>
        )}
        rail={<ConnectedTo connections={index.connections} miniPeriod="12 months" />}
      >
        <ResearchChapter id="moved" label="What moved it" measure={MEASURE.revenue}>
          <InstrumentPanel><SpanMoves {...index.moves} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="map" label="Every member" measure={MEASURE.dividends}>
          <InstrumentPanel><MarketMap {...index.map} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="beside" label="Beside other markets" measure={MEASURE.revenue}>
          <InstrumentPanel><BesideLines {...index.beside} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="due" label="Next four weeks" measure={MEASURE.dividends}>
          <InstrumentPanel><EventLanes ariaLabel="Next four weeks" {...index.due} /></InstrumentPanel>
        </ResearchChapter>
      </InstrumentPage>
    </PeriodFollow>
  )
}

function Members({ members }: { members: IndexMembers }) {
  const { concentration, table, changes, unchanged } = members
  return (
    <InstrumentPage lead={<InstrumentPanel title="Members, then and now"><ThenMembers {...members.then} /></InstrumentPanel>}>
      <ResearchChapter id="concentration" label="How concentrated" measure={MEASURE.revenue} lead={<LeadStat value={concentration.actsLike} context="equal companies would spread it as widely" />}>
        <InstrumentPanel><ConcentrationLines series={concentration.series} beside={concentration.beside} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="all" label="Every member" measure={MEASURE.dividends}>
        <InstrumentPanel><MembersTable ariaLabel="All members" itemName="Company" columns={table.columns} rows={table.rows} count={table.count} rest={table.rest} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="changes" label="Who came and went" measure={MEASURE.revenue}>
        <InstrumentPanel><MemberChanges ariaLabel="Members in and out since 2010" {...changes} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="unchanged" label="If nobody had changed" measure={MEASURE.dividends}>
        <InstrumentPanel note="The old list keeps its members; cash from a sale is spread over the rest.">
          <SeriesChart ariaLabel="The index beside its old list" unit={{ kind: 'money', currency: 'USD' }} series={unchanged.series} ranges={unchanged.ranges} defaultRange={unchanged.ranges[1].key} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

const boards: InstrumentBoards = {
  'sp-500': {
    identity: SP500.identity,
    control: <ViewControls views={[{ param: 'currency', own: 'USD', note: 'Traded price', codes: ['EUR'] }]} />,
    tabs: {
      overview: () => <Overview index={SP500} />,
      members: () => <Members members={SP500_MEMBERS} />,
    },
  },
}

export default boards
