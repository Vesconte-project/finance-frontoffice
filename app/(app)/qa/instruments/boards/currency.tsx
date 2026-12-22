import SeriesChart from '@/components/charts/SeriesChart'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { CONNECTIONS, EURO } from '@/lib/qa/instruments/shell'

/** The frame around an example, until this kind's page replaces the file. */
const boards: InstrumentBoards = {
  'euro': {
    identity: EURO.identity,
    tabs: {
      overview: () => (
        <InstrumentPage
          facts={EURO.facts}
          lead={(
            <InstrumentPanel title="Rate" meta="US dollars for 1 euro">
              <SeriesChart ariaLabel="Rate" unit={{ kind: 'rate', currency: 'USD' }} series={EURO.series} ranges={EURO.ranges} defaultRange="10Y" />
            </InstrumentPanel>
          )}
          rail={<ConnectedTo connections={CONNECTIONS.filter((item) => item.kind !== 'currency')} miniPeriod="12 months" />}
        />
      ),
    },
  },
}

export default boards
