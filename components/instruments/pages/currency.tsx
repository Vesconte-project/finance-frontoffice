import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { DebtChapter } from '@/components/instruments/pages/companies'
import { AfterInflationBlock, FundReturnBlock, PolicyRatesBlock, YieldsBlock } from '@/components/instruments/pages/currency-pair'
import { ChangesBlock, LevelsBlock, RateChapter, RelatedChapter, SharesBlock, UsersChapter } from '@/components/instruments/pages/currency-tabs'
import { tabOf, type DrawnTab } from '@/components/instruments/pages/market'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { currencyChanges, currencyRelated, currencyShares, currencyStudy, currencyUsers, findCurrency, OWN_MONEY } from '@/lib/instruments/currency-source'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { fundInTwo } from '@/lib/instruments/fund-in-moneys-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { moneyWords, oneOfMoney } from '@/lib/instruments/money-words'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import { inHand } from '@/lib/instruments/events-source'
import { ratesOfTwo } from '@/lib/instruments/two-places-source'
import { viewValue, withViewParam, type CurrencyView } from '@/lib/view-params'

/** Read in itself, a currency stands beside the dollar, and the dollar beside the euro. */
const besideOf = (code: string | null, money: string) => (code !== money ? money : code === OWN_MONEY ? 'EUR' : OWN_MONEY)

/** Every figure is the backend's, in the reader's money. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurrency(slug)
  if (!found) return findBeingBuilt('currency', slug)
  const { id, name, code, codes, study, late } = found
  const choice: CurrencyView = { param: 'currency', own: OWN_MONEY, note: code === OWN_MONEY ? 'Trade basket' : 'Daily rate', exact: true, ...(codes ? { codes } : {}) }
  /** The reader's money, the same on every tab. */
  const from = (view: TabView) => { const money = viewValue(choice, view.currency); return { money, answer: currencyStudy({ id, code, money }) } }
  const tabs: Record<string, (view: TabView) => DrawnTab | Promise<DrawnTab>> = {
    overview: async (view) => {
      const { money, answer } = from(view), home = instrumentHref('currency', slug), own = money === OWN_MONEY
      const here = { name, money, home: own ? null : home, page: withViewParam(home, 'currency', own ? null : money) }, at = { ...here, first: answer }, changes = currencyChanges(code), related = currencyRelated({ id, code, money }), held = positionsOf(id), shares = currencyShares(id)
      const users = currencyUsers(id), returned = fundInTwo(code, besideOf(code, money)), returns = users.then(() => returned), times = timesOf('currency', id), timesHere = await inHand(times)
      return {
        real: {
          study: { whole: (waiting) => <RateChapter {...here} study={answer} none={code === money && study?.basket === false} waiting={waiting} /> },
          falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="long" {...at} times={times} here={timesHere} waiting={waiting} /> } },
          returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock usual="long" {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
          'against-others': { measure: MEASURES.revenue, blocks: {
            'Change by currency': () => <ChangesBlock {...at} changes={changes} code={code} />,
            'Days at each rate': () => <LevelsBlock {...at} study={answer} />,
            '{name} and shares': (waiting) => <SharesBlock {...at} shares={shares} code={code} waiting={waiting} />,
          } },
          positions: { whole: () => <PositionsChapter {...here} first={answer} long={longWords('currency', id, code ? oneOfMoney(code) : name)} positions={held} /> },
          related: { whole: () => <><RelatedChapter {...at} code={code} related={related} /><UsersChapter {...at} users={users} /></> },
          // Last, and drawn once it is known who uses the currency: a fund drawn before that would be pushed down by their list while it is read.
          'your-return': { measure: MEASURES.cash, blocks: { 'Fund return by currency': (waiting) => <FundReturnBlock {...at} answer={returns} waiting={waiting} /> } },
        },
        foot: <SourceLines answers={[answer, times, changes, shares, held, related]} />,
      }
    },
    rates: async (view) => {
      const { money } = from(view), answer = ratesOfTwo(code, besideOf(code, money)), companies = companiesOf(id)
      // The rates decide when the tab is drawn. What companies owe is last on it: with them when it came first, else after.
      const owed = Promise.race([companies, answer.then(() => null)]), came = await answer
      const at = { name, page: withViewParam(instrumentHref('currency', slug, 'rates'), 'currency', money === OWN_MONEY ? null : money), came }
      return {
        real: {
          lead: { blocks: { 'Policy rates': (waiting) => <PolicyRatesBlock {...at} waiting={waiting} /> } },
          pays: { measure: MEASURES.revenue, blocks: { 'Yields in both currencies': (waiting) => <YieldsBlock {...at} first={answer} waiting={waiting} /> } },
          'after-inflation': { measure: MEASURES.revenue, blocks: { 'Policy rate after inflation': (waiting) => <AfterInflationBlock {...at} first={answer} waiting={waiting} /> } },
        },
        foot: <><DebtChapter answer={companies} here={await owed} money={code ? moneyWords(code) : undefined} /><SourceLines answers={[answer]}>The gaps are our calculation.</SourceLines></>,
      }
    },
  }
  return {
    identity: { kind: 'currency', name, code, line: study?.line ?? 'Currency', value: study?.value ?? null, change: study?.change ?? null, follows: choice, late },
    says: (view) => { const { money, answer } = from(view); return { option: money, study: answer } },
    choices: { overview: [choice], rates: [choice] },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.currency).map(([key, tab]) => [key, (view: TabView) => tabOf(tab, name, tabs[key]?.(view))])),
  }
}

const source: InstrumentSource = { kind: 'currency', find }
export default source
