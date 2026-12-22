import SeriesChart from '@/components/charts/SeriesChart'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { FUND } from '@/lib/qa/instruments/shell'

/** The frame around an example, until this kind's page replaces the file. */
const boards: InstrumentBoards = {
  'qawld': {
    identity: FUND.identity,
    tabs: {
      overview: () => (
        <InstrumentPage
          facts={FUND.facts}
          lead={(
            <InstrumentPanel title="Price and payouts" meta="Change in US$">
              <SeriesChart ariaLabel="Price and payouts" unit={{ kind: 'percent' }} series={FUND.series} ranges={FUND.ranges} defaultRange="10Y" />
            </InstrumentPanel>
          )}
          rail={<ConnectedTo connections={FUND.connections} miniPeriod="12 months" />}
        />
      ),
    },
  },
}

export default boards
