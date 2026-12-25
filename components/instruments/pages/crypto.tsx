import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage } from '@/components/instruments/pages/market'
import { MovesBlock, YearsBlock } from '@/components/instruments/pages/crypto-tabs'
import { RelatedChapter } from '@/components/instruments/pages/market-related'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { coinYears, coinMoney, dailyMoves, findMarket, marketRelated, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** A coin, in the reader's money. Its funds wait until the backend says which hold it. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('crypto', slug)
  if (!found) return findBeingBuilt('crypto', slug)
  const { id } = found, codes = await coinMoney(), inMoney = (money: string | null) => ({ id, kind: 'crypto', money: money ?? OWN_MONEY } as const)
  return marketPage('crypto', slug, found, {
    choice: { param: 'currency', own: OWN_MONEY, note: 'Daily price', ...(codes ? { codes } : {}) },
    read: (money) => marketStudy(inMoney(money)),
    tabs: BEING_BUILT.crypto,
    overview: ({ name, asked, page, study }) => {
      const at = { name, page, first: study }, money = asked ?? OWN_MONEY, years = coinYears(id, money), moves = dailyMoves(id), related = marketRelated(inMoney(asked))
      return {
        real: {
          study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Price" study={study} range="5Y" money={money} waiting={waiting} /> },
          entry: { measure: MEASURES.revenue, blocks: { 'Returns by holding period': () => <YearsBlock {...at} years={years} /> } },
          others: { blocks: { 'Usual daily move': () => <MovesBlock {...at} moves={moves} /> } },
          related: { whole: () => <RelatedChapter {...at} label="Related coins" related={related} /> },
        },
        foot: <SourceLines answers={[study, years, moves, related]} />,
      }
    },
  })
}

const source: InstrumentSource = { kind: 'crypto', find }
export default source
