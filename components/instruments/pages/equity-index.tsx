import { findBeingBuilt, type RealBlock, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage } from '@/components/instruments/pages/market'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { LateLevels, LevelsBlock, OfShares, RelatedChapter, StudyChapter, WorldBlock } from '@/components/instruments/pages/market-tabs'
import { BEING_BUILT, INDEX_IN_POINTS } from '@/lib/instruments/being-built'
import { findMarket, marketRelated, marketStudy, OWN_MONEY, worldMarkets } from '@/lib/instruments/market-source'
import { dividendsChoice } from '@/lib/instruments/markets'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import type { TabChoices } from '@/lib/view-params'

/**
 * An index of shares, or one in points that is no price of shares: that one has its level and no more, and none of its places waits.
 * When the figures come after the band, the page is laid out as that of an index of shares until the answer says which it is.
 */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('index', slug)
  if (!found) return findBeingBuilt('index', slug)
  const { id, study } = found, at = { id, kind: 'index', money: OWN_MONEY } as const, late = !study, first = marketStudy(at)
  const waits: RealBlock = (waiting) => <OfShares study={first}>{waiting}</OfShares>
  const choice = study && dividendsChoice(study.lines)
  const page = marketPage('index', slug, found, {
    choices: choice ? [choice] : [], unlisted: late ? ['figure'] : [],
    read: ({ figure }) => marketStudy({ ...at, ...(figure ? { line: figure } : {}) }),
    tabs: study && !study.shares ? { overview: INDEX_IN_POINTS } : BEING_BUILT.index,
    overview: ({ name, page, study: answer }): { real: RealBlocks; foot: React.ReactNode } => {
      const here = { name, page, first: answer }
      if (study && !study.shares) return {
        real: { study: { whole: () => <StudyChapter name={name} page={page} label="Level" study={answer} range="5Y" bare /> }, levels: { blocks: { 'Days at each level': () => <LevelsBlock {...here} study={answer} /> } } },
        foot: <SourceLines answers={[answer]} />,
      }
      const world = worldMarkets(), related = marketRelated(at), held = positionsOf(id)
      return {
        real: {
          study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Growth" study={answer} range="5Y" waiting={waiting} /> },
          beside: { blocks: { 'World markets': () => <OfShares study={answer}><WorldBlock {...here} id={id} world={world} /></OfShares> } },
          positions: { whole: () => <PositionsChapter {...here} long={longWords('index', id, name)} positions={held} /> },
          related: { whole: () => <RelatedChapter {...here} label="Related indexes" related={related} /> },
          ...(late ? { moved: { blocks: { 'Return breakdown': waits } }, map: { blocks: { 'Members by size': waits } }, due: { blocks: { 'Events, next four weeks': waits } } } : {}),
        },
        foot: <>{late ? <LateLevels {...here} study={answer} /> : null}<SourceLines answers={[answer, world, held, related]} /></>,
      }
    },
  })
  return late ? {
    ...page,
    unsure: { members: first.then((came) => came.state !== 'ready' || came.data.shares) },
    later: first.then((came): TabChoices => { const choice = came.state === 'ready' ? dividendsChoice(came.data.lines) : null; return choice ? { overview: [choice] } : {} }),
  } : page
}

const source: InstrumentSource = { kind: 'index', find }
export default source
