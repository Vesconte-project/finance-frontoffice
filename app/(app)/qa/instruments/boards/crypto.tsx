import ConnectedTo from '@/components/instruments/ConnectedTo'
import CoinFunds from '@/components/instruments/economy/CoinFunds'
import CoinOverview from '@/components/instruments/economy/CoinOverview'
import TabViews from '@/components/instruments/economy/TabViews'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { BITCOIN_CONNECTIONS, BITCOIN_FUNDS, BITCOIN_IDENTITY, BITCOIN_OVERVIEW, COIN_CURRENCIES } from '@/lib/qa/instruments/crypto'

const boards: InstrumentBoards = {
  bitcoin: {
    identity: BITCOIN_IDENTITY,
    control: <TabViews first={[{ param: 'currency', own: 'USD', note: 'Traded price', codes: COIN_CURRENCIES }]} tabs={{ 'funds-companies': null }} />,
    tabs: {
      overview: () => <CoinOverview data={BITCOIN_OVERVIEW} name="Bitcoin" own="USD" rail={<ConnectedTo connections={BITCOIN_CONNECTIONS} miniPeriod="12 months" />} />,
      'funds-companies': () => <CoinFunds data={BITCOIN_FUNDS} name="Bitcoin" />,
    },
  },
}

export default boards
