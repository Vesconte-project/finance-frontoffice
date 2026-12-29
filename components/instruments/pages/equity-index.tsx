import { findBeingBuilt, type RealBlock } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { DueEvents } from '@/components/instruments/pages/events'
import { marketPage, type DrawnTab } from '@/components/instruments/pages/market'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { LateLevels, LevelsBlock, OfShares, WorldBlock } from '@/components/instruments/pages/index-tabs'
import { RelatedChapter } from '@/components/instruments/pages/market-related'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { ReturnPartsBlock } from '@/components/instruments/pages/return-parts'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, INDEX_IN_POINTS, withoutChapters } from '@/lib/instruments/being-built'
import { isUndated } from '@/lib/instruments/events'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { findMarket, marketRelated, marketStudy, OWN_MONEY, worldMarkets } from '@/lib/instruments/market-source'
import { dividendsChoice, type WorldMarkets } from '@/lib/instruments/markets'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { isPartless, partsOfIndex } from '@/lib/instruments/return-parts'
import { viewDefault, viewValue, type TabChoices } from '@/lib/view-params'

/**
 * An index of shares, or one in points that is no price of shares: that one has its level and no more, and none of its places waits.
 * When the figures come after the band, the page is laid out as that of an index of shares until the answer says which it is,
 * and the line of the address is asked for once the answer says that it has one.
 */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('index', slug)
  if (!found) return findBeingBuilt('index', slug)
  const { id, study } = found, at = { id, kind: 'index', money: OWN_MONEY } as const, unread = !study, first = marketStudy(at)
  const waits: RealBlock = (waiting) => <OfShares study={first}>{waiting}</OfShares>
  const lineAsked = (line: string | undefined) => first.then((came) => {
    const choice = came.state === 'ready' ? dividendsChoice(came.data.lines) : null, own = choice && viewValue(choice, line)
    return choice && own && own !== viewDefault(choice) ? marketStudy({ ...at, line: own }) : came
  })
  const choice = study && dividendsChoice(study.lines)
  const page = marketPage('index', slug, found, {
    choices: choice ? [choice] : [],
    open: unread ? ['figure'] : [],
    read: ({ figure }) => (unread ? lineAsked(figure) : marketStudy({ ...at, ...(figure ? { line: figure } : {}) })),
    tabs: study && !study.shares ? { overview: INDEX_IN_POINTS } : BEING_BUILT.index,
    overview: async ({ name, page, asked, study: answer }): Promise<DrawnTab> => {
      const here = { name, page, first: answer }
      if (study && !study.shares) return {
        real: { study: { whole: () => <StudyChapter name={name} page={page} label="Level" study={answer} range="5Y" bare /> }, levels: { blocks: { 'Days at each level': () => <LevelsBlock {...here} study={answer} /> } } },
        foot: <SourceLines answers={[answer]} />,
      }
      // An index offers no past day to be read on.
      const events = instrumentEvents(id, null, 'due'), world = worldMarkets(), related = marketRelated(at), held = positionsOf(id)
      // No report is followed where it is from: none will ever be due.
      const parts = answer.then(partsOfIndex), [dated, partsHere] = await Promise.all([inHand(events), inHand(parts)]), undated = isUndated(dated), partless = isPartless(partsHere)
      return {
        tab: withoutChapters(BEING_BUILT.index.overview, [...(undated ? ['due'] : []), ...(partless ? ['moved'] : [])]),
        real: {
          study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Growth" study={answer} range="5Y" waiting={waiting} /> },
          ...(partless ? {} : { moved: { blocks: { 'Return breakdown': (waiting: React.ReactNode) => <OfShares study={first}><ReturnPartsBlock {...here} title="Return breakdown" answer={parts} here={partsHere} rate={false} waiting={waiting} /></OfShares> } } }),
          beside: { blocks: { 'World markets': () => <OfShares study={answer}><WorldBlock {...here} id={id} line={asked.figure ?? 'level'} world={world} /></OfShares> } },
          ...(undated ? {} : { due: { blocks: { 'Events, next four weeks': (waiting: React.ReactNode) => <OfShares study={first}><DueEvents {...here} events={events} here={dated} waiting={waiting} /></OfShares> } } }),
          positions: { whole: () => <PositionsChapter {...here} long={longWords('index', id, name)} positions={held} /> },
          related: { whole: () => <RelatedChapter {...here} label="Related indexes" related={related} /> },
          ...(unread ? { map: { blocks: { 'Members by size': waits } } } : {}),
        },
        foot: <>{unread ? <LateLevels {...here} study={answer} /> : null}<SourceLines answers={[answer, first.then<Answer<WorldMarkets | null>>((came) => (came.state === 'ready' && !came.data.shares ? { state: 'ready', data: null } : world)), ...(undated ? [] : [events]), held, related]} /></>,
      }
    },
  })
  return unread ? {
    ...page,
    awaited: { overview: [{ param: 'figure', label: 'Dividends', options: [{ value: '', label: 'Without dividends' }] }] },
    unsure: { members: first.then((came) => came.state !== 'ready' || came.data.shares) },
    later: first.then((came): TabChoices => { const choice = came.state === 'ready' ? dividendsChoice(came.data.lines) : null; return choice ? { overview: [choice] } : {} }),
  } : page
}

const source: InstrumentSource = { kind: 'index', find }
export default source
