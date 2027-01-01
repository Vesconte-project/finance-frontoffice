import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { FallsBlock, LinksBlock, MovesBlock, PortfolioBlock, PositionsChapter, RelatedChapter, ReturnsBlock, StudyChapter, YearsBlock } from '@/components/instruments/tabs/crypto'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import type { MarketOverview } from '@/lib/instruments/market-page'
import { coinLinks, coinPortfolio, coinYears, dailyMoves, marketRelated, OWN_MONEY } from '@/lib/instruments/market-source'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { FALLS_TITLE, RETURNS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

export default async function CryptoOverview({ id, name, page, study, asked: { currency: money = OWN_MONEY } }: MarketOverview) {
  const at = { name, page, first: study }, held = positionsOf(id), years = coinYears(id, money), links = coinLinks(id, money), portfolio = coinPortfolio(id, money), moves = dailyMoves(id), related = marketRelated({ id, kind: 'crypto', money }), times = timesOf('crypto', id), timesHere = await inHand(times)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.crypto.overview} name={name}
      real={{
        study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Price" study={study} money={money} waiting={waiting} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="coin" {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [RETURNS_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
        slice: { measure: MEASURES.dividends, blocks: { 'Portfolio with {name}': (waiting) => <PortfolioBlock {...at} portfolio={portfolio} waiting={waiting} /> } },
        entry: { measure: MEASURES.revenue, blocks: { 'Returns by holding period': () => <YearsBlock {...at} years={years} /> } },
        others: { blocks: { Correlation: (waiting) => <LinksBlock {...at} of="coin" links={links} waiting={waiting} />, 'Usual daily move': () => <MovesBlock {...at} moves={moves} /> } },
        positions: { whole: () => <PositionsChapter {...at} long={longWords('crypto', id, name)} positions={held} /> },
        related: { whole: () => <RelatedChapter {...at} label="Related coins" related={related} /> },
      }}
      foot={<SourceLines answers={[study, times, portfolio, years, links, moves, held, related]} />}
    />
  )
}
