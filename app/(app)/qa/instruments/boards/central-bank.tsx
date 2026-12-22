import ConnectedTo from '@/components/instruments/ConnectedTo'
import BankOverview from '@/components/instruments/economy/BankOverview'
import BankPath from '@/components/instruments/economy/BankPath'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { FED_BESIDE as beside } from '@/lib/qa/instruments/choices'
import { FED_CONNECTIONS, FED_FACTS, FED_IDENTITY, FED_OVERVIEW, FED_PATH } from '@/lib/qa/instruments/central-bank'

const boards: InstrumentBoards = {
  'federal-reserve': {
    identity: FED_IDENTITY,
    tabs: {
      overview: () => <BankOverview data={FED_OVERVIEW} facts={FED_FACTS} besideChoice={beside} rail={<ConnectedTo connections={FED_CONNECTIONS} miniPeriod="12 months" />} />,
      path: () => <BankPath data={FED_PATH} />,
    },
  },
}

export default boards
