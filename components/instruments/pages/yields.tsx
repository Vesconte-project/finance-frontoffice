import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { GAP, RATE } from '@/components/instruments/bonds/looks'
import { MonthEvents } from '@/components/instruments/pages/events'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { tabOf, type DrawnTab } from '@/components/instruments/pages/market'
import { BreakEvenBlock, ChangesBlock, CorrelationBlock, CountriesBlock, CurveBlock, DailyBlock, FieldActions, FieldBlock, GapBlock, ImpliedBlock, InterestBlock, MaturitiesBlock, MonthActions, PriceBlock, StudyChapter, type Ranking } from '@/components/instruments/pages/yield-tabs'
import { BEING_BUILT, type BuiltTab } from '@/lib/instruments/being-built'
import { ready, type Answer } from '@/lib/instruments/answer'
import { yieldsByCountry } from '@/lib/instruments/country-source'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { fundMoves } from '@/lib/instruments/fund-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { maturityOf } from '@/lib/instruments/rates'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { curveHistory, curveNow, findCurve, yieldStudy } from '@/lib/instruments/rates-source'
import { SHARES_AND_BONDS } from '@/lib/instruments/shares-and-bonds'
import { viewDefault, viewValue, withViewParam } from '@/lib/view-params'

/** What the answer about the whole curve has for one tab alone. */
const SHAPE = ['Bond price change', 'Break-even yield rise', 'Implied 1-year rates'], PAY = ['Interest']

/** The yields of ten years by country stand across the page, over the gap to another one. Until the backend has them their place keeps its half. */
const ACROSS: BuiltTab = { ...BEING_BUILT.yields.overview, chapters: BEING_BUILT.yields.overview.chapters.map((chapter) => ('id' in chapter && chapter.id === 'countries' ? { ...chapter, place: 'column' } : chapter)) }
const rankingOf = (id: string): Promise<Answer<Ranking | null>> => yieldsByCountry(id).then((came) => (came.state === 'ready' && came.data ? yieldStudy(id, null).then((own) => ready({ ...came.data!, twice: own.state === 'ready' && own.data.twice })) : came as Answer<null>))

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
      const { line, at: here, answer } = from(view), at = { ...here, first: answer }, now = curveNow(id), events = instrumentEvents(id, view.known ?? null), held = positionsOf(id, line === viewDefault(maturity) ? undefined : `positions_${line}`)
      const ranking = rankingOf(id), ranked = await inHand(ranking), known = !(ranked?.state === 'ready' && !ranked.data)
      return {
        ...(known ? { tab: ACROSS } : {}),
        real: {
          study: { whole: (waiting) => <StudyChapter {...here} study={answer} line={line} waiting={waiting} /> },
          pay: { measure: RATE, blocks: {
            'Interest by maturity': (waiting) => <InterestBlock {...at} now={now} line={line} waiting={waiting} />,
            'Change in yields': () => <ChangesBlock {...at} now={now} line={line} />,
          } },
          countries: { measure: RATE, blocks: {
            ...(known ? { '10-year, by country': (waiting) => <CountriesBlock {...at} ranking={ranked ?? ranking} twice={study?.twice ?? false} waiting={waiting} /> } : {}),
            'Gap between countries': (waiting) => <GapBlock {...at} study={answer} line={line} waiting={waiting} />,
          } },
          month: { measure: RATE, actions: <MonthActions {...at} study={answer} />, blocks: { '10-year yield, daily change': (waiting) => <DailyBlock {...at} study={answer} line={line} waiting={waiting} />, Events: (waiting) => <MonthEvents {...at} study={answer} events={events} waiting={waiting} /> } },
          positions: { whole: () => <PositionsChapter {...at} long={longWords('yields', id, name)} positions={held} /> },
        },
        foot: <SourceLines answers={[answer, now, events, held, ranking]} elsewhere={SHAPE}>Changes are worked out from the published yields.</SourceLines>,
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
    stocks: () => {
      const funds = SHARES_AND_BONDS[id]
      if (!funds) return { real: {}, foot: null }
      return fundMoves(funds.shares, null, funds.traded).then((moves): DrawnTab => ({ real: { link: { measure: RATE, blocks: { Correlation: (waiting) => <CorrelationBlock name={name} page={instrumentHref('yields', slug, 'stocks')} moves={moves} {...funds} waiting={waiting} /> } } }, foot: null }))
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
