import IndicatorMarkets from '@/components/instruments/economy/IndicatorMarkets'
import IndicatorOverview from '@/components/instruments/economy/IndicatorOverview'
import IndicatorReleases from '@/components/instruments/economy/IndicatorReleases'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { INFLATION_BESIDE as beside, INFLATION_KNOWN_ON as known } from '@/lib/qa/instruments/choices'
import {
  INFLATION_CALENDARS, INFLATION_CLIMATES, INFLATION_CONNECTIONS, INFLATION_IDENTITY, INFLATION_KNOWN, INFLATION_MARKETS, INFLATION_MENTIONS, INFLATION_OVERVIEWS, INFLATION_RELEASES, MOVED_ASSETS,
} from '@/lib/qa/instruments/macro'

const HEADLINES = Object.fromEntries(Object.entries(INFLATION_OVERVIEWS).map(([key, view]) => [key, view.lines.change.headline]))

const boards: InstrumentBoards = {
  'us-inflation': {
    identity: INFLATION_IDENTITY,
    tabs: {
      overview: () => (
        <IndicatorOverview overviews={INFLATION_OVERVIEWS} known={INFLATION_KNOWN} connections={INFLATION_CONNECTIONS} besideChoice={beside} knownChoice={known} own="us" />
      ),
      releases: () => <IndicatorReleases releases={INFLATION_RELEASES} lines={HEADLINES} calendars={INFLATION_CALENDARS} knownChoice={known} />,
      markets: () => <IndicatorMarkets markets={INFLATION_MARKETS} assets={MOVED_ASSETS} mentions={INFLATION_MENTIONS} climates={INFLATION_CLIMATES} knownChoice={known} />,
    },
  },
}

export default boards
