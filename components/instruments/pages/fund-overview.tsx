import SourceLines from '@/components/instruments/SourceLines'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import BeingBuilt from '@/components/ui/BeingBuilt'
import type { Times } from '@/lib/instruments/times'
import { Suspense, use } from 'react'
import Answered from '@/components/instruments/Answered'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import CostAndSize from '@/components/instruments/fund/CostAndSize'
import AboutFund from '@/components/instruments/fund/AboutFund'
import FundBarsRead from '@/components/instruments/fund/FundBars'
import { EventsAndFilings, OnTheAtlas, PriceToEarnings } from '@/components/instruments/fund/FundParts'
import { FundGrowth, Technicals } from '@/components/instruments/fund/FundPrices'
import HoldingsMap from '@/components/instruments/fund/HoldingsMap'
import StatePrompt from '@/components/ui/StatePrompt'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import type { Answer } from '@/lib/instruments/answer'
import type { FundMap, FundMapSoon, FundOverview, RelatedFunds } from '@/lib/instruments/fund'
import type { FundAbout } from '@/lib/instruments/fund-about'
import { chapter, type From } from '@/components/instruments/pages/fund-chapter'

export function Overview({ code, page, currency, study, times, timesHere, inside, about, related }: From & { /** The label of the money it trades in. */ currency: string | null; about: Promise<Answer<FundAbout>>; times: Promise<Answer<Times | null>>; /** The same, when it was here as the page was laid out. */ timesHere: Answer<Times | null> | null; study: Promise<Answer<FundOverview>>; /** Null for a fund whose list is not held. */ inside: Promise<Answer<FundMapSoon | null>>; related: Promise<Answer<RelatedFunds | null>> }) {
  const growth = { id: 'study', label: 'Growth' }, fund = { id: 'fund', label: 'About the fund' }, map = { id: 'inside', label: 'Holdings', measure: MEASURE.dividends }, both = { name: code, page, first: study, limit: 'company', times, here: timesHere } as const
  return (
    <FundBarsRead code={code}>
    <InstrumentPage foot={<SourceLines answers={[times]} />} lead={(
      <Answered answer={study} name={code} ticker={code} page={page} minHeight="30rem" around={chapter(growth)}>
        {(data) => (data.study
          ? <FundGrowth code={code} page={page} currency={currency} label={growth.label} view={data.study} context={data.context} />
          : <ResearchChapter {...growth}><InstrumentPanel><StatePrompt id="company.prices.empty" params={{ ticker: code }} actions={() => null} /></InstrumentPanel></ResearchChapter>)}
      </Answered>
    )}>
      <Answered answer={about} name={fund.label} ticker={code} page={page} first={study} minHeight="16rem" around={chapter(fund)}>
        {(data) => <AboutFund {...fund} about={data} />}
      </Answered>
      <PriceToEarnings code={code} page={page} />
      <FallsBlock {...both} chapter="falls" waiting={<BeingBuilt height={240}>Each large fall of shares, and what the fund did from the same high to the same low.</BeingBuilt>} />
      <ReturnsBlock {...both} chapter="returns" waiting={<BeingBuilt height={280}>The return of the fund after inflation: in recent years, since the first one and in years of high inflation.</BeingBuilt>} />
      <Technicals code={code} page={page} currency={currency} />
      <Answered answer={inside} name={map.label} ticker={code} page={page} first={study} minHeight="26rem" around={chapter(map)}>
        {(held) => (
          <ResearchChapter {...map}>
            {!held ? <BeingBuilt height={320}>The fund’s holdings, each as large as its part of the fund.</BeingBuilt> : held.next ? <Suspense fallback={<HoldingsMap map={held.map} />}><NextMap next={held.next} /></Suspense> : <HoldingsMap map={held.map} />}
          </ResearchChapter>
        )}
      </Answered>
      <Answered answer={related} name="Cost and size" ticker={code} page={page} first={related} around={() => null}>
        {(data) => (data?.cost ? <ResearchChapter id="cost" label={data.cost.name} measure={MEASURE.revenue}><CostAndSize {...data.cost} /></ResearchChapter> : null)}
      </Answered>
      <Answered answer={related} name="Related funds" ticker={code} page={page} first={study} minHeight="30rem" around={chapter({ id: 'related', label: 'Related funds' })}>
        {(data) => (data?.connections.length ? <Related label="Related funds" name={code} line={data.lastYear} connections={data.connections} note={data.held > data.connections.length ? `The ${data.connections.length} closest of ${data.held}` : undefined} /> : null)}
      </Answered>
      <OnTheAtlas code={code} page={page} />
      <EventsAndFilings code={code} page={page} />
    </InstrumentPage>
    </FundBarsRead>
  )
}

const NextMap = ({ next }: { next: Promise<FundMap> }) => <HoldingsMap map={use(next)} />
