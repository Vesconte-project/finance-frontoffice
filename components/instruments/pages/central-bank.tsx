import { BeingBuiltTab, findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { CycleActions, CyclesBlock, MovesBlock, RatesBlock, SharesBlock, StudyChapter } from '@/components/instruments/pages/bank-tabs'
import { BankDecisions, NextMeeting } from '@/components/instruments/pages/decisions'
import { RateHistory, RatePath, RatePaths } from '@/components/instruments/pages/forecasts'
import { RateProbabilities } from '@/components/instruments/pages/probabilities'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { havePath } from '@/lib/instruments/forecasts'
import { instrumentForecasts } from '@/lib/instruments/forecasts-source'
import { instrumentHref } from '@/lib/instruments/href'
import { haveMeetings } from '@/lib/instruments/meetings'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { rateProbabilities } from '@/lib/instruments/probabilities-source'
import { bankMoves, bankRates, bankStudy, findBank } from '@/lib/instruments/rates-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

/** Every figure is the backend's. What it has nothing for yet says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  // Asked beside the band's figures, so that the page is laid out with it.
  const next = instrumentEvents(`central-bank:${slug}`, null, 'meetings'), found = await findBank(slug)
  if (!found) return findBeingBuilt('central-bank', slug)
  const { id, name, study, late } = found, here = { name, page: instrumentHref('central-bank', slug) }, { overview, 'rate-changes': changes, path } = BEING_BUILT['central-bank']
  const due = await inHand(next), labelsOf = (came: Awaited<typeof next>): Record<string, string> => (came.state === 'ready' && haveMeetings(came.data) ? { 'rate-changes': 'Decisions' } : {})
  return {
    ...(due ? { labels: labelsOf(due) } : { laterLabels: next.then(labelsOf) }),
    identity: { kind: 'central-bank', name, code: null, line: study?.line ?? 'Central bank', value: study?.value ?? null, change: study?.change ?? null, follows: 'tab', late },
    says: () => ({ option: null, study: bankStudy(id) }),
    tabs: {
      overview: async (view) => {
        const answer = bankStudy(id), at = { ...here, first: answer }, moves = bankMoves(id), rates = bankRates(id), times = timesOf('central-bank', id), timesHere = await inHand(times)
        // The name of a tab is of today; the day of the next meeting, of the day the page is read on.
        const coming = view.known ? { events: instrumentEvents(id, view.known, 'meetings') } : { events: next, here: due }
        return (
          <BeingBuiltTab
            tab={overview} name={name}
            real={{
              study: { whole: (waiting) => <StudyChapter {...here} study={answer} label={study?.label ?? 'Policy rate'} waiting={waiting} /> },
              falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
              returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
              decisions: { blocks: { 'Next meeting': (waiting) => <NextMeeting {...at} {...coming} waiting={waiting} />, 'Rate moves by bank': () => <MovesBlock {...at} moves={moves} /> } },
              turns: { measure: FUNDAMENTALS_MEASURES.revenue, actions: <CycleActions {...at} study={answer} />, blocks: { 'Policy rate': () => <CyclesBlock {...at} study={answer} />, 'World shares': (waiting) => <SharesBlock {...at} study={answer} waiting={waiting} /> } },
              related: { blocks: { 'Related central banks': () => <RatesBlock {...at} rates={rates} own={id} /> } },
            }}
            foot={<SourceLines answers={[answer, times, moves, rates, coming.events]}>Changes are worked out from the published rates.</SourceLines>}
          />
        )
      },
      'rate-changes': async (view) => {
        const events = instrumentEvents(id, view.known ?? null), page = instrumentHref('central-bank', slug, 'rate-changes'), here = await inHand(events)
        return <BeingBuiltTab tab={changes} name={name} real={{ lead: { blocks: { 'Rate changes': (waiting) => <BankDecisions name={name} page={page} events={events} here={here} waiting={waiting} /> } } }} foot={<SourceLines answers={[events]} />} />
      },
      path: async (view) => {
        const forecasts = instrumentForecasts(id, view.known ?? null), chances = rateProbabilities(id, view.known ?? null), [here, likely] = await Promise.all([inHand(forecasts), inHand(chances)])
        const at = { name, page: instrumentHref('central-bank', slug, 'path'), forecasts, here }, without = here?.state === 'ready' && !havePath(here.data)
        return (
          <BeingBuiltTab
            tab={path} name={name}
            real={{
              ...(without ? {} : {
                lead: { blocks: { 'Expected rate path': (waiting) => <RatePath {...at} waiting={waiting} /> } },
                before: { blocks: { 'Expected rate history': (waiting) => <RateHistory {...at} waiting={waiting} /> } },
                past: { blocks: { 'Past paths': (waiting) => <RatePaths {...at} waiting={waiting} /> } },
              }),
              ...(likely?.state === 'ready' && !likely.data ? {} : { outcomes: { blocks: { 'Rate probabilities': (waiting) => <RateProbabilities name={name} page={at.page} first={forecasts} chances={chances} here={likely} waiting={waiting} /> } } }),
            }}
            foot={<SourceLines answers={[...(without ? [] : [forecasts]), chances]} />}
          />
        )
      },
    },
  }
}

const source: InstrumentSource = { kind: 'central-bank', find }
export default source
