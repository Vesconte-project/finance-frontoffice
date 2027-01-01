import type { ReactNode } from 'react'
import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { CompanyReadings, ConnectedBlock, FallsBlock, MarketMapChapter, RecentEvents, RelatedChapter, ReturnPartsBlock, ReturnsBlock, SectorsBlock, StockMarketChapter, StudyChapter } from '@/components/instruments/tabs/country'
import { BEING_BUILT, isChapter, withoutChapters, type BuiltTab } from '@/lib/instruments/being-built'
import type { CountryTab, FigureKey } from '@/lib/instruments/countries'
import { companiesInBrief, countryLatest, countryLinks, countryMarket, countryRelated, countrySectors, countryStudy } from '@/lib/instruments/country-source'
import { isUndated } from '@/lib/instruments/events'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { isPartless, partsOfCountry } from '@/lib/instruments/return-parts'
import { FALLS_TITLE, RETURNS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import { withViewParam } from '@/lib/view-params'

const TAB = BEING_BUILT.country.overview
/** What the readings that are no chart's say while they are still to come. */
const READINGS = TAB.chapters.flat().find(({ id }) => id === 'stock-market')!.aside!.says
/** Where nobody has a figure of an economy, what is drawn from one is not on its way. */
const OF_ECONOMY = ['sectors', 'market-economy']
/** The page of a country that only its market has figures of opens on it, and its economy says after it that nobody has any. */
function marketFirst({ lead, chapters, ...tab }: BuiltTab): BuiltTab {
  const market = chapters.flat().find(({ id }) => id === 'stock-market')
  return market && isChapter(lead) ? { ...tab, lead: market, chapters: [lead, ...chapters.filter((entry) => entry !== market)] } : { ...tab, lead, chapters }
}

type Props = CountryTab & {
  figure: FigureKey
  /** The same, or null for the one the page opens on. */
  other: FigureKey | null
  /** The market in its own money. */
  own: ReturnType<typeof countryMarket>
  /** The figures it is known to have; null while that is not known. */
  lines: readonly FigureKey[] | null
  /** Its page opens on its market. */
  opens: boolean
}

export default async function CountryOverview({ id, name, page: address, known, money, figure, other, own, lines, opens }: Props) {
  const study = countryStudy(id, other), page = withViewParam(withViewParam(address, 'figure', other), 'currency', money), market = money ? countryMarket(id, money) : own, related = countryRelated(id, money), latest = countryLatest(id), sectors = countrySectors(id), links = countryLinks(id), events = instrumentEvents(id, known), firms = companiesInBrief(id, known, money), times = timesOf('country', id), at = { name, page, first: study }
  // One that is here is in the page from the start: sent as a promise, a slow browser draws its waiting room first, and the page moves.
  const [here, firmsHere, marketHere, studyHere, latestHere, sectorsHere, relatedHere, timesHere] = await Promise.all([inHand(events), inHand(firms), inHand(market), inHand(study), inHand(latest), inHand(sectors), inHand(related), inHand(times)])
  // Nothing of it is dated, and nothing will be: there is no place for it.
  const undated = isUndated(here), ofFirms = { ...at, companies: firms, here: firmsHere }, without = lines !== null && !lines.length
  const readings = (card?: ReactNode) => <CompanyReadings {...ofFirms} latest={latest} says={READINGS} card={card} />
  const partsHere = marketHere && partsOfCountry(marketHere), partless = isPartless(partsHere)
  const all = without ? withoutChapters(TAB, OF_ECONOMY) : TAB
  return (
    <BeingBuiltTab
      tab={withoutChapters(without && opens ? marketFirst(all) : all, [...(undated ? ['changed'] : []), ...(partless ? ['sources'] : [])])} name={name}
      real={{
        study: { whole: () => <StudyChapter name={name} page={page} study={studyHere ?? study} first={study} lines={lines} asked={figure} latest={latestHere ?? latest} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="country" {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [RETURNS_TITLE]: (waiting) => <ReturnsBlock usual="country" {...at} times={times} here={timesHere} waiting={waiting} /> } },
        ...(without ? {} : { sectors: { blocks: { 'Output by sector': (waiting: ReactNode) => <SectorsBlock {...at} answer={sectors} here={sectorsHere} waiting={waiting} /> } } }),
        connected: { blocks: { 'Connected to': (waiting) => <ConnectedBlock {...at} links={links} waiting={waiting} /> } },
        'stock-market': { whole: (card, waiting) => <StockMarketChapter {...at} market={market} here={marketHere} readings={readings(card)} more={readings()} waiting={waiting} /> },
        'market-map': { whole: (_, waiting) => <MarketMapChapter {...ofFirms} waiting={waiting} /> },
        ...(partless ? {} : { sources: { blocks: { 'Return by source': (waiting: ReactNode) => <ReturnPartsBlock {...at} title="Return by source" answer={market.then(partsOfCountry)} here={partsHere} rate waiting={waiting} /> } } }),
        ...(undated ? {} : { changed: { blocks: { 'Recent changes': (waiting: ReactNode) => <RecentEvents {...at} events={events} here={here} waiting={waiting} /> } } }),
        related: { whole: (_, waiting) => <RelatedChapter {...at} label="Related countries" related={relatedHere ?? related} waiting={waiting} /> },
      }}
      foot={<SourceLines answers={[study, times, latest, sectors, market, firms, ...(undated ? [] : [events]), related]}>Changes are worked out from the published figures.</SourceLines>}
    />
  )
}
