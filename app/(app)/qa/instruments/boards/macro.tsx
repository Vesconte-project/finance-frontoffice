import SeriesChart from '@/components/charts/SeriesChart'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { CONNECTIONS, INFLATION } from '@/lib/qa/instruments/shell'

/** The frame around an example, until this kind's page replaces the file. */
const boards: InstrumentBoards = {
  'us-inflation': {
    identity: INFLATION.identity,
    tabs: {
      overview: () => (
        <InstrumentPage
          facts={INFLATION.facts}
          lead={(
            <InstrumentPanel title="Change over 12 months" meta="Monthly">
              <SeriesChart ariaLabel="Change over 12 months" unit={{ kind: 'percent' }} series={INFLATION.series} ranges={INFLATION.ranges} defaultRange="10Y" gaps={INFLATION.gaps} reference={INFLATION.reference} />
            </InstrumentPanel>
          )}
          rail={<ConnectedTo connections={CONNECTIONS.filter((item) => item.kind !== 'macro')} miniPeriod="12 months" />}
        />
      ),
    },
  },
}

export default boards
