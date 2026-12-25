import { BeingBuiltTab, findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { CycleActions, CyclesBlock, MovesBlock, RatesBlock, StudyChapter } from '@/components/instruments/pages/bank-tabs'
import { RateChanges } from '@/components/instruments/pages/events'
import { RateHistory, RatePath, RatePaths } from '@/components/instruments/pages/forecasts'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { havePath } from '@/lib/instruments/forecasts'
import { instrumentForecasts } from '@/lib/instruments/forecasts-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { bankMoves, bankRates, bankStudy, findBank } from '@/lib/instruments/rates-source'

/** Every figure is the backend's. What it has nothing for yet says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findBank(slug)
  if (!found) return findBeingBuilt('central-bank', slug)
  const { id, name, study, late } = found, here = { name, page: instrumentHref('central-bank', slug) }, { overview, 'rate-changes': changes, path } = BEING_BUILT['central-bank']
  return {
    identity: { kind: 'central-bank', name, code: null, line: study?.line ?? 'Central bank', value: study?.value ?? null, change: study?.change ?? null, follows: 'tab', late },
    says: () => ({ option: null, study: bankStudy(id) }),
    tabs: {
      overview: () => {
        const answer = bankStudy(id), at = { ...here, first: answer }, moves = bankMoves(id), rates = bankRates(id)
        return (
          <BeingBuiltTab
            tab={overview} name={name}
            real={{
              study: { whole: (waiting) => <StudyChapter {...here} study={answer} label={study?.label ?? 'Policy rate'} waiting={waiting} /> },
              decisions: { blocks: { 'Rate moves by bank': () => <MovesBlock {...at} moves={moves} /> } },
              turns: { measure: FUNDAMENTALS_MEASURES.revenue, actions: <CycleActions {...at} study={answer} />, blocks: { 'Policy rate': () => <CyclesBlock {...at} study={answer} /> } },
              related: { blocks: { 'Related central banks': () => <RatesBlock {...at} rates={rates} own={id} /> } },
            }}
            foot={<SourceLines answers={[answer, moves, rates]}>Changes are worked out from the published rates.</SourceLines>}
          />
        )
      },
      'rate-changes': (view) => {
        const events = instrumentEvents(id, view.known ?? null), page = instrumentHref('central-bank', slug, 'rate-changes')
        return <BeingBuiltTab tab={changes} name={name} real={{ lead: { blocks: { 'Rate changes': (waiting) => <RateChanges name={name} page={page} events={events} waiting={waiting} /> } } }} foot={<SourceLines answers={[events]} />} />
      },
      path: async (view) => {
        const forecasts = instrumentForecasts(id, view.known ?? null), here = await inHand(forecasts), at = { name, page: instrumentHref('central-bank', slug, 'path'), forecasts, here }
        if (here?.state === 'ready' && !havePath(here.data)) return <BeingBuiltTab tab={path} name={name} />
        return (
          <BeingBuiltTab
            tab={path} name={name}
            real={{
              lead: { blocks: { 'Expected rate path': (waiting) => <RatePath {...at} waiting={waiting} /> } },
              before: { blocks: { 'Expected rate history': (waiting) => <RateHistory {...at} waiting={waiting} /> } },
              past: { blocks: { 'Past paths': (waiting) => <RatePaths {...at} waiting={waiting} /> } },
            }}
            foot={<SourceLines answers={[forecasts]} />}
          />
        )
      },
    },
  }
}

const source: InstrumentSource = { kind: 'central-bank', find }
export default source
