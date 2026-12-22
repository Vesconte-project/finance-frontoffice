import { Suspense } from 'react'
import ViewControls from '@/components/charts/ViewControls'
import YieldsCurve from '@/components/instruments/bonds/YieldsCurve'
import YieldsOverview from '@/components/instruments/bonds/YieldsOverview'
import YieldsStocks from '@/components/instruments/bonds/YieldsStocks'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { AGAINST_VIEW, CURVE, IDENTITY, MATURITY_VIEW, OVERVIEW, STOCKS } from '@/lib/qa/instruments/yields'

/** Government bonds, on invented figures. */
const boards: InstrumentBoards = {
  'united-states': {
    identity: IDENTITY,
    control: <ViewControls views={[MATURITY_VIEW, AGAINST_VIEW]} />,
    tabs: {
      overview: () => <Suspense><YieldsOverview data={OVERVIEW} maturityView={MATURITY_VIEW} againstView={AGAINST_VIEW} /></Suspense>,
      curve: () => <YieldsCurve data={CURVE} />,
      stocks: () => <Suspense><YieldsStocks data={STOCKS} maturityView={MATURITY_VIEW} /></Suspense>,
    },
  },
}

export default boards
