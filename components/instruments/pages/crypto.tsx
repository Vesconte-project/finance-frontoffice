import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage } from '@/components/instruments/pages/market'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { LinksBlock, MovesBlock, PortfolioBlock, YearsBlock } from '@/components/instruments/pages/crypto-tabs'
import { RelatedChapter } from '@/components/instruments/pages/market-related'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { coinLinks, coinMoney, coinPortfolio, coinYears, dailyMoves, findMarket, marketRelated, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'

/** A coin, in the reader's money. Its funds wait until the backend says which hold it. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('crypto', slug)
  if (!found) return findBeingBuilt('crypto', slug)
  const { id } = found, codes = await coinMoney(), inMoney = (money: string | undefined) => ({ id, kind: 'crypto', money: money ?? OWN_MONEY } as const)
  return marketPage('crypto', slug, found, {
    choices: [{ param: 'currency', own: OWN_MONEY, note: 'Daily price', ...(codes ? { codes } : {}) }],
    read: ({ currency }) => marketStudy(inMoney(currency)),
    tabs: BEING_BUILT.crypto,
    overview: ({ name, asked: { currency }, page, study }) => {
      const at = { name, page, first: study }, money = currency ?? OWN_MONEY, held = positionsOf(id), years = coinYears(id, money), links = coinLinks(id, money), portfolio = coinPortfolio(id, money), moves = dailyMoves(id), related = marketRelated(inMoney(currency))
      return {
        real: {
          study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Price" study={study} range="5Y" money={money} waiting={waiting} /> },
          slice: { measure: MEASURES.dividends, blocks: { 'Portfolio with {name}': (waiting) => <PortfolioBlock {...at} portfolio={portfolio} waiting={waiting} /> } },
          entry: { measure: MEASURES.revenue, blocks: { 'Returns by holding period': () => <YearsBlock {...at} years={years} /> } },
          others: { blocks: { Correlation: (waiting) => <LinksBlock {...at} links={links} waiting={waiting} />, 'Usual daily move': () => <MovesBlock {...at} moves={moves} /> } },
          positions: { whole: () => <PositionsChapter {...at} long={longWords('crypto', id, name)} positions={held} /> },
          related: { whole: () => <RelatedChapter {...at} label="Related coins" related={related} /> },
        },
        foot: <SourceLines answers={[study, portfolio, years, links, moves, held, related]} />,
      }
    },
  })
}

const source: InstrumentSource = { kind: 'crypto', find }
export default source
