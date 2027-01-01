import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { DeliveriesChapter, PositionsChapter, PriceChapter, PriceFallsBlock, PriceReturnsBlock, QuartersBlock, RelatedChapter } from '@/components/instruments/tabs/commodity'
import { mapAnswer, ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import type { MarketOverview } from '@/lib/instruments/market-page'
import { companiesAround, deliveries, marketStudy, OWN_MONEY, quartersBeside } from '@/lib/instruments/market-source'
import { isFront, monthlyOf, periodsOf, type ByMonth, type CommodityLines, type MarketLine, type StudyAnswer } from '@/lib/instruments/markets'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

type Props = MarketOverview & CommodityLines & {
  /** Null while they are not known. */
  lines: readonly MarketLine[] | null
  /** Asks for a grade once it is known that there is one of that name. */
  under: <T>(grade: string | undefined, ask: (grade?: string) => Promise<Answer<T>>) => Promise<Answer<T>>
}

export default async function CommodityOverview({ id, name, page, asked: { currency: money = OWN_MONEY, grade }, study: answer, lines, byMonth, monthOf, under }: Props) {
  // One that has only the average of each month has no contracts to ask the months of. Who holds its futures is another source's, and is always asked.
  const traded = !lines || lines.some(isFront)
  const at = { name, page, first: answer }, ahead = traded ? under(grade, (line = 'front') => deliveries(id, line, money)) : null, held = positionsOf(id), quarters = byMonth ? quartersBeside(id) : null, around = companiesAround(id), times = under(grade, (line) => timesOf('commodity', id, line))
  // Its own falls and inflation are of the price by month, whatever line the page is on. The page's own answer has them when it is that line.
  const monthly = (lines: readonly MarketLine[]): StudyAnswer | null => { const line = monthlyOf(lines, grade); return !line ? null : line === (grade ?? lines[0].key) ? answer : marketStudy({ id, kind: 'commodity', money: OWN_MONEY, line }) }
  const byMonthIn = (lines: readonly MarketLine[]): Promise<Answer<ByMonth | null>> | null => monthly(lines)?.then((came) => (came.state === 'ready' ? came.data.byMonth : came)) ?? null
  // Until the price is here it is not known which lines there are, and one that did not load is no sign that there is none.
  const months = lines ? byMonthIn(lines) : answer.then((came) => (came.state === 'ready' ? byMonthIn(came.data.lines) ?? ready(null) : came))
  const periods = answer.then((came) => mapAnswer(came, (own) => periodsOf(own, grade)))
  const timesHere = await inHand(times), shown = lines && (lines.find(({ key }) => key === grade) ?? lines[0] ?? null)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.commodity.overview} name={name}
      real={{
        study: { whole: (waiting) => <PriceChapter name={name} page={page} study={answer} byMonth={months} money={money} monthly={shown ? !isFront(shown) : Boolean(grade?.startsWith('monthly'))} waiting={waiting} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <PriceFallsBlock {...at} periods={periods} chosen={Boolean(grade)} times={times} here={timesHere} months={months} line={monthOf(grade)} waiting={waiting} /> } },
        returns: { blocks: { [CHANGES_TITLE]: (waiting) => <PriceReturnsBlock {...at} chosen={Boolean(grade)} times={times} here={timesHere} periods={periods} months={months} line={monthOf(grade)} daily={traded && !grade?.startsWith('monthly')} converted={money !== OWN_MONEY} waiting={waiting} /> } },
        deliveries: { whole: (_, waiting) => ahead && <DeliveriesChapter {...at} deliveries={ahead} waiting={waiting} /> },
        ...(quarters ? { 'when-others-fall': { blocks: { '{name} and other assets': (waiting) => <QuartersBlock {...at} line={monthOf()} quarters={quarters} waiting={waiting} /> } } } : {}),
        positions: { whole: () => <PositionsChapter {...at} long={longWords('commodity', id, name)} positions={held} /> },
        related: { whole: (card, waiting, place) => <RelatedChapter {...at} label="Related companies" related={around} waiting={waiting} room={{ card, place }} /> },
      }}
      foot={<SourceLines answers={[answer, times, ...(ahead ? [ahead] : []), held, ...(months ? [months] : []), ...(quarters ? [quarters] : []), around]} />}
    />
  )
}
