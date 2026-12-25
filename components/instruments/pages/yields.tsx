import { Suspense } from 'react'
import { BeingBuiltTab, findBeingBuilt, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import { Said } from '@/components/instruments/OfferedChoices'
import SourceLines from '@/components/instruments/SourceLines'
import { GAP, RATE } from '@/components/instruments/bonds/looks'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { BreakEvenBlock, ChangesBlock, CurveBlock, DailyBlock, FieldActions, FieldBlock, GapBlock, InterestBlock, MaturitiesBlock, MonthActions, PriceBlock, StudyChapter } from '@/components/instruments/pages/yield-tabs'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { maturityOf } from '@/lib/instruments/rates'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { curveHistory, curveNow, findCurve, yieldStudy } from '@/lib/instruments/rates-source'
import { viewDefault, viewValue, withViewParam } from '@/lib/view-params'

/** What the answer about the whole curve has for the Curve tab alone. */
const RISK = ['Bond price change', 'Break-even yield rise']

/** Every figure is the backend's. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurve(slug)
  if (!found) return findBeingBuilt('yields', slug)
  const { id, name, study } = found, maturity = maturityOf(study?.lines)
  /** The maturity of the address, on the tab the reader is at. */
  const from = (tab: string, view: TabView) => {
    const line = viewValue(maturity, view.maturity), own = line === viewDefault(maturity) ? null : line
    return { line, at: { name, page: withViewParam(instrumentHref('yields', slug, tab), 'maturity', own) }, answer: yieldStudy(id, own) }
  }
  const said = (line: string, answer: ReturnType<typeof yieldStudy>) => <Suspense><Said option={line} study={answer} /></Suspense>
  const tabs: Record<string, (view: TabView) => { real?: RealBlocks; foot: React.ReactNode }> = {
    overview: (view) => {
      const { line, at: here, answer } = from('overview', view), at = { ...here, first: answer }, now = curveNow(id), held = positionsOf(id, line === viewDefault(maturity) ? undefined : `positions_${line}`)
      return {
        real: {
          study: { whole: (waiting) => <StudyChapter {...here} study={answer} line={line} waiting={waiting} /> },
          pay: { measure: RATE, blocks: {
            'Interest by maturity': (waiting) => <InterestBlock {...at} now={now} line={line} waiting={waiting} />,
            'Change in yields': () => <ChangesBlock {...at} now={now} line={line} />,
          } },
          countries: { measure: RATE, blocks: { 'Gap between countries': (waiting) => <GapBlock {...at} study={answer} line={line} waiting={waiting} /> } },
          month: { measure: RATE, actions: <MonthActions {...at} study={answer} />, blocks: { '10-year yield, daily change': (waiting) => <DailyBlock {...at} study={answer} line={line} waiting={waiting} /> } },
          positions: { whole: () => <PositionsChapter {...at} long={longWords('yields', id, name)} positions={held} /> },
        },
        foot: <>{said(line, answer)}<SourceLines answers={[answer, now, held]} elsewhere={RISK}>Changes are worked out from the published yields.</SourceLines></>,
      }
    },
    curve: (view) => {
      const { line, at: here, answer } = from('curve', view), now = curveNow(id), at = { ...here, first: now }, history = curveHistory(id, 'yield'), real = curveHistory(id, 'real_yield')
      return {
        real: {
          lead: { blocks: { 'Yield curve': () => <CurveBlock {...here} now={now} history={history} real={real} /> } },
          field: { measure: RATE, actions: <FieldActions {...at} history={history} />, blocks: { 'Yield history': (waiting) => <FieldBlock {...at} history={history} waiting={waiting} /> } },
          risk: { measure: GAP, blocks: {
            'Break-even yield rise': (waiting) => <BreakEvenBlock {...at} now={now} waiting={waiting} />,
            'Bond price change': (waiting) => <PriceBlock {...at} now={now} waiting={waiting} />,
          } },
          maturities: { measure: RATE, blocks: { 'All maturities': () => <MaturitiesBlock {...at} now={now} /> } },
        },
        foot: <>{said(line, answer)}<SourceLines answers={[now]}>Changes and gaps to the 10-year are worked out from the published yields.</SourceLines></>,
      }
    },
    stocks: (view) => { const { line, answer } = from('stocks', view); return { foot: said(line, answer) } },
  }
  return {
    identity: { kind: 'yields', name, code: null, line: study?.line ?? 'Government bonds', value: study?.value ?? null, change: study?.change ?? null, follows: maturity, late: !study },
    choices: { overview: [maturity] },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.yields).map(([key, tab]) => [key, (view: TabView) => <BeingBuiltTab tab={tab} name={name} {...tabs[key]?.(view)} />])),
  }
}

const source: InstrumentSource = { kind: 'yields', find }
export default source
