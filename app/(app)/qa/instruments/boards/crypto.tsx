import CoinFunds from '@/components/instruments/economy/CoinFunds'
import CoinOverview from '@/components/instruments/economy/CoinOverview'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { BITCOIN_CONNECTIONS, BITCOIN_FUNDS, BITCOIN_IDENTITY, BITCOIN_OVERVIEW } from '@/lib/qa/instruments/crypto'

const boards: InstrumentBoards = {
  bitcoin: {
    identity: BITCOIN_IDENTITY,
    tabs: {
      overview: () => <CoinOverview data={BITCOIN_OVERVIEW} name="Bitcoin" own="USD" connections={BITCOIN_CONNECTIONS} />,
      'funds-companies': () => <CoinFunds data={BITCOIN_FUNDS} name="Bitcoin" />,
    },
  },
}

export default boards
