import EventLanes from '@/components/charts/EventLanes'
import MemberChanges from '@/components/charts/MemberChanges'
import SeriesChart from '@/components/charts/SeriesChart'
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
import { formatInstrumentValue } from '@/lib/instruments/format'
import { LIST_FIRST } from '@/lib/instruments/rows'
import type { IndexMembers, IndexOverview } from '@/lib/instruments/fund'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { SP500, SP500_MEMBERS_IN } from '@/lib/qa/instruments/index-fund'

function Overview({ index, currency }: { index: IndexOverview; currency: string }) {
  return (
    <PeriodFollow defaultRange="10Y" periods={[]}>
      <InstrumentPage
        facts={index.facts[currency]}
        lead={(
          <GrowthChart
            views={index.history}
            amount={100}
            bases={[{ key: 'before', label: 'Before tax' }, { key: 'after', label: 'After 30% dividend tax' }]}
            basisLabel="Dividends"
            of={index.through}
            spans={index.falls}
          />
        )}
        rail={<ConnectedTo connections={index.connections[currency]} miniPeriod={currency === 'EUR' ? '12 months, in euros' : '12 months, price'} />}
      >
        <ResearchChapter id="moved" label="Return breakdown" measure={MEASURE.revenue}>
          <InstrumentPanel><SpanMoves {...index.moves[currency]} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="map" label="Members by size" measure={MEASURE.dividends}>
          <InstrumentPanel><MarketMap {...index.map[currency]} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="beside" label="World markets" measure={MEASURE.revenue}>
          <InstrumentPanel><BesideLines {...index.beside} /></InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="due" label="Events, next four weeks" measure={MEASURE.dividends}>
          <InstrumentPanel><EventLanes ariaLabel="Events in the next four weeks" {...index.due} /></InstrumentPanel>
        </ResearchChapter>
      </InstrumentPage>
    </PeriodFollow>
  )
}

function Members({ members }: { members: IndexMembers }) {
  const { concentration, table, changes, unchanged } = members
  return (
    <InstrumentPage lead={<InstrumentPanel title="Members over time"><ThenMembers {...members.then} /></InstrumentPanel>}>
      <ResearchChapter id="concentration" label="Concentration" measure={MEASURE.revenue} lead={<LeadStat value={formatInstrumentValue(concentration.lead.share, concentration.lead.unit)} context={concentration.lead.words} />}>
        <InstrumentPanel note={`As spread as ${concentration.actsLike} equal holdings`}><ConcentrationLines series={concentration.series} lead={concentration.lead} beside={concentration.beside} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="all" label="All members" measure={MEASURE.dividends}>
        <InstrumentPanel><MembersTable ariaLabel="All members" itemName="Company" columns={table.columns} rows={table.rows} others={table.others} phone={LIST_FIRST} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="changes" label="Member changes" measure={MEASURE.revenue}>
        <InstrumentPanel><MemberChanges ariaLabel="Members in and out since 2010" {...changes} /></InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="unchanged" label="Index without changes" measure={MEASURE.dividends}>
        <InstrumentPanel note="The old list keeps its members; cash from a sale is spread over the rest.">
          <SeriesChart ariaLabel="The index and the unchanged list" headline="return" unit={{ kind: 'money', currency: 'USD' }} series={unchanged.series} ranges={unchanged.ranges} defaultRange={unchanged.ranges[1].key} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

const boards: InstrumentBoards = {
  'sp-500': {
    identity: SP500.identity,
    tabs: {
      overview: (view) => <Overview index={SP500} currency={view.currency && Object.hasOwn(SP500.facts, view.currency) ? view.currency : 'USD'} />,
      members: (view) => <Members members={SP500_MEMBERS_IN[view.currency && Object.hasOwn(SP500_MEMBERS_IN, view.currency) ? view.currency : 'USD']} />,
    },
  },
}

export default boards
