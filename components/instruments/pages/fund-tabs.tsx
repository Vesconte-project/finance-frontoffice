import { Fragment, Suspense, use, type ComponentProps, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import River from '@/components/charts/River'
import SeriesChart from '@/components/charts/SeriesChart'
import Columns from '@/components/charts/Columns'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import SourceLines from '@/components/instruments/SourceLines'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import AllHoldings from '@/components/instruments/fund/AllHoldings'
import BondLadder from '@/components/instruments/fund/BondLadder'
import ConcentrationLines from '@/components/instruments/fund/ConcentrationLines'
import CostAndSize from '@/components/instruments/fund/CostAndSize'
import HoldingsMap from '@/components/instruments/fund/HoldingsMap'
import ListNote from '@/components/instruments/fund/ListNote'
import Correlation from '@/components/instruments/Correlation'
import { correlationRoom } from '@/components/instruments/pages/correlation'
import { SourceWords } from '@/components/instruments/SourceLines'
import OverlapPanel from '@/components/instruments/fund/OverlapPanel'
import PastHoldings from '@/components/instruments/fund/PastHoldings'
import BeingBuilt from '@/components/ui/BeingBuilt'
import StatePrompt from '@/components/ui/StatePrompt'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import { rowsBeside } from '@/lib/instruments/links'
import type { FundHoldings, FundIncome, FundMap, FundMapSoon, FundMoves, FundOverlap, FundOverview, FundRiver, FundThrough, RelatedFunds } from '@/lib/instruments/fund'
import type { Times } from '@/lib/instruments/times'

const PERCENT = { kind: 'percent' } as const
const BY_YEAR = 'clamp(15rem, 12rem + 8vw, 20rem)'

/** A chapter that stands around its block while it loads and when it fails, so the page keeps its shape. */
const chapter = (props: Omit<ComponentProps<typeof ResearchChapter>, 'children'>) => function AroundBlock(inside: ReactNode) { return <ResearchChapter {...props}>{inside}</ResearchChapter> }

/** What each block of a fund's tab is drawn from, as it comes. The blocks without `Answer` are drawn when their figures are held. */
type From = { /** The ticker. */ code: string; /** Its own address. */ page: string }

export function Overview({ code, page, study, times, timesHere, inside, related }: From & { times: Promise<Answer<Times | null>>; /** The same, when it was here as the page was laid out. */ timesHere: Answer<Times | null> | null; study: Promise<Answer<FundOverview>>; inside: Promise<Answer<FundMapSoon>>; related: Promise<Answer<RelatedFunds | null>> }) {
  const growth = { id: 'study', label: 'Growth' }, map = { id: 'inside', label: 'Holdings', measure: MEASURE.dividends }, both = { name: code, page, first: study, limit: 'company', times, here: timesHere } as const
  return (
    <InstrumentPage foot={<SourceLines answers={[times]} />} lead={(
      <Answered answer={study} name={code} ticker={code} page={page} minHeight="30rem" around={chapter(growth)}>
        {(data) => (data.study
          ? <InstrumentHero label={growth.label} view={data.study} context={data.context} />
          : <ResearchChapter {...growth}><InstrumentPanel><StatePrompt id="company.prices.empty" params={{ ticker: code }} actions={() => null} /></InstrumentPanel></ResearchChapter>)}
      </Answered>
    )}>
      <FallsBlock {...both} chapter="falls" waiting={<BeingBuilt height={240}>Each large fall of shares, and what the fund did from the same high to the same low.</BeingBuilt>} />
      <ReturnsBlock {...both} chapter="returns" waiting={<BeingBuilt height={280}>The return of the fund after inflation: in recent years, since the first one and in years of high inflation.</BeingBuilt>} />
      <Answered answer={inside} name={map.label} ticker={code} page={page} first={study} minHeight="26rem" around={chapter(map)}>
        {({ map: now, next }) => (
          <ResearchChapter {...map}>
            {next ? <Suspense fallback={<HoldingsMap map={now} />}><NextMap next={next} /></Suspense> : <HoldingsMap map={now} />}
          </ResearchChapter>
        )}
      </Answered>
      <Answered answer={related} name="Cost and size" ticker={code} page={page} first={related} around={() => null}>
        {(data) => (data?.cost ? <ResearchChapter id="cost" label={data.cost.name} measure={MEASURE.revenue}><CostAndSize {...data.cost} /></ResearchChapter> : null)}
      </Answered>
      <Answered answer={related} name="Related funds" ticker={code} page={page} first={study} minHeight="30rem" around={chapter({ id: 'related', label: 'Related funds' })}>
        {(data) => (data?.connections.length ? <Related label="Related funds" name={code} line={data.lastYear} connections={data.connections} note={data.held > data.connections.length ? `The ${data.connections.length} closest of ${data.held}` : undefined} /> : null)}
      </Answered>
    </InstrumentPage>
  )
}

const NextMap = ({ next }: { next: Promise<FundMap> }) => <HoldingsMap map={use(next)} />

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

export function Income({ code, page, income }: From & { income: Promise<Answer<FundIncome | null>> }) {
  const value = { id: 'capital', label: 'Value and payouts', measure: MEASURE.revenue }
  const capitalOf = ({ capital, currency }: FundIncome) => (capital ? (
    <SeriesChart ariaLabel="Value of one share, with and without payouts" headline="return" unit={{ kind: 'money', currency }} series={capital.series} ranges={capital.ranges} area={{ label: 'Collected', between: ['both', 'price'] }} height="17rem" />
  ) : null)
  return (
    <InstrumentPage
      lead={(
        <Answered answer={income} name={`${code} payouts`} ticker={code} page={page} minHeight="28rem">
          {(data) => (!data ? <InstrumentPanel title="Payouts by year"><p>No payouts of {code} are known.</p></InstrumentPanel>
            : data.yearly ? <PayoutsByYear {...data} yearly={data.yearly} />
              : <InstrumentPanel title={value.label} note={data.until && <Until date={data.until} />}>{capitalOf(data)}</InstrumentPanel>)}
        </Answered>
      )}
    >
      <Answered answer={income} name={value.label} ticker={code} page={page} first={income} around={() => null}>
        {(data) => (data?.yearly && data.capital ? <ResearchChapter {...value}><InstrumentPanel>{capitalOf(data)}</InstrumentPanel></ResearchChapter> : null)}
      </Answered>
    </InstrumentPage>
  )
}

/** The year still running is not a whole one. */
const OpenYear = ({ year, to }: { year: number; to: string }) => <>{year} goes to <time dateTime={to}>{formatInstrumentDate(to)}</time>. </>

/** The prices of the next day show a payout that has not come yet. */
const Until = ({ date }: { date: string }) => <>These figures end on <time dateTime={date}>{formatInstrumentDate(date)}</time>, before a payout that is not confirmed yet. </>

function PayoutsByYear({ currency, until, yearly: { lead, sizes, series, open, unsaid } }: Pick<FundIncome, 'currency' | 'until'> & { yearly: NonNullable<FundIncome['yearly']> }) {
  const unit = { kind: 'money', currency } as const
  const note = [
    until ? <Until key="until" date={until} /> : open ? <OpenYear key="open" {...open} /> : null,
    unsaid.length ? `Payouts of ${new Intl.ListFormat('en').format(unsaid.map(String))} are not confirmed. ` : null,
    'A payout counts on the first day the share trades without it.',
  ]
  return (
    <SwitchPanel
      title="Payouts by year" measure={MEASURE.dividends} lead note={note}
      choices={[{ key: 'for', label: 'Basis', options: sizes }]}
      views={Object.fromEntries(sizes.map(({ key, columns }) => [key, (
        <Fragment key={key}>
          {lead ? <LeadStat value={formatInstrumentValue(lead.share, unit)} context={`a share in ${lead.year}`} /> : null}
          <Columns ariaLabel="Payouts by year" itemName="Year" unit={unit} series={series} items={columns} totalLabel="Total" height={BY_YEAR} history />
        </Fragment>
      )]))}
    />
  )
}
