import TabViews from '@/components/instruments/economy/TabViews'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import IndicatorMarkets from '@/components/instruments/economy/IndicatorMarkets'
import IndicatorOverview from '@/components/instruments/economy/IndicatorOverview'
import IndicatorReleases from '@/components/instruments/economy/IndicatorReleases'
import { besideChoice, knownOnChoice } from '@/lib/instruments/view-choices'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import {
  INFLATION_CALENDAR, INFLATION_CLIMATES, INFLATION_CONNECTIONS, INFLATION_IDENTITY, INFLATION_KNOWN, INFLATION_MARKETS, INFLATION_MENTIONS, INFLATION_OVERVIEW, INFLATION_RELEASES, KNOWN_DATES, MOVED_ASSETS,
} from '@/lib/qa/instruments/macro'

const beside = besideChoice(Object.entries(INFLATION_OVERVIEW.beside).map(([value, line]) => ({ value, label: line.label })))
const known = knownOnChoice(KNOWN_DATES)

const boards: InstrumentBoards = {
  'us-inflation': {
    identity: INFLATION_IDENTITY,
    control: <TabViews first={[beside, known]} tabs={{ releases: [known], markets: [known] }} />,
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
