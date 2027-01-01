import { Overview } from '@/components/instruments/tabs/fund'
import { mapAnswer } from '@/lib/instruments/answer'
import { inHand } from '@/lib/instruments/events-source'
import type { FundTab } from '@/lib/instruments/fund'
import { fundAbout, fundMap, fundRelated, fundStudy, moneyAsked } from '@/lib/instruments/fund-source'
import type { TabView } from '@/lib/instruments/page'
import { timesOf } from '@/lib/instruments/times-source'

/** Each block is sent to the page as its answer comes: none waits for another. */
export default async function FundOverview({ code, page, traded, line, view }: FundTab & { view: TabView }) {
  const money = moneyAsked(view.currency, traded), study = money.then((asked) => fundStudy(code, asked)), times = timesOf('fund', code), timesHere = await inHand(times)
  return (
    <Overview
      code={code} page={page}
      study={study.then((answer) => mapAnswer(answer, ({ study, context }) => ({ study, context })))}
      times={times} timesHere={timesHere}
      inside={fundMap(code)}
      about={fundAbout(code, line)}
      // Prices that may not be shown are said once, by the first chapter.
      related={money.then((asked) => fundRelated(code, asked, traded)).then((answer) => (answer.state === 'refused' ? { state: 'ready', data: null } : answer))}
    />
  )
}
