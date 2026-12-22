import SeriesChart from '@/components/charts/SeriesChart'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { CONNECTIONS, OIL } from '@/lib/qa/instruments/shell'

/** The frame around an example, until this kind's page replaces the file. */
const boards: InstrumentBoards = {
  'crude-oil': {
    identity: OIL.identity,
    tabs: {
      overview: () => (
        <InstrumentPage
          facts={OIL.facts}
          lead={(
            <InstrumentPanel title="Price" meta="US$ per barrel">
              <SeriesChart ariaLabel="Price" unit={{ kind: 'money', currency: 'USD' }} series={OIL.series} ranges={OIL.ranges} defaultRange="10Y" />
            </InstrumentPanel>
          )}
          rail={<ConnectedTo connections={CONNECTIONS.filter((item) => item.kind !== 'commodity')} miniPeriod="12 months" />}
        />
      ),
    },
  },
}

export default boards
