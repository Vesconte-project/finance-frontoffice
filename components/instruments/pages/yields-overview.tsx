import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import { RATE } from '@/components/instruments/bonds/looks'
import type { Ranking } from '@/components/instruments/blocks/yield-tabs'
import SourceLines from '@/components/instruments/SourceLines'
import { ChangesBlock, CountriesBlock, DailyBlock, FallsBlock, GapBlock, InterestBlock, MonthActions, MonthEvents, PositionsChapter, RelatedBonds, ReturnsBlock, StudyChapter } from '@/components/instruments/tabs/yields'
import { hasNone, ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, type BuiltTab } from '@/lib/instruments/being-built'
import { placeOf } from '@/lib/instruments/country-places'
import { yieldsByCountry } from '@/lib/instruments/country-source'
import { inHand, instrumentAuctions, instrumentEvents } from '@/lib/instruments/events-source'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import type { YieldStudy, YieldTab } from '@/lib/instruments/rates'
import { curveNow, yieldStudy } from '@/lib/instruments/rates-source'
import { WITH_AUCTIONS } from '@/lib/instruments/shares-and-bonds'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import type { BondsRelated, GapCountries, YieldGaps } from '@/lib/instruments/yield-gap'
import { bondsRelated, gapAnswer } from '@/lib/instruments/yield-gap-source'

/** What the answer about the whole curve has for the tab of the curve alone. */
const SHAPE = ['Bond price change', 'Break-even yield rise', 'Implied 1-year rates']

/** The yields of ten years by country stand across the page, over the gap to another one. Until the backend has them their place keeps its half. */
const ACROSS: BuiltTab = { ...BEING_BUILT.yields.overview, chapters: BEING_BUILT.yields.overview.chapters.map((chapter) => ('id' in chapter && chapter.id === 'countries' ? { ...chapter, place: 'column' } : chapter)) }
const rankingOf = (id: string): Promise<Answer<Ranking | null>> => yieldsByCountry(id).then((came) => (came.state === 'ready' && came.data ? yieldStudy(id, null).then((own) => ready({ ...came.data!, twice: own.state === 'ready' && own.data.twice })) : came as Answer<null>))

/** The country a gap opens on, where the page's own curve has nothing beside it: the bonds that others are most read against. */
const OPENS_ON = ['germany', 'united-states']
/** The countries that the page's own can be read against, from the ranking. `related` says whether the backend compares countries at all. */
async function countriesOf(ranking: Promise<Answer<Ranking | null>>, related: Promise<Answer<BondsRelated | null>>): Promise<GapCountries> {
  const [ranked, near] = await Promise.all([ranking, related])
  const { rows = [], own: slug = null } = (ranked.state === 'ready' && ranked.data) || {}, row = rows.find(({ key }) => key === slug)
  const others = row && !hasNone(near) ? rows.filter(({ key }) => key !== row.key).map(({ key, name }) => ({ key, name })).sort((one, other) => one.name.localeCompare(other.name)) : []
  return { own: row && others.length ? { key: row.key, name: placeOf(row.key)?.short ?? row.name } : null, others }
}
/**
 * What the page's yield can be taken against: the euro area's on its own curve, which waits for nothing else, and each country of
 * the ranking. Null for bonds that are of no one country and have no such curve.
 */
async function gapsOf(study: Promise<Answer<YieldStudy>>, ranking: Promise<Answer<Ranking | null>>, related: Promise<Answer<BondsRelated | null>>): Promise<Answer<YieldGaps | null>> {
  // How long they may take is counted from the start, so the study is never held back for them.
  const coming = countriesOf(ranking, related), soon = inHand(coming), came = await study
  if (came.state !== 'ready') return came
  const { gap: area } = came.data
  if (area) return ready({ area, countries: await soon ?? coming, opens: null })
  const ranked = await ranking
  if (ranked.state !== 'ready') return ranked
  const countries = await coming, { own, others } = countries
  if (!own) return ready(null)
  const key = OPENS_ON.find((one) => others.some((other) => other.key === one)) ?? others[0].key
  return ready({ area, countries, opens: { key, came: await gapAnswer(`country:${own.key}`, `country:${key}`) } })
}

export default async function YieldsOverview({ id, name, page, line, own, known, twice }: YieldTab & { /** Whether its yields are counted as paying twice a year, as far as it is known. */ twice: boolean }) {
  const study = yieldStudy(id, own), said = { name, page }, at = { ...said, first: study }, now = curveNow(id), events = instrumentEvents(id, known), held = positionsOf(id, own === null ? undefined : `positions_${line}`)
  const times = timesOf('yields', id, own), ranking = rankingOf(id), related = bondsRelated(id), gaps = gapsOf(study, ranking, related)
  // Those of the months that the daily chart has, and what is due. Without a chart they are asked for as the other events are, from no day on.
  const sold = WITH_AUCTIONS[id] ? study.then((came) => instrumentAuctions(id, came.state === 'ready' && came.data.months.length ? `${came.data.months[0].key}-01` : null)) : null
  const [ranked, near, gap, dated, here, timesHere] = await Promise.all([inHand(ranking), inHand(related), inHand(gaps), sold && inHand(events), sold && inHand(sold), inHand(times)]), auctions = here ?? sold ?? ready(null), listed = !hasNone(ranked)
  return (
    <BeingBuiltTab
      tab={listed ? ACROSS : BEING_BUILT.yields.overview} name={name}
      real={{
        study: { whole: (waiting) => <StudyChapter {...said} study={study} line={line} auctions={auctions} waiting={waiting} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="long" {...at} chosen={own !== null} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock usual="long" {...at} chosen={own !== null} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
        pay: { measure: RATE, blocks: {
          'Interest by maturity': (waiting) => <InterestBlock {...at} now={now} line={line} waiting={waiting} />,
          'Change in yields': () => <ChangesBlock {...at} now={now} line={line} />,
        } },
        countries: { measure: RATE, blocks: {
          ...(listed ? { '10-year, by country': (waiting) => <CountriesBlock {...at} ranking={ranked ?? ranking} twice={twice} waiting={waiting} /> } : {}),
          'Gap between countries': (waiting) => <GapBlock {...at} gaps={gap ?? gaps} line={line} waiting={waiting} />,
        } },
        month: { measure: RATE, actions: <MonthActions {...at} study={study} />, blocks: { '10-year yield, daily change': (waiting) => <DailyBlock {...at} study={study} line={line} auctions={auctions} short={sold !== null} waiting={waiting} />, Events: (waiting) => <MonthEvents {...at} study={study} events={events} here={dated} auctions={auctions} waiting={waiting} /> } },
        positions: { whole: () => <PositionsChapter {...at} long={longWords('yields', id, name)} positions={held} /> },
        related: { whole: (_, waiting) => <RelatedBonds {...at} related={near ?? related} waiting={waiting} /> },
      }}
      foot={<SourceLines answers={[study, times, now, events, ...(sold ? [sold] : []), held, ranking, related]} elsewhere={SHAPE}>Changes are worked out from the published yields.</SourceLines>}
    />
  )
}
