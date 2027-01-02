import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { CycleActions, CyclesBlock, FallsBlock, MovesBlock, NextMeeting, RatesBlock, ReturnsBlock, SharesBlock, StudyChapter } from '@/components/instruments/tabs/central-bank'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import type { InstrumentEvents } from '@/lib/instruments/events'
import { inHand } from '@/lib/instruments/events-source'
import { bankMoves, bankRates, bankStudy } from '@/lib/instruments/rates-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

type Props = {
  id: string
  name: string
  page: string
  /** What the bank calls its rate. */
  label: string
  /** The meetings from the day the page is read on. `here`: when they came as the page was laid out. */
  coming: { events: Promise<Answer<InstrumentEvents | null>>; here?: Answer<InstrumentEvents | null> | null }
}

export default async function CentralBankOverview({ id, name, page, label, coming }: Props) {
  const study = bankStudy(id), at = { name, page, first: study }, moves = bankMoves(id), rates = bankRates(id), times = timesOf('central-bank', id), timesHere = await inHand(times)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT['central-bank'].overview} name={name}
      real={{
        study: { whole: (waiting) => <StudyChapter name={name} page={page} study={study} label={label} waiting={waiting} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
        decisions: { blocks: { 'Next meeting': (waiting) => <NextMeeting {...at} {...coming} waiting={waiting} />, 'Rate moves by bank': () => <MovesBlock {...at} moves={moves} /> } },
        turns: { measure: MEASURES.revenue, actions: <CycleActions {...at} study={study} />, blocks: { 'Policy rate': () => <CyclesBlock {...at} study={study} />, 'World shares': (waiting) => <SharesBlock {...at} study={study} waiting={waiting} /> } },
        related: { blocks: { 'Related central banks': () => <RatesBlock {...at} rates={rates} own={id} /> } },
      }}
      foot={<SourceLines answers={[study, times, moves, rates, coming.events]}>Changes are worked out from the published rates.</SourceLines>}
    />
  )
}
