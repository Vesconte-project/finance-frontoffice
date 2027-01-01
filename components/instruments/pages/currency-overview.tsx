import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { ChangesBlock, FallsBlock, FundReturnBlock, LevelsBlock, PositionsChapter, RateChapter, RelatedChapter, ReturnsBlock, SharesBlock, UsersChapter } from '@/components/instruments/tabs/currency'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { besideOf, OWN_MONEY, type CurrencyStudy, type CurrencyTab } from '@/lib/instruments/currencies'
import { currencyChanges, currencyRelated, currencyShares, currencyUsers } from '@/lib/instruments/currency-source'
import { inHand } from '@/lib/instruments/events-source'
import { fundInTwo } from '@/lib/instruments/fund-in-moneys-source'
import { oneOfMoney } from '@/lib/instruments/money-words'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

type Props = CurrencyTab & {
  /** The page's own address, in its own money. */
  home: string
  study: Promise<Answer<CurrencyStudy>>
  /** Whether it is read against a trade basket; null while that is not known. */
  basket: boolean | null
}

export default async function CurrencyOverview({ id, name, code, money, page, home, study, basket }: Props) {
  const here = { name, money, home: money === OWN_MONEY ? null : home, page }, at = { ...here, first: study }, changes = currencyChanges(code), related = currencyRelated({ id, code, money }), held = positionsOf(id), shares = currencyShares(id)
  const users = currencyUsers(id), returned = fundInTwo(code, besideOf(code, money)), returns = users.then(() => returned), times = timesOf('currency', id), timesHere = await inHand(times)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.currency.overview} name={name}
      real={{
        study: { whole: (waiting) => <RateChapter {...here} study={study} none={code === money && basket === false} waiting={waiting} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="long" {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock usual="long" {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
        'against-others': { measure: MEASURES.revenue, blocks: {
          'Change by currency': () => <ChangesBlock {...at} changes={changes} code={code} />,
          'Days at each rate': () => <LevelsBlock {...at} study={study} />,
          '{name} and shares': (waiting) => <SharesBlock {...at} shares={shares} code={code} waiting={waiting} />,
        } },
        positions: { whole: () => <PositionsChapter {...at} long={longWords('currency', id, code ? oneOfMoney(code) : name)} positions={held} /> },
        related: { whole: () => <><RelatedChapter {...at} code={code} related={related} /><UsersChapter {...at} users={users} /></> },
        // Last, and drawn once it is known who uses the currency: a fund drawn before that would be pushed down by their list while it is read.
        'your-return': { measure: MEASURES.cash, blocks: { 'Fund return by currency': (waiting) => <FundReturnBlock {...at} answer={returns} waiting={waiting} /> } },
      }}
      foot={<SourceLines answers={[study, times, changes, shares, held, related]} />}
    />
  )
}
