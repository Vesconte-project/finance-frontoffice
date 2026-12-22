import ConnectedTo from '@/components/instruments/ConnectedTo'
import IndicatorMarkets from '@/components/instruments/economy/IndicatorMarkets'
import IndicatorOverview from '@/components/instruments/economy/IndicatorOverview'
import IndicatorReleases from '@/components/instruments/economy/IndicatorReleases'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { INFLATION_BESIDE as beside, INFLATION_KNOWN_ON as known } from '@/lib/qa/instruments/choices'
import {
  INFLATION_CALENDAR, INFLATION_CLIMATES, INFLATION_CONNECTIONS, INFLATION_IDENTITY, INFLATION_KNOWN, INFLATION_MARKETS, INFLATION_MENTIONS, INFLATION_OVERVIEW, INFLATION_RELEASES, MOVED_ASSETS,
} from '@/lib/qa/instruments/macro'

const boards: InstrumentBoards = {
  'us-inflation': {
    identity: INFLATION_IDENTITY,
    tabs: {
      overview: () => (
        <IndicatorOverview
          data={INFLATION_OVERVIEW}
          known={INFLATION_KNOWN}
          besideChoice={beside}
          knownChoice={known}
          own="us"
          rail={<ConnectedTo connections={INFLATION_CONNECTIONS} miniPeriod="12 months" />}
        />
      ),
      releases: () => <IndicatorReleases releases={INFLATION_RELEASES} line={INFLATION_OVERVIEW.lines.change.headline} calendar={INFLATION_CALENDAR} knownChoice={known} />,
      markets: () => <IndicatorMarkets markets={INFLATION_MARKETS} assets={MOVED_ASSETS} mentions={INFLATION_MENTIONS} climates={INFLATION_CLIMATES} knownChoice={known} />,
    },
  },
}

export default boards
