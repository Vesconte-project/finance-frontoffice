import Answered from '@/components/instruments/Answered'
import River from '@/components/charts/River'
import Columns from '@/components/charts/Columns'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import ListNote from '@/components/instruments/fund/ListNote'
import Correlation from '@/components/instruments/Correlation'
import { correlationRoom } from '@/components/instruments/pages/correlation'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import { rowsBeside } from '@/lib/instruments/links'
import type { FundMoves, FundRiver } from '@/lib/instruments/fund'
import { PERCENT, BY_YEAR, chapter, type From, OpenYear } from '@/components/instruments/pages/fund-chapter'

/** How much of the fund the sectors speak for, before the note of its list. */
const sectorNote = ({ share, drawn }: NonNullable<FundRiver['sectors']>) => {
  if (share < 1) return null
  const part = formatInstrumentValue(share, { kind: 'percent', part: true })
  return drawn ? `Sectors are known for ${part} of the fund. ` : `Sectors are known for only ${part} of the fund, so they are left out. `
}

export function Exposure({ code, page, river, moves }: From & { /** Null for a fund known to have none of it, as `moves`. */ river: Promise<Answer<FundRiver | null>> | null; moves: Promise<Answer<FundMoves>> | null }) {
  const link = { id: 'moved-with', label: 'Correlation', measure: MEASURE.revenue }, effect = { id: 'currency', label: 'Currency effect', measure: MEASURE.dividends }, room = correlationRoom({ rows: rowsBeside(code) })
  return (
    <InstrumentPage
      lead={river && (
        <Answered answer={river} name={`${code} holdings`} ticker={code} page={page} minHeight="34rem">
          {(data) => (data ? (
            <InstrumentPanel title="Exposure per $100" note={<>{data.sectors && sectorNote(data.sectors)}<ListNote list={data.list} countries owed={data.owed} contracts /></>}>
              <River ariaLabel="Exposure per $100 invested" unit={{ kind: 'money', currency: 'USD' }} stages={data.stages} nodes={data.nodes} flows={data.flows} start={data.start} />
            </InstrumentPanel>
          ) : null)}
        </Answered>
      )}
    >
      {moves && (
        <Answered answer={moves} name={link.label} ticker={code} page={page} first={river ?? undefined} minHeight={room.minHeight} around={(inside) => chapter(link)(room.around(inside))}>
          {(data) => (
            <>
              {data.link ? <ResearchChapter {...link}><InstrumentPanel meta={`Weekly moves, ${data.link.basis}`} note={data.link.sources.length ? <SourceWords sources={data.link.sources} /> : undefined}><Correlation {...data.link} page={page} limit="company" /></InstrumentPanel></ResearchChapter> : null}
              {data.currency ? <ResearchChapter {...effect}><CurrencyEffect {...data.currency} /></ResearchChapter> : null}
            </>
          )}
        </Answered>
      )}
    </InstrumentPage>
  )
}

function CurrencyEffect({ series, views, open }: NonNullable<FundMoves['currency']>) {
  return (
    <SwitchPanel
      note={<>{open ? <OpenYear {...open} /> : null}Only the currency the fund trades in is counted, not those of what it holds.</>}
      choices={[{ key: 'in', label: 'Currency', options: views }]}
      views={Object.fromEntries(views.map(({ key, totalLabel, columns }) => [key, (
        <Columns key={key} layout="grouped" signed ariaLabel="Return by year, split by currency" itemName="Year" unit={PERCENT} series={series} items={columns} totalLabel={totalLabel} height={BY_YEAR} history />
      )]))}
    />
  )
}
