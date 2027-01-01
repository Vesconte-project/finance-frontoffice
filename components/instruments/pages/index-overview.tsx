import type { ComponentProps, ReactNode } from 'react'
import { BeingBuiltTab, Place } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { DueEvents, FallsBlock, InPoints, LateLevels, LevelsBlock, LinksBlock, OfShares, PositionsChapter, RelatedChapter, ReturnPartsBlock, ReturnsBlock, SizeBlock, StudyChapter, WorldBlock } from '@/components/instruments/tabs/index'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, INDEX_IN_POINTS, withoutChapters } from '@/lib/instruments/being-built'
import { isUndated } from '@/lib/instruments/events'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import type { MarketOverview } from '@/lib/instruments/market-page'
import { indexLinks, marketRelated, OWN_MONEY, worldMarkets } from '@/lib/instruments/market-source'
import { levelSays, type MarketStudy } from '@/lib/instruments/markets'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { isPartless, partsOfIndex } from '@/lib/instruments/return-parts'
import { CHANGES_TITLE, FALLS_TITLE, RETURNS_TITLE, type Times } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

/** Whether the index is in points by its falls and changes, as `levelSays` by its level. */
const timesSay = (came: Answer<Times | null> | null) => (came?.state === 'ready' && came.data?.periods.measure ? came.data.periods.measure === 'points' : null)
/** The first of the two that can tell. An index that neither can tell of is taken for one of shares. */
const firstToTell = async (...said: [Promise<boolean | null>, Promise<boolean | null>]) => (await Promise.race(said)) ?? (await said[0]) ?? (await said[1]) ?? false

type Props = MarketOverview & {
  /** The holdings of a fund that follows it, by size. */
  map: ComponentProps<typeof SizeBlock>['answer']
  /** Its own first figures, when they came too late for the band: what kind of index it is hangs on them. */
  first: Promise<Answer<MarketStudy>> | null
  /** It is known to be in points. */
  inPoints: boolean
}

export default async function IndexOverview(props: Props) { return props.inPoints ? ofPoints(props) : ofShares(props) }

async function ofPoints({ id, name, page, study }: Props) {
  const at = { name, page, first: study }, times = timesOf('index', id), timesHere = await inHand(times)
  return (
    <BeingBuiltTab
      tab={INDEX_IN_POINTS} name={name}
      real={{
        study: { whole: () => <StudyChapter name={name} page={page} label="Level" study={study} points /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
        levels: { blocks: { 'Days at each level': () => <LevelsBlock {...at} study={study} /> } },
      }}
      foot={<SourceLines answers={[study, times]} />}
    />
  )
}

async function ofShares({ id, name, page, asked, study, map, first }: Props) {
  const at = { name, page, first: study }, times = timesOf('index', id)
  // An index offers no past day to be read on.
  const events = instrumentEvents(id, null, 'due'), world = worldMarkets(), related = marketRelated({ id, kind: 'index', money: OWN_MONEY }), links = indexLinks(id), held = positionsOf(id)
  // No report is followed where it is from: none will ever be due.
  const parts = study.then(partsOfIndex), [dated, partsHere, mapHere, timesHere] = await Promise.all([inHand(events), inHand(parts), inHand(map), inHand(times)]), undated = isUndated(dated), partless = isPartless(partsHere)
  // What of it is on the page, and by what name, hangs on this alone.
  const points = first !== null && (timesSay(timesHere) ?? firstToTell(first.then(levelSays), times.then(timesSay)))
  // Of an index in points none of these is on the page, nor who published it.
  const ifShares = <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T | null>> => (typeof points === 'boolean' ? answer : points.then((known) => (known ? { state: 'ready', data: null } : answer)))
  const inPoints = (chapter: string, waiting: ReactNode) => <InPoints known={points} shares={waiting} points={<Place panel={INDEX_IN_POINTS.chapters.flat().find(({ id }) => id === chapter)!.panels[0]} name={name} title={false} />} />
  return (
    <BeingBuiltTab
      tab={withoutChapters(BEING_BUILT.index.overview, [...(undated ? ['due'] : []), ...(partless ? ['moved'] : [])])} name={name}
      real={{
        study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Growth" study={study} waiting={waiting} points={points} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="index" {...at} times={times} here={timesHere} waiting={inPoints('falls', waiting)} /> } },
        returns: {
          heading: <InPoints known={points} shares={RETURNS_TITLE} points={CHANGES_TITLE} />,
          blocks: { [RETURNS_TITLE]: (waiting) => {
            const drawn = (title: string) => <ReturnsBlock usual="index" {...at} times={times} here={timesHere} title={title} waiting={inPoints('returns', waiting)} />
            return <InPoints known={points} shares={drawn(RETURNS_TITLE)} points={drawn(CHANGES_TITLE)} />
          } },
        },
        ...(partless ? {} : { moved: { blocks: { 'Return breakdown': (waiting: ReactNode) => <OfShares points={points}><ReturnPartsBlock {...at} title="Return breakdown" answer={parts} here={partsHere} rate={false} waiting={waiting} /></OfShares> } } }),
        map: { blocks: { 'Fund holdings by size': (waiting) => <OfShares points={points}><SizeBlock {...at} answer={map} here={mapHere} waiting={waiting} /></OfShares> } },
        beside: { blocks: { 'World markets': () => <OfShares points={points}><WorldBlock {...at} id={id} line={asked.figure ?? 'level'} world={world} /></OfShares> } },
        ...(undated ? {} : { due: { blocks: { 'Events, next four weeks': (waiting: ReactNode) => <OfShares points={points}><DueEvents {...at} events={events} here={dated} waiting={waiting} /></OfShares> } } }),
        'moved-with': { blocks: { Correlation: (waiting) => <OfShares points={points}><LinksBlock {...at} of="index" links={links} waiting={waiting} /></OfShares> } },
        positions: { whole: () => <OfShares points={points}><PositionsChapter {...at} long={longWords('index', id, name)} positions={held} /></OfShares> },
        related: { whole: () => <OfShares points={points}><RelatedChapter {...at} label="Related indexes" related={related} /></OfShares> },
      }}
      foot={<>{first ? <LateLevels {...at} study={study} /> : null}<SourceLines answers={[study, times, ...(points === true ? [] : [ifShares(world), ...(undated ? [] : [ifShares(events)]), ifShares(links), ifShares(held), ifShares(related)])]} /></>}
    />
  )
}
