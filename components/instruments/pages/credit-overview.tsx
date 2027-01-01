import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { BreakdownBlock, FallsBlock, MonthsBlock, ReturnsBlock, StudyChapter } from '@/components/instruments/tabs/credit'
import { ready } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import { lacksPremium, PREMIUM, withPremium } from '@/lib/instruments/extra-yield'
import type { MarketOverview } from '@/lib/instruments/market-page'
import { marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

export default async function CreditOverview({ name, id, page, study }: MarketOverview) {
  const parted = study.then(async (came) => {
    if (came.state !== 'ready' || !lacksPremium(came.data)) return came
    const line = await marketStudy({ id, kind: 'credit', money: OWN_MONEY, line: PREMIUM })
    return line.state === 'ready' ? ready(withPremium(came.data, line.data)) : line
  }), times = timesOf('credit', id), [here, timesHere] = await Promise.all([inHand(parted), inHand(times)]), at = { name, page, first: study }
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.credit.overview} name={name}
      real={{
        study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Extra yield" study={study} waiting={waiting} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
        earned: { blocks: {
          'Extra yield breakdown': (waiting) => <BreakdownBlock {...at} answer={parted} here={here} waiting={waiting} />,
          'Months by extra yield': () => <MonthsBlock {...at} study={study} />,
        } },
      }}
      // Without that line the page still says who published the rest.
      foot={<SourceLines answers={[study, times, parted]} />}
    />
  )
}
