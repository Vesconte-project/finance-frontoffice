import { Suspense } from 'react'
import YieldsCurve from '@/components/instruments/bonds/YieldsCurve'
import YieldsOverview from '@/components/instruments/bonds/YieldsOverview'
import YieldsStocks from '@/components/instruments/bonds/YieldsStocks'
import type { InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/components/instruments/examples/source'
import { CURVE, IDENTITY, MATURITY_VIEW, NEIGHBOUR_OPTIONS, OVERVIEW, STOCKS, YIELDS_CHOICES } from '@/lib/instruments/examples/yields'

/** Government bonds, on invented figures. */
const pages: InstrumentContents = {
  'united-states': {
    identity: IDENTITY, choices: YIELDS_CHOICES,
    tabs: {
      overview: () => <Suspense><YieldsOverview data={OVERVIEW} maturityView={MATURITY_VIEW} neighbours={NEIGHBOUR_OPTIONS} /></Suspense>,
      curve: () => <Suspense><YieldsCurve data={CURVE} /></Suspense>,
      stocks: () => <Suspense><YieldsStocks data={STOCKS} maturityView={MATURITY_VIEW} /></Suspense>,
    },
  },
}

export default exampleSource('yields', pages)
