import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { PORTUGAL } from '@/lib/qa/instruments/shell'

/** The frame around an example, until this kind's page replaces the file. */
const boards: InstrumentBoards = {
  portugal: {
    identity: PORTUGAL.identity,
    tabs: {
      overview: () => (
        <InstrumentPage
          facts={PORTUGAL.facts}
          lead={(
            <InstrumentPanel title="Largest companies" meta="Share of their market value">
              <RankedBars ariaLabel="Largest companies" unit={{ kind: 'percent' }} rows={PORTUGAL.companies} />
            </InstrumentPanel>
          )}
          rail={<ConnectedTo connections={PORTUGAL.connections} miniPeriod="12 months" />}
        />
      ),
    },
  },
}

export default boards
