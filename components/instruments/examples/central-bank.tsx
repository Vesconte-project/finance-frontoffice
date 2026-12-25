import { Suspense } from 'react'
import BankOverview from '@/components/instruments/economy/BankOverview'
import BankPath from '@/components/instruments/economy/BankPath'
import type { InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/components/instruments/examples/source'
import { FED_CONNECTIONS, FED_IDENTITY, FED_OVERVIEW, FED_PATH } from '@/lib/instruments/examples/central-bank'

const pages: InstrumentContents = {
  'federal-reserve': {
    identity: FED_IDENTITY,
    tabs: {
      overview: () => <Suspense><BankOverview data={FED_OVERVIEW} connections={FED_CONNECTIONS} /></Suspense>,
      path: () => <BankPath data={FED_PATH} />,
    },
  },
}

export default exampleSource('central-bank', pages)
