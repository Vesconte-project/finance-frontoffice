import { Suspense } from 'react'
import { BeingBuiltTab, findBeingBuilt, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import { Said } from '@/components/instruments/OfferedChoices'
import SourceLines from '@/components/instruments/SourceLines'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { ChangesBlock, LevelsBlock, RateChapter, RelatedChapter, UsersChapter } from '@/components/instruments/pages/currency-tabs'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { currencyChanges, currencyRelated, currencyStudy, currencyUsers, findCurrency, OWN_MONEY } from '@/lib/instruments/currency-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { oneOfMoney } from '@/lib/instruments/money-words'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { viewValue, withViewParam, type CurrencyView } from '@/lib/view-params'

/** Every figure is the backend's, in the reader's money. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurrency(slug)
  if (!found) return findBeingBuilt('currency', slug)
  const { id, name, code, codes, study } = found
  const choice: CurrencyView = { param: 'currency', own: OWN_MONEY, note: code === OWN_MONEY ? 'Trade basket' : 'Daily rate', exact: true, ...(codes ? { codes } : {}) }
  /** The reader's money, on the tab the reader is at. */
  const from = (tab: string, view: TabView) => {
    const money = viewValue(choice, view.currency), own = money === OWN_MONEY
    return { money, at: { name, money, home: own ? null : instrumentHref('currency', slug, tab), page: withViewParam(instrumentHref('currency', slug, tab), 'currency', own ? null : money) }, answer: currencyStudy({ id, code, money }) }
  }
  const said = (money: string, answer: ReturnType<typeof currencyStudy>) => <Suspense><Said option={money} study={answer} /></Suspense>
  const tabs: Record<string, (view: TabView) => { real?: RealBlocks; foot: React.ReactNode }> = {
    overview: (view) => {
      const { money, at: here, answer } = from('overview', view), at = { ...here, first: answer }, changes = currencyChanges(code), related = currencyRelated({ id, code, money }), held = positionsOf(id)
      return {
        real: {
          study: { whole: (waiting) => <RateChapter {...here} study={answer} waiting={waiting} /> },
          'against-others': { measure: MEASURES.revenue, blocks: {
            'Change by currency': () => <ChangesBlock {...at} changes={changes} code={code} />,
            'Days at each rate': () => <LevelsBlock {...at} study={answer} />,
          } },
          positions: { whole: () => <PositionsChapter {...here} first={answer} long={longWords('currency', id, code ? oneOfMoney(code) : name)} positions={held} /> },
          related: { whole: () => <RelatedChapter {...at} code={code} related={related} /> },
        },
        foot: <><UsersChapter {...at} users={currencyUsers(id)} />{said(money, answer)}<SourceLines answers={[answer, changes, held, related]} /></>,
      }
    },
    rates: (view) => { const { money, answer } = from('rates', view); return { foot: said(money, answer) } },
  }
  return {
    identity: { kind: 'currency', name, code, line: study?.line ?? 'Currency', value: study?.value ?? null, change: study?.change ?? null, follows: choice, late: !study },
    choices: { overview: [choice] },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.currency).map(([key, tab]) => [key, (view: TabView) => <BeingBuiltTab tab={tab} name={name} {...tabs[key]?.(view)} />])),
  }
}

const source: InstrumentSource = { kind: 'currency', find }
export default source
