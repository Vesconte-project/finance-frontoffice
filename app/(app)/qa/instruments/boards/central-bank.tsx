import TabViews from '@/components/instruments/economy/TabViews'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import BankOverview from '@/components/instruments/economy/BankOverview'
import BankPath from '@/components/instruments/economy/BankPath'
import { besideChoice } from '@/lib/instruments/view-choices'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { FED_CONNECTIONS, FED_FACTS, FED_IDENTITY, FED_OVERVIEW, FED_PATH } from '@/lib/qa/instruments/central-bank'

const beside = besideChoice(Object.entries(FED_OVERVIEW.others).map(([value, line]) => ({ value, label: line.label })))

const boards: InstrumentBoards = {
  'federal-reserve': {
    identity: FED_IDENTITY,
    control: <TabViews first={[beside]} tabs={{ path: null }} />,
    tabs: {
      overview: () => <BankOverview data={FED_OVERVIEW} facts={FED_FACTS} besideChoice={beside} rail={<ConnectedTo connections={FED_CONNECTIONS} miniPeriod="12 months" />} />,
      path: () => <BankPath data={FED_PATH} />,
    },
  },
}

export default boards
