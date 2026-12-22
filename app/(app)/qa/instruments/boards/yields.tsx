import { Suspense } from 'react'
import YieldsCurve from '@/components/instruments/bonds/YieldsCurve'
import YieldsOverview from '@/components/instruments/bonds/YieldsOverview'
import YieldsStocks from '@/components/instruments/bonds/YieldsStocks'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { CURVE, IDENTITY, MATURITY_VIEW, NEIGHBOUR_OPTIONS, OVERVIEW, STOCKS } from '@/lib/qa/instruments/yields'

/** Government bonds, on invented figures. */
const boards: InstrumentBoards = {
  'united-states': {
    identity: IDENTITY,
    tabs: {
      overview: () => <Suspense><YieldsOverview data={OVERVIEW} maturityView={MATURITY_VIEW} neighbours={NEIGHBOUR_OPTIONS} /></Suspense>,
      curve: () => <YieldsCurve data={CURVE} />,
      stocks: () => <Suspense><YieldsStocks data={STOCKS} maturityView={MATURITY_VIEW} /></Suspense>,
    },
  },
}

export default boards
