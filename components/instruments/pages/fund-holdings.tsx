import Answered from '@/components/instruments/Answered'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import AllHoldings from '@/components/instruments/fund/AllHoldings'
import BondLadder from '@/components/instruments/fund/BondLadder'
import ConcentrationLines from '@/components/instruments/fund/ConcentrationLines'
import ListNote from '@/components/instruments/fund/ListNote'
import OverlapPanel from '@/components/instruments/fund/OverlapPanel'
import PastHoldings from '@/components/instruments/fund/PastHoldings'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import type { FundHoldings, FundOverlap, FundThrough } from '@/lib/instruments/fund'
import { chapter, type From } from '@/components/instruments/pages/fund-chapter'

export function Holdings({ code, page, holdings, through, overlap }: From & { holdings: Promise<Answer<FundHoldings>>; through: Promise<Answer<FundThrough>>; overlap: Promise<Answer<FundOverlap | null>> }) {
  const spread = { id: 'concentration', label: 'Concentration', measure: MEASURE.revenue }, all = { id: 'all', label: 'All holdings', measure: MEASURE.revenue }, shared = { id: 'overlap', label: 'Fund overlap', measure: MEASURE.dividends }
  return (
    <InstrumentPage
      lead={(
        <Answered answer={through} name={`${code} holdings`} ticker={code} page={page} minHeight="26rem">
          {({ past, ladder, only }) => (ladder
            ? <InstrumentPanel title={ladder.title} meta={ladder.series.length > 1 ? 'Weight by year and grade' : 'Weight by year'} note={only && <DayOf date={only} />}><BondLadder {...ladder} /></InstrumentPanel>
            : past ? <InstrumentPanel title="Largest holdings" note={only && <DayOf date={only} />}><PastHoldings groupings={past} /></InstrumentPanel> : null)}
        </Answered>
      )}
    >
      <Answered answer={through} name={spread.label} ticker={code} page={page} first={through} around={() => null}>
        {({ concentration }) => (concentration ? (
          <ResearchChapter {...spread} lead={<LeadStat value={formatInstrumentValue(concentration.lead.share, concentration.lead.unit)} context={concentration.lead.words} />}>
            <InstrumentPanel note={concentration.actsLike === null ? undefined : `As spread as ${concentration.actsLike.toLocaleString('en-US')} equal holdings`}><ConcentrationLines series={concentration.series} lead={concentration.lead} /></InstrumentPanel>
          </ResearchChapter>
        ) : null)}
      </Answered>
      <Answered answer={holdings} name={all.label} ticker={code} page={page} first={through} minHeight="30rem" around={chapter(all)}>
        {({ list, table, itemName, issuer }) => (
          <ResearchChapter {...all}>
            <InstrumentPanel note={<ListNote list={list} issuer={issuer} contracts />}><AllHoldings key={table.reference} table={table} itemName={itemName} page={page} /></InstrumentPanel>
          </ResearchChapter>
        )}
      </Answered>
      <Answered answer={overlap} name={shared.label} ticker={code} page={page} first={through} minHeight="26rem" around={chapter(shared)}>
        {(data) => (data ? (
          <ResearchChapter {...shared}>
            <InstrumentPanel>{data.data ? <OverlapPanel data={data.data} itemName="holdings" /> : <p>{data.compared === 1 ? `The one other fund compared shares less than ${data.floor}% with ${code}.` : `None of the ${data.compared.toLocaleString('en-US')} other funds compared shares ${data.floor}% or more with ${code}.`}</p>}</InstrumentPanel>
          </ResearchChapter>
        ) : null)}
      </Answered>
    </InstrumentPage>
  )
}

const DayOf = ({ date }: { date: string }) => <>As of <time dateTime={date}>{formatInstrumentDate(date)}</time></>
