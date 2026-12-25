import { Suspense } from 'react'
import { BeingBuiltTab, findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import { Said } from '@/components/instruments/OfferedChoices'
import SourceLines from '@/components/instruments/SourceLines'
import { CycleActions, CyclesBlock, MovesBlock, RatesBlock, StudyChapter } from '@/components/instruments/pages/bank-tabs'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { bankMoves, bankRates, bankStudy, findBank } from '@/lib/instruments/rates-source'

/** Every figure is the backend's. What it has nothing for yet says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findBank(slug)
  if (!found) return findBeingBuilt('central-bank', slug)
  const { id, name, study } = found, here = { name, page: instrumentHref('central-bank', slug) }, { overview, path } = BEING_BUILT['central-bank']
  const said = <Suspense><Said option={null} study={bankStudy(id)} /></Suspense>
  return {
    identity: { kind: 'central-bank', name, code: null, line: study?.line ?? 'Central bank', value: study?.value ?? null, change: study?.change ?? null, follows: 'tab' },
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
            foot={<>{said}<SourceLines answers={[answer, moves, rates]}>Changes are worked out from the published rates.</SourceLines></>}
          />
        )
      },
      path: () => <BeingBuiltTab tab={path} name={name} foot={said} />,
    },
  }
}

const source: InstrumentSource = { kind: 'central-bank', find }
export default source
