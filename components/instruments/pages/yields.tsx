import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { GAP, RATE } from '@/components/instruments/bonds/looks'
import { MonthEvents } from '@/components/instruments/pages/events'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { tabOf, type DrawnTab } from '@/components/instruments/pages/market'
import { BreakEvenBlock, ChangesBlock, CorrelationBlock, CountriesBlock, CurveBlock, DailyBlock, FieldActions, FieldBlock, ImpliedBlock, InterestBlock, MaturitiesBlock, MonthActions, PriceBlock, StudyChapter, type Ranking } from '@/components/instruments/pages/yield-tabs'
import { BondFundsBlock } from '@/components/instruments/pages/bond-funds'
import { AboveBondsBlock, HigherYieldsBlock } from '@/components/instruments/pages/above-bonds'
import { ProfitYieldsBlock } from '@/components/instruments/pages/profit-yields'
import { GapBlock, RelatedBonds } from '@/components/instruments/pages/yield-gap'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { BEING_BUILT, withoutChapters, type BuiltTab } from '@/lib/instruments/being-built'
import { ready, type Answer } from '@/lib/instruments/answer'
import { isFundless } from '@/lib/instruments/bond-funds'
import { bondFunds } from '@/lib/instruments/bond-funds-source'
import { companiesAbove, yieldsByCountry } from '@/lib/instruments/country-source'
import { inHand, instrumentAuctions, instrumentEvents } from '@/lib/instruments/events-source'
import { fundMoves } from '@/lib/instruments/fund-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { placeOf } from '@/lib/instruments/country-places'
import { maturityOf, type YieldStudy } from '@/lib/instruments/rates'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { curveHistory, curveNow, findCurve, yieldStudy } from '@/lib/instruments/rates-source'
import type { BondsRelated, GapCountries, YieldGaps } from '@/lib/instruments/yield-gap'
import { bondsRelated, gapAnswer } from '@/lib/instruments/yield-gap-source'
import { SHARES_AND_BONDS, WITH_AUCTIONS } from '@/lib/instruments/shares-and-bonds'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import { viewDefault, viewValue, withViewParam } from '@/lib/view-params'

/** What the answer of one maturity has for other tabs than the one of the companies: of its figures only the yield is there. */
const BESIDE_YIELDS = ['After inflation', 'Inflation priced in', 'Slope', 'Policy rate', 'Less inflation', 'Gap to the euro area']
/** What the answer about the whole curve has for one tab alone. */
const SHAPE = ['Bond price change', 'Break-even yield rise', 'Implied 1-year rates'], PAY = ['Interest']

/** The yields of ten years by country stand across the page, over the gap to another one. Until the backend has them their place keeps its half. */
const ACROSS: BuiltTab = { ...BEING_BUILT.yields.overview, chapters: BEING_BUILT.yields.overview.chapters.map((chapter) => ('id' in chapter && chapter.id === 'countries' ? { ...chapter, place: 'column' } : chapter)) }
const rankingOf = (id: string): Promise<Answer<Ranking | null>> => yieldsByCountry(id).then((came) => (came.state === 'ready' && came.data ? yieldStudy(id, null).then((own) => ready({ ...came.data!, twice: own.state === 'ready' && own.data.twice })) : came as Answer<null>))

/** The country a gap opens on, where the page's own curve has nothing beside it: the bonds that others are most read against. */
const OPENS_ON = ['germany', 'united-states']
/** The countries that the page's own can be read against, from the ranking. `related` says whether the backend compares countries at all. */
async function countriesOf(ranking: Promise<Answer<Ranking | null>>, related: Promise<Answer<BondsRelated | null>>): Promise<GapCountries> {
  const [ranked, near] = await Promise.all([ranking, related])
  const { rows = [], own: slug = null } = (ranked.state === 'ready' && ranked.data) || {}, row = rows.find(({ key }) => key === slug)
  const others = row && !(near.state === 'ready' && !near.data) ? rows.filter(({ key }) => key !== row.key).map(({ key, name }) => ({ key, name })).sort((one, other) => one.name.localeCompare(other.name)) : []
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

/** Every figure is the backend's. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurve(slug)
  if (!found) return findBeingBuilt('yields', slug)
  const { id, name, study, late } = found, maturity = maturityOf(study?.lines)
  /** The maturity of the address, on the tab the reader is at. */
  const from = (view: TabView, tab?: string) => {
    const line = viewValue(maturity, view.maturity), own = line === viewDefault(maturity) ? null : line
    return { line, at: { name, page: withViewParam(instrumentHref('yields', slug, tab), 'maturity', own) }, answer: yieldStudy(id, own) }
  }
  const tabs: Record<string, (view: TabView) => DrawnTab | Promise<DrawnTab>> = {
    overview: async (view) => {
      const { line, at: said, answer } = from(view), at = { ...said, first: answer }, now = curveNow(id), events = instrumentEvents(id, view.known ?? null), held = positionsOf(id, line === viewDefault(maturity) ? undefined : `positions_${line}`)
      const times = timesOf('yields', id, line === viewDefault(maturity) ? null : line), ranking = rankingOf(id), related = bondsRelated(id), gaps = gapsOf(answer, ranking, related)
      // Those of the months that the daily chart has, and what is due. Without a chart they are asked for as the other events are, from no day on.
      const sold = WITH_AUCTIONS[id] ? answer.then((came) => instrumentAuctions(id, came.state === 'ready' && came.data.months.length ? `${came.data.months[0].key}-01` : null)) : null
      const [ranked, near, gap, dated, here, timesHere] = await Promise.all([inHand(ranking), inHand(related), inHand(gaps), sold && inHand(events), sold && inHand(sold), inHand(times)]), auctions = here ?? sold ?? ready(null), known = !(ranked?.state === 'ready' && !ranked.data)
      return {
        ...(known ? { tab: ACROSS } : {}),
        real: {
          study: { whole: (waiting) => <StudyChapter {...said} study={answer} line={line} auctions={auctions} waiting={waiting} /> },
          falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="long" {...at} chosen={line !== viewDefault(maturity)} times={times} here={timesHere} waiting={waiting} /> } },
          returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock usual="long" {...at} chosen={line !== viewDefault(maturity)} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
          pay: { measure: RATE, blocks: {
            'Interest by maturity': (waiting) => <InterestBlock {...at} now={now} line={line} waiting={waiting} />,
            'Change in yields': () => <ChangesBlock {...at} now={now} line={line} />,
          } },
          countries: { measure: RATE, blocks: {
            ...(known ? { '10-year, by country': (waiting) => <CountriesBlock {...at} ranking={ranked ?? ranking} twice={study?.twice ?? false} waiting={waiting} /> } : {}),
            'Gap between countries': (waiting) => <GapBlock {...at} gaps={gap ?? gaps} line={line} waiting={waiting} />,
          } },
          month: { measure: RATE, actions: <MonthActions {...at} study={answer} />, blocks: { '10-year yield, daily change': (waiting) => <DailyBlock {...at} study={answer} line={line} auctions={auctions} short={sold !== null} waiting={waiting} />, Events: (waiting) => <MonthEvents {...at} study={answer} events={events} here={dated} auctions={auctions} waiting={waiting} /> } },
          positions: { whole: () => <PositionsChapter {...at} long={longWords('yields', id, name)} positions={held} /> },
          related: { whole: (_, waiting) => <RelatedBonds {...at} related={near ?? related} waiting={waiting} /> },
        },
        foot: <SourceLines answers={[answer, times, now, events, ...(sold ? [sold] : []), held, ranking, related]} elsewhere={SHAPE}>Changes are worked out from the published yields.</SourceLines>,
      }
    },
    curve: (view) => {
      const { at: here } = from(view, 'curve'), now = curveNow(id), at = { ...here, first: now }, history = curveHistory(id, 'yield'), real = curveHistory(id, 'real_yield')
      return {
        real: {
          lead: { blocks: { 'Yield curve': () => <CurveBlock {...here} now={now} history={history} real={real} /> } },
          field: { measure: RATE, actions: <FieldActions {...at} history={history} />, blocks: { 'Yield history': (waiting) => <FieldBlock {...at} history={history} waiting={waiting} /> } },
          risk: { measure: GAP, blocks: {
            'Break-even yield rise': (waiting) => <BreakEvenBlock {...at} now={now} waiting={waiting} />,
            'Bond price change': (waiting) => <PriceBlock {...at} now={now} waiting={waiting} />,
          } },
          ahead: { measure: RATE, blocks: { 'Implied 1-year rates': (waiting) => <ImpliedBlock {...at} now={now} waiting={waiting} /> } },
          maturities: { measure: RATE, blocks: { 'All maturities': () => <MaturitiesBlock {...at} now={now} /> } },
        },
        foot: <SourceLines answers={[now]} elsewhere={PAY}>Changes and gaps to the 10-year are worked out from the published yields.</SourceLines>,
      }
    },
    stocks: async (view) => {
      const { line, at, answer } = from(view, 'stocks'), funds = SHARES_AND_BONDS[id], companies = companiesAbove(id, view.known ?? null, line), held = bondFunds('yields', id)
      const [moves, here, holders] = await Promise.all([funds ? fundMoves(funds.shares, null, funds.traded) : null, inHand(companies), inHand(held)]), beside = { ...at, id, companies, here }
      // Where no list tells whose bonds they are, there will be no such funds.
      const fundless = holders?.state === 'ready' && isFundless(holders.data)
      return {
        ...(fundless ? { tab: withoutChapters(BEING_BUILT.yields.stocks, ['funds']) } : {}),
        real: {
          lead: { blocks: { 'Profit and bond yields': (waiting) => <ProfitYieldsBlock {...beside} waiting={waiting} /> } },
          ...(moves ? { link: { measure: RATE, blocks: { Correlation: (waiting: React.ReactNode) => <CorrelationBlock {...at} moves={moves} {...funds} waiting={waiting} /> } } } : {}),
          paying: { measure: GAP, blocks: {
            'Companies above bonds': (waiting) => <AboveBondsBlock {...beside} first={companies} waiting={waiting} />,
            'Dividend yield': (waiting) => <HigherYieldsBlock {...beside} first={companies} waiting={waiting} />,
          } },
          ...(fundless ? {} : { funds: { blocks: { 'Bond funds': (waiting: React.ReactNode) => <BondFundsBlock {...at} first={companies} funds={held} here={holders} beside="At least 80% of each fund is in these bonds." waiting={waiting} /> } } }),
        },
        foot: <SourceLines answers={[companies, companies.then<Answer<YieldStudy | null>>((came) => (came.state === 'ready' && came.data ? answer : ready(null)))]} elsewhere={BESIDE_YIELDS} />,
      }
    },
  }
  return {
    identity: { kind: 'yields', name, code: null, line: study?.line ?? 'Government bonds', value: study?.value ?? null, change: study?.change ?? null, follows: maturity, late },
    says: (view) => { const { line, answer } = from(view); return { option: line, study: answer } },
    choices: { overview: [maturity] },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.yields).map(([key, tab]) => [key, (view: TabView) => tabOf(tab, name, tabs[key]?.(view))])),
  }
}

const source: InstrumentSource = { kind: 'yields', find }
export default source
