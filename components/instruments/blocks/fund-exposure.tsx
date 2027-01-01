import { use } from 'react'
import Answered from '@/components/instruments/Answered'
import River from '@/components/charts/River'
import Columns from '@/components/charts/Columns'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import { FigureRows, WeightRows } from '@/components/instruments/fund/FundFacts'
import ListNote from '@/components/instruments/fund/ListNote'
import Correlation from '@/components/instruments/Correlation'
import { correlationRoom } from '@/components/instruments/blocks/correlation'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import BeingBuilt from '@/components/ui/BeingBuilt'
import type { FundAbout } from '@/lib/instruments/fund-about'
import { rowsBeside } from '@/lib/instruments/links'
import type { FundMoves, FundRiver } from '@/lib/instruments/fund'
import { PERCENT, BY_YEAR, chapter, type From, OpenYear } from '@/components/instruments/blocks/fund-chapter'

/** How much of the fund the sectors speak for, before the note of its list. */
const sectorNote = ({ share, drawn }: NonNullable<FundRiver['sectors']>) => {
  if (share < 1) return null
  const part = formatInstrumentValue(share, { kind: 'percent', part: true })
  return drawn ? `Sectors are known for ${part} of the fund. ` : `Sectors are known for only ${part} of the fund, so they are left out. `
}

export function Exposure({ code, page, river, moves, about, hasList }: From & { about: Promise<Answer<FundAbout>>; /** False for a fund whose list is not held: the largest holdings and the sectors are then those its source names. */ hasList: Promise<boolean>; /** Null for a fund known to have none of it, as `moves`. */ river: Promise<Answer<FundRiver | null>> | null; moves: Promise<Answer<FundMoves>> | null }) {
  const link = { id: 'moved-with', label: 'Correlation', measure: MEASURE.revenue }, effect = { id: 'currency', label: 'Currency effect', measure: MEASURE.dividends }, figures = { id: 'figures', label: 'Exposure figures' }, room = correlationRoom({ rows: rowsBeside(code) })
  return (
    <div id="exposure">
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
      <Answered answer={about} name={figures.label} ticker={code} page={page} first={river ?? undefined} around={() => null}>
        {(data) => <Known hasList={hasList} about={data} figures={figures} />}
      </Answered>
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
    </div>
  )
}

/** What the source of the fund says of its exposure. Its holdings and sectors stand where the whole list is not held; with the list they would be said twice. */
function Known({ hasList, about: { exposure, holdings, sectors }, figures }: { hasList: Promise<boolean>; about: FundAbout; figures: { id: string; label: string } }) {
  const listed = use(hasList), largest = { id: 'largest', label: 'Largest holdings' }, parts = { id: 'sectors', label: 'Sectors' }
  return (
    <>
      {listed ? null : (
        <>
          <ResearchChapter {...largest}>{holdings.length ? <WeightRows label={largest.label} rows={holdings} /> : <BeingBuilt height={240}>The fund’s holdings and their weights are being added.</BeingBuilt>}</ResearchChapter>
          <ResearchChapter {...parts}>{sectors.length ? <WeightRows label={parts.label} rows={sectors} /> : <BeingBuilt height={200}>The fund’s sector and industry exposure is being added.</BeingBuilt>}</ResearchChapter>
        </>
      )}
      {exposure.length ? <ResearchChapter {...figures}><FigureRows figures={exposure} /></ResearchChapter> : null}
    </>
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
