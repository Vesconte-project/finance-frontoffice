import { BeingBuiltTab, findBeingBuilt, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { DebtChapter } from '@/components/instruments/pages/companies'
import { ChangesBlock, LevelsBlock, RateChapter, RelatedChapter, UsersChapter } from '@/components/instruments/pages/currency-tabs'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { currencyChanges, currencyRelated, currencyStudy, currencyUsers, findCurrency, OWN_MONEY } from '@/lib/instruments/currency-source'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { moneyWords, oneOfMoney } from '@/lib/instruments/money-words'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { viewValue, withViewParam, type CurrencyView } from '@/lib/view-params'

type Drawn = { real?: RealBlocks; foot: React.ReactNode }
/** Every figure is the backend's, in the reader's money. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurrency(slug)
  if (!found) return findBeingBuilt('currency', slug)
  const { id, name, code, codes, study, late } = found
  const choice: CurrencyView = { param: 'currency', own: OWN_MONEY, note: code === OWN_MONEY ? 'Trade basket' : 'Daily rate', exact: true, ...(codes ? { codes } : {}) }
  /** The reader's money, the same on every tab. */
  const from = (view: TabView) => { const money = viewValue(choice, view.currency); return { money, answer: currencyStudy({ id, code, money }) } }
  const tabs: Record<string, (view: TabView) => Drawn | Promise<Drawn>> = {
    overview: (view) => {
      const { money, answer } = from(view), home = instrumentHref('currency', slug), own = money === OWN_MONEY
      const here = { name, money, home: own ? null : home, page: withViewParam(home, 'currency', own ? null : money) }, at = { ...here, first: answer }, changes = currencyChanges(code), related = currencyRelated({ id, code, money }), held = positionsOf(id)
      return {
        real: {
          study: { whole: (waiting) => <RateChapter {...here} study={answer} none={code === money && study?.basket === false} waiting={waiting} /> },
          'against-others': { measure: MEASURES.revenue, blocks: {
            'Change by currency': () => <ChangesBlock {...at} changes={changes} code={code} />,
            'Days at each rate': () => <LevelsBlock {...at} study={answer} />,
          } },
          positions: { whole: () => <PositionsChapter {...here} first={answer} long={longWords('currency', id, code ? oneOfMoney(code) : name)} positions={held} /> },
          related: { whole: () => <RelatedChapter {...at} code={code} related={related} /> },
        },
        foot: <><UsersChapter {...at} users={currencyUsers(id)} /><SourceLines answers={[answer, changes, held, related]} /></>,
      }
    },
    rates: async () => {
      const answer = companiesOf(id), here = await inHand(answer)
      return { foot: <DebtChapter answer={answer} here={here} money={code ? moneyWords(code) : undefined} /> }
    },
  }
  return {
    identity: { kind: 'currency', name, code, line: study?.line ?? 'Currency', value: study?.value ?? null, change: study?.change ?? null, follows: choice, late },
    says: (view) => { const { money, answer } = from(view); return { option: money, study: answer } },
    choices: { overview: [choice] },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.currency).map(([key, tab]) => [key, async (view: TabView) => <BeingBuiltTab tab={tab} name={name} {...await tabs[key]?.(view)} />])),
  }
}

const source: InstrumentSource = { kind: 'currency', find }
export default source
