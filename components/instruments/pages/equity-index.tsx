import { findBeingBuilt, Place } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { LinksBlock } from '@/components/instruments/pages/correlation'
import { DueEvents } from '@/components/instruments/pages/events'
import { marketPage, type DrawnTab, type OtherTab } from '@/components/instruments/pages/market'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { AllBlock, ChangesBlock, ConcentrationBlock, PastBlock, SizeBlock } from '@/components/instruments/pages/index-holdings'
import { InPoints, LateLevels, LevelsBlock, OfShares, WorldBlock } from '@/components/instruments/pages/index-tabs'
import { RelatedChapter } from '@/components/instruments/pages/market-related'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { ReturnPartsBlock } from '@/components/instruments/pages/return-parts'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { mapAnswer, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, INDEX_IN_POINTS, withoutChapters } from '@/lib/instruments/being-built'
import { isUndated } from '@/lib/instruments/events'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { fundChanges, fundMembers, fundThrough } from '@/lib/instruments/fund-source'
import { findMarket, indexLinks, marketRelated, marketStudy, OWN_MONEY, worldMarkets } from '@/lib/instruments/market-source'
import { dividendsChoice } from '@/lib/instruments/markets'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { isPartless, partsOfIndex } from '@/lib/instruments/return-parts'
import { CHANGES_TITLE, FALLS_TITLE, RETURNS_TITLE, type Times } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import { viewDefault, viewValue, type TabChoices } from '@/lib/view-params'

/**
 * The tab of what a fund that follows the index holds. All of it stands on the fund's lists, so it is drawn when they are here,
 * whole; only the one that reads a second list can come after it, in the room it keeps.
 */
const holdingsTab: OtherTab = async ({ id, name, page }) => {
  const changes = fundChanges(id), first = fundThrough(id), [through, members] = await Promise.all([first, fundMembers(id)]), here = await inHand(changes)
  const at = { name, page }, later = { ...at, first }
  return {
    real: {
      lead: { blocks: { 'Fund holdings over time': (waiting) => <PastBlock {...at} answer={through} waiting={waiting} /> } },
      concentration: { blocks: { 'Fund concentration': (waiting) => <ConcentrationBlock {...later} answer={through} waiting={waiting} /> } },
      all: { blocks: { 'All fund holdings': (waiting) => <AllBlock {...later} alone={through.state !== 'ready' || !through.data} answer={mapAnswer(members, (came) => came && came.holdings)} waiting={waiting} /> } },
      changes: { blocks: { 'Fund holding changes': (waiting) => <ChangesBlock {...later} answer={changes} here={here} waiting={waiting} /> } },
    },
    foot: null,
  }
}

const isInPoints = (came: Answer<{ shares: boolean }>) => came.state === 'ready' && !came.data.shares

/**
 * An index of shares, or one in points that is no price of shares: that one has its level, the falls of shares beside it and its own changes, and none of an index of shares.
 * When the figures come after the band, the page is laid out as that of an index of shares until the answer says which it is,
 * and the line of the address is asked for once the answer says that it has one.
 */
async function find(slug: string): Promise<InstrumentContent | null> {
  // Asked for beside the first figures, so that the block of an index without a list seldom comes after the page.
  const map = fundMembers(`index:${slug}`).then((came) => mapAnswer(came, (members) => members && members.map))
  const found = await findMarket('index', slug)
  if (!found) return findBeingBuilt('index', slug)
  const { id, study } = found, at = { id, kind: 'index', money: OWN_MONEY } as const, unread = !study, first = marketStudy(at)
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
    others: { members: holdingsTab },
    overview: async ({ name, page, asked, study: answer }): Promise<DrawnTab> => {
      const here = { name, page, first: answer }, times = timesOf('index', id), timesSoon = inHand(times)
      if (study && !study.shares) {
        const timesHere = await timesSoon
        return {
          real: {
            study: { whole: () => <StudyChapter name={name} page={page} label="Level" study={answer} bare /> },
            falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock {...here} times={times} here={timesHere} waiting={waiting} /> } },
            returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock {...here} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
            levels: { blocks: { 'Days at each level': () => <LevelsBlock {...here} study={answer} /> } },
          },
          foot: <SourceLines answers={[answer, times]} />,
        }
      }
      // An index offers no past day to be read on.
      const events = instrumentEvents(id, null, 'due'), world = worldMarkets(), related = marketRelated(at), links = indexLinks(id), held = positionsOf(id)
      // Of an index that turns out to be in points none of it is on the page, nor who published it.
      const ofShares = <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T | null>> => first.then((came) => (isInPoints(came) ? { state: 'ready', data: null } : answer))
      // No report is followed where it is from: none will ever be due.
      const parts = answer.then(partsOfIndex), [dated, partsHere, mapHere, timesHere] = await Promise.all([inHand(events), inHand(parts), inHand(map), timesSoon]), undated = isUndated(dated), partless = isPartless(partsHere)
      // Its falls and its changes keep their places, and say what they are of one in points: whichever of the two answers comes first tells.
      const counted = (came: Answer<Times | null> | null) => (came?.state === 'ready' && came.data?.periods.measure ? came.data.periods.measure === 'points' : null)
      const points = unread && (counted(timesHere) ?? Promise.race([first.then(isInPoints), times.then((came) => counted(came) ?? first.then(isInPoints))]))
      const inPoints = (chapter: string, waiting: React.ReactNode) => <InPoints known={points} shares={waiting} points={<Place panel={INDEX_IN_POINTS.chapters.flat().find(({ id }) => id === chapter)!.panels[0]} name={name} title={false} />} />
      return {
        tab: withoutChapters(BEING_BUILT.index.overview, [...(undated ? ['due'] : []), ...(partless ? ['moved'] : [])]),
        real: {
          // Its main chart too, as soon as either answer tells: else the page would move a second time, when the level comes.
          study: { whole: (waiting) => <InPoints known={points} shares={<StudyChapter name={name} page={page} label="Growth" study={answer} waiting={waiting} />} points={<StudyChapter name={name} page={page} label="Level" study={answer} bare />} /> },
          falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="index" {...here} times={times} here={timesHere} waiting={inPoints('falls', waiting)} /> } },
          returns: {
            heading: <InPoints known={points} shares={RETURNS_TITLE} points={CHANGES_TITLE} />,
            blocks: { [RETURNS_TITLE]: (waiting) => {
              const drawn = (title: string) => <ReturnsBlock usual="index" {...here} times={times} here={timesHere} title={title} waiting={inPoints('returns', waiting)} />
              return <InPoints known={points} shares={drawn(RETURNS_TITLE)} points={drawn(CHANGES_TITLE)} />
            } },
          },
          ...(partless ? {} : { moved: { blocks: { 'Return breakdown': (waiting: React.ReactNode) => <OfShares study={first}><ReturnPartsBlock {...here} title="Return breakdown" answer={parts} here={partsHere} rate={false} waiting={waiting} /></OfShares> } } }),
          map: { blocks: { 'Fund holdings by size': (waiting) => <OfShares study={first}><SizeBlock {...here} answer={map} here={mapHere} waiting={waiting} /></OfShares> } },
          beside: { blocks: { 'World markets': () => <OfShares study={answer}><WorldBlock {...here} id={id} line={asked.figure ?? 'level'} world={world} /></OfShares> } },
          ...(undated ? {} : { due: { blocks: { 'Events, next four weeks': (waiting: React.ReactNode) => <OfShares study={first}><DueEvents {...here} events={events} here={dated} waiting={waiting} /></OfShares> } } }),
          'moved-with': { blocks: { Correlation: (waiting) => <OfShares study={first}><LinksBlock {...here} of="index" links={links} waiting={waiting} /></OfShares> } },
          positions: { whole: () => <OfShares study={first}><PositionsChapter {...here} long={longWords('index', id, name)} positions={held} /></OfShares> },
          related: { whole: () => <OfShares study={first}><RelatedChapter {...here} label="Related indexes" related={related} /></OfShares> },
        },
        foot: <>{unread ? <LateLevels {...here} study={answer} /> : null}<SourceLines answers={[answer, times, ofShares(world), ...(undated ? [] : [events]), ofShares(links), ofShares(held), ofShares(related)]} /></>,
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
