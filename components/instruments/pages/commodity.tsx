import type { ReactNode } from 'react'
import { findBeingBuilt, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import { BalanceBlock, CompaniesMovedBlock, ConsumerPricesBlock, CurrenciesBlock, DeliveriesChapter, FlowsBlock, InflationPartBlock, NationalCredit, NetExportsBlock, PositionsChapter, PriceChapter, PriceFallsBlock, PriceReturnsBlock, ProducersBlock, QuartersBlock, RelatedChapter, SellersBlock, StocksBlock, StorageBlock, SupplyCredit, TabCode, TradeCredit } from '@/components/instruments/tabs/commodity'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage, type OtherTab } from '@/components/instruments/pages/market'
import { hasNothing, mapAnswer, ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { hasStocks, hasTrade, hasUse } from '@/lib/instruments/commodity-supply'
import { nationalOf, supplyOf } from '@/lib/instruments/commodity-supply-source'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { inHand } from '@/lib/instruments/events-source'
import { coinMoney, companiesAround, companiesMoved, deliveries, findMarket, linkedCurrencies, marketStudy, OWN_MONEY, quartersBeside } from '@/lib/instruments/market-source'
import { monthlyOf, periodsOf, pricesChoice, type ByMonth, type MarketLine, type StudyAnswer } from '@/lib/instruments/markets'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import { consumerPricesOf, inflationPartOf } from '@/lib/instruments/study-lines-source'
import type { PageViews } from '@/lib/view-params'
import styles from './CommoditySupply.module.css'

const front = ({ basis }: MarketLine) => basis === 'front contract'
/** The average of a month stays in its own money, so one that has nothing else takes no other. */
function choicesOf(lines: readonly MarketLine[], money: PageViews[number]): PageViews {
  const prices = pricesChoice(lines)
  return [...(lines.some(front) ? [money] : []), ...(prices ? [prices] : [])]
}

/** A commodity, by its front contract in the reader's money or by the average of each month. Neither is ever a return. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('commodity', slug)
  if (!found) return findBeingBuilt('commodity', slug)
  const codes = await coinMoney(), currency = { param: 'currency', own: OWN_MONEY, note: 'Daily price', ...(codes ? { codes } : {}) } as const
  const { id, study } = found, unread = !study, first = marketStudy({ id, kind: 'commodity', money: OWN_MONEY })
  // One that has only the average of each month has no contracts to ask the months of. Who holds its futures is another source's, and is always asked.
  const traded = !study || study.lines.some(front)
  // What it moved beside is measured from the average of each month.
  const byMonth = !study || study.lines.some((line) => !front(line))
  /** The line by month of the grade that is read, or null without one. Undefined while the lines are not known. */
  const monthOf = (grade?: string) => { if (!study) return undefined; const key = monthlyOf(study.lines, grade); return study.lines.find((line) => line.key === key) ?? null }
  /** Asks for a grade once it is known that there is one of that name. */
  const under = <T,>(grade: string | undefined, ask: (grade?: string) => Promise<Answer<T>>): Promise<Answer<T>> => (unread && grade
    ? first.then((came) => (came.state === 'ready' ? ask(pricesChoice(came.data.lines)?.options.find(({ value }) => value === grade)?.value) : came))
    : ask(grade))
  const companies: OtherTab = async ({ name, page }) => {
    const moved = companiesMoved(id), sellers = companiesOf(id), [came, here] = await Promise.all([sellers, inHand(moved)])
    // Too few say so: the place of the list says what it will be.
    const shown = came.state !== 'ready' ? came : came.data && ready(came.data)
    const real: RealBlocks = {
      ...(shown ? { lead: { blocks: { '{name} sellers': () => <SellersBlock name={name} page={page} came={shown} /> } } } : {}),
      // Known to have none, it is a place like the others that wait.
      ...(here?.state === 'ready' && !here.data ? {} : { 'shares-moved': { blocks: { 'Share price reaction': (waiting) => <CompaniesMovedBlock name={name} page={page} first={sellers} moved={moved} here={here} waiting={waiting} /> } } }),
    }
    return { real, foot: <SourceLines answers={[moved]} /> }
  }
  /** One answer decides the tab: without it every block says what it will show, and so does one that it has no figure for. Where it has the years of the world and the weeks of one country, both stand in the block. */
  const supplyDemand: OtherTab = async ({ name, page }) => {
    const [supply, national] = await Promise.all([supplyOf(id), nationalOf(id)])
    const both = (ofCountry: ReactNode, ofWorld: ReactNode) => (ofCountry && ofWorld ? <div className={styles.both}>{ofCountry}{ofWorld}</div> : ofCountry || ofWorld)
    const storage = both(national?.stocks.length ? <StorageBlock id={id} page={page} name={name} national={national} /> : null, supply && hasStocks(supply) ? <StocksBlock name={name} supply={supply} /> : null)
    const balance = both(national?.flows.length ? <FlowsBlock id={id} page={page} name={name} national={national} /> : null, supply && hasUse(supply) ? <BalanceBlock name={name} supply={supply} /> : null)
    const real: RealBlocks = {
      ...(storage ? { lead: { blocks: { '{name} in storage': () => storage } } } : {}),
      ...(supply ? { producers: { blocks: { 'Producing countries': () => <ProducersBlock name={name} supply={supply} /> } } } : {}),
      ...(balance ? { balance: { blocks: { 'Supply and use': () => balance } } } : {}),
    }
    return { real, foot: supply || national ? <>{national ? <NationalCredit national={national} /> : null}{supply ? <SupplyCredit supply={supply} /> : null}</> : null }
  }
  const economy: OtherTab = async ({ name, page }) => {
    // Asked for together, before any is waited for.
    const currencies = byMonth ? linkedCurrencies(id) : null, trade = supplyOf(id).then((supply) => ready(supply && hasTrade(supply) ? supply : null)), prices = consumerPricesOf(id), part = inflationPartOf(id)
    const [here, pricesHere, partHere] = await Promise.all([inHand(trade), inHand(prices), inHand(part)])
    return {
      real: {
        ...(hasNothing(pricesHere) ? {} : { lead: { blocks: { '{name} and consumer prices': (waiting) => <ConsumerPricesBlock title={`${name} and consumer prices`} name={name} came={pricesHere ?? prices} waiting={waiting} /> } } }),
        ...(hasNothing(here) ? {} : { 'net-exports': { blocks: { 'Net exports by country': (waiting) => <NetExportsBlock name={name} came={here ?? trade} waiting={waiting} /> } } }),
        ...(currencies ? { currencies: { blocks: { 'Currencies and the price': (waiting) => <CurrenciesBlock name={name} page={page} line={monthOf()} currencies={currencies} waiting={waiting} /> } } } : {}),
        ...(hasNothing(partHere) ? {} : { inflation: { blocks: { 'Contribution to inflation': (waiting) => <InflationPartBlock name={name} came={partHere ?? part} waiting={waiting} /> } } }),
      },
      foot: <><SourceLines answers={[...(currencies ? [currencies] : []), prices, part]} /><TradeCredit came={here ?? trade} /></>,
    }
  }
  const page = marketPage('commodity', slug, found, {
    choices: study ? choicesOf(study.lines, currency) : [currency], open: unread ? ['grade'] : [],
    read: ({ currency = OWN_MONEY, grade }) => under(grade, (line) => marketStudy({ id, kind: 'commodity', money: currency, line })),
    tabs: BEING_BUILT.commodity,
    overview: async ({ name, asked: { currency: money = OWN_MONEY, grade }, page, study: answer }) => {
      const at = { name, page, first: answer }, ahead = traded ? under(grade, (line = 'front') => deliveries(id, line, money)) : null, held = positionsOf(id), quarters = byMonth ? quartersBeside(id) : null, around = companiesAround(id), times = under(grade, (line) => timesOf('commodity', id, line))
      // Its own falls and inflation are of the price by month, whatever line the page is on. The page's own answer has them when it is that line.
      const monthly = (lines: readonly MarketLine[]): StudyAnswer | null => { const line = monthlyOf(lines, grade); return !line ? null : line === (grade ?? lines[0].key) ? answer : marketStudy({ id, kind: 'commodity', money: OWN_MONEY, line }) }
      const byMonthIn = (lines: readonly MarketLine[]): Promise<Answer<ByMonth | null>> | null => monthly(lines)?.then((came) => (came.state === 'ready' ? came.data.byMonth : came)) ?? null
      // Until the price is here it is not known which lines there are, and one that did not load is no sign that there is none.
      const months = study ? byMonthIn(study.lines) : answer.then((came) => (came.state === 'ready' ? byMonthIn(came.data.lines) ?? ready(null) : came))
      const periods = answer.then((came) => mapAnswer(came, (own) => periodsOf(own, grade)))
      const timesHere = await inHand(times), shown = study && (study.lines.find(({ key }) => key === grade) ?? study.lines[0] ?? null)
      return {
        real: {
          study: { whole: (waiting) => <PriceChapter name={name} page={page} study={answer} byMonth={months} money={money} monthly={shown ? !front(shown) : Boolean(grade?.startsWith('monthly'))} waiting={waiting} /> },
          falls: { blocks: { [FALLS_TITLE]: (waiting) => <PriceFallsBlock {...at} periods={periods} chosen={Boolean(grade)} times={times} here={timesHere} months={months} line={monthOf(grade)} waiting={waiting} /> } },
          returns: { blocks: { [CHANGES_TITLE]: (waiting) => <PriceReturnsBlock {...at} chosen={Boolean(grade)} times={times} here={timesHere} periods={periods} months={months} line={monthOf(grade)} daily={traded && !grade?.startsWith('monthly')} converted={money !== OWN_MONEY} waiting={waiting} /> } },
          deliveries: { whole: (_, waiting) => ahead && <DeliveriesChapter {...at} deliveries={ahead} waiting={waiting} /> },
          ...(quarters ? { 'when-others-fall': { blocks: { '{name} and other assets': (waiting) => <QuartersBlock {...at} line={monthOf()} quarters={quarters} waiting={waiting} /> } } } : {}),
          positions: { whole: () => <PositionsChapter {...at} long={longWords('commodity', id, name)} positions={held} /> },
          related: { whole: (card, waiting, place) => <RelatedChapter {...at} label="Related companies" related={around} waiting={waiting} room={{ card, place }} /> },
        },
        foot: <SourceLines answers={[answer, times, ...(ahead ? [ahead] : []), held, ...(months ? [months] : []), ...(quarters ? [quarters] : []), around]} />,
      }
    },
    others: { 'supply-demand': supplyDemand, companies, economy },
  })
  return unread ? { ...page, awaited: { overview: [{ param: 'grade', label: 'Price', options: [{ value: '', label: 'Front contract' }] }] }, later: first.then((came) => ({ overview: came.state === 'ready' ? choicesOf(came.data.lines, currency) : [] })) } : page
}

const source: InstrumentSource = { kind: 'commodity', find, code: <TabCode /> }
export default source
