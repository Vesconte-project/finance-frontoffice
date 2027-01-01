import SourceLines from '@/components/instruments/SourceLines'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import BeingBuilt from '@/components/ui/BeingBuilt'
import type { Times } from '@/lib/instruments/times'
import { Suspense, use } from 'react'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import CostAndSize from '@/components/instruments/fund/CostAndSize'
import HoldingsMap from '@/components/instruments/fund/HoldingsMap'
import StatePrompt from '@/components/ui/StatePrompt'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import type { Answer } from '@/lib/instruments/answer'
import type { FundMap, FundMapSoon, FundOverview, RelatedFunds } from '@/lib/instruments/fund'
import { chapter, type From } from '@/components/instruments/pages/fund-chapter'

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
