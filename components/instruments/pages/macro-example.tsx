import IndicatorMarkets from '@/components/instruments/economy/IndicatorMarkets'
import IndicatorOverview from '@/components/instruments/economy/IndicatorOverview'
import IndicatorReleases from '@/components/instruments/economy/IndicatorReleases'
import type { InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/lib/instruments/examples/source'
import {
  INFLATION_CALENDARS, INFLATION_CHOICES, INFLATION_CLIMATES, INFLATION_CONNECTIONS, INFLATION_IDENTITY, INFLATION_KNOWN, INFLATION_KNOWN_ON as known, INFLATION_MARKETS, INFLATION_MENTIONS, INFLATION_OVERVIEWS, INFLATION_RELEASES, INFLATION_SHARES, MOVED_ASSETS,
} from '@/lib/instruments/examples/macro'

const HEADLINES = Object.fromEntries(Object.entries(INFLATION_KNOWN).map(([key, view]) => [key, view.study.series[0]]))

const pages: InstrumentContents = {
  'us-inflation': {
    identity: INFLATION_IDENTITY, choices: INFLATION_CHOICES,
    tabs: {
      overview: () => (
        <IndicatorOverview overviews={INFLATION_OVERVIEWS} known={INFLATION_KNOWN} shares={INFLATION_SHARES} connections={INFLATION_CONNECTIONS} knownChoice={known} own="us" />
      ),
      releases: () => <IndicatorReleases releases={INFLATION_RELEASES} lines={HEADLINES} calendars={INFLATION_CALENDARS} knownChoice={known} />,
      markets: () => <IndicatorMarkets markets={INFLATION_MARKETS} assets={MOVED_ASSETS} mentions={INFLATION_MENTIONS} climates={INFLATION_CLIMATES} knownChoice={known} />,
    },
  },
}

export default exampleSource('macro', pages)
