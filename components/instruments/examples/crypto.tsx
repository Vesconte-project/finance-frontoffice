import CoinFunds from '@/components/instruments/economy/CoinFunds'
import CoinOverview from '@/components/instruments/economy/CoinOverview'
import type { InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/components/instruments/examples/source'
import { BITCOIN_CHOICES, BITCOIN_CONNECTIONS, BITCOIN_FUNDS, BITCOIN_IDENTITY, BITCOIN_OVERVIEW } from '@/lib/instruments/examples/crypto'

const pages: InstrumentContents = {
  bitcoin: {
    identity: BITCOIN_IDENTITY, choices: BITCOIN_CHOICES,
    tabs: {
      overview: () => <CoinOverview data={BITCOIN_OVERVIEW} name="Bitcoin" own="USD" connections={BITCOIN_CONNECTIONS} />,
      'funds-companies': () => <CoinFunds data={BITCOIN_FUNDS} name="Bitcoin" />,
    },
  },
}

export default exampleSource('crypto', pages)
