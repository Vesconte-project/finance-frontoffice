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
import BeingBuilt from '@/components/ui/BeingBuilt'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import type { FundHoldings, FundOverlap, FundThrough } from '@/lib/instruments/fund'
import { chapter, type From } from '@/components/instruments/blocks/fund-chapter'

export function Holdings({ code, page, holdings, through, overlap }: From & { /** Each is null for a fund whose list is not held: its blocks keep their places. */ holdings: Promise<Answer<FundHoldings | null>>; through: Promise<Answer<FundThrough | null>>; overlap: Promise<Answer<{ overlap: FundOverlap | null } | null>> }) {
  const spread = { id: 'concentration', label: 'Concentration', measure: MEASURE.revenue }, all = { id: 'all', label: 'All holdings', measure: MEASURE.revenue }, shared = { id: 'overlap', label: 'Fund overlap', measure: MEASURE.dividends }
  return (
    <InstrumentPage
      lead={(
        <Answered answer={through} name={`${code} holdings`} ticker={code} page={page} minHeight="26rem">
          {(data) => (!data ? <InstrumentPanel title="Largest holdings"><BeingBuilt height={320}>The largest holdings of the fund on the day of each of its lists.</BeingBuilt></InstrumentPanel> : data.ladder
            ? <InstrumentPanel title={data.ladder.title} meta={data.ladder.series.length > 1 ? 'Weight by year and grade' : 'Weight by year'} note={data.only && <DayOf date={data.only} />}><BondLadder {...data.ladder} /></InstrumentPanel>
            : data.past ? <InstrumentPanel title="Largest holdings" note={data.only && <DayOf date={data.only} />}><PastHoldings groupings={data.past} /></InstrumentPanel> : null)}
        </Answered>
      )}
    >
      <Answered answer={through} name={spread.label} ticker={code} page={page} first={through} around={() => null}>
        {(data) => (!data ? <ResearchChapter {...spread}><BeingBuilt height={200}>How much of the fund its largest holdings make up.</BeingBuilt></ResearchChapter> : data.concentration ? (
          <ResearchChapter {...spread} lead={<LeadStat value={formatInstrumentValue(data.concentration.lead.share, data.concentration.lead.unit)} context={data.concentration.lead.words} />}>
            <InstrumentPanel note={data.concentration.actsLike === null ? undefined : `As spread as ${data.concentration.actsLike.toLocaleString('en-US')} equal holdings`}><ConcentrationLines series={data.concentration.series} lead={data.concentration.lead} /></InstrumentPanel>
          </ResearchChapter>
        ) : null)}
      </Answered>
      <Answered answer={holdings} name={all.label} ticker={code} page={page} first={through} minHeight="30rem" around={chapter(all)}>
        {(data) => (
          <ResearchChapter {...all}>
            {data ? <InstrumentPanel note={<ListNote list={data.list} issuer={data.issuer} contracts />}><AllHoldings key={data.table.reference} table={data.table} itemName={data.itemName} page={page} /></InstrumentPanel> : <BeingBuilt height={280}>Every holding of the fund, with its weight.</BeingBuilt>}
          </ResearchChapter>
        )}
      </Answered>
      <Answered answer={overlap} name={shared.label} ticker={code} page={page} first={through} minHeight="26rem" around={chapter(shared)}>
        {(held) => { const data = held?.overlap; return !held ? <ResearchChapter {...shared}><BeingBuilt height={240}>The funds that hold the same as this one, and how much of each.</BeingBuilt></ResearchChapter> : data ? (
          <ResearchChapter {...shared}>
            <InstrumentPanel>{data.data ? <OverlapPanel data={data.data} itemName="holdings" /> : <p>{data.compared === 1 ? `The one other fund compared shares less than ${data.floor}% with ${code}.` : `None of the ${data.compared.toLocaleString('en-US')} other funds compared shares ${data.floor}% or more with ${code}.`}</p>}</InstrumentPanel>
          </ResearchChapter>
        ) : null }}
      </Answered>
    </InstrumentPage>
  )
}

const DayOf = ({ date }: { date: string }) => <>As of <time dateTime={date}>{formatInstrumentDate(date)}</time></>
