import { Suspense } from 'react'
import EventList from '@/components/instruments/EventList'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import BankOverview from '@/components/instruments/economy/BankOverview'
import BankPath from '@/components/instruments/economy/BankPath'
import type { InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/components/instruments/examples/source'
import { FED_CHANGES, FED_CONNECTIONS, FED_IDENTITY, FED_OVERVIEW, FED_PATH } from '@/lib/instruments/examples/central-bank'

const pages: InstrumentContents = {
  'federal-reserve': {
    identity: FED_IDENTITY,
    tabs: {
      overview: () => <Suspense><BankOverview data={FED_OVERVIEW} connections={FED_CONNECTIONS} /></Suspense>,
      'rate-changes': () => <InstrumentPage lead={<InstrumentPanel title="Rate changes"><EventList label="Rate changes" rows={FED_CHANGES} heads={['In force since', 'Change', 'Rate']} first={8} wide={12} /></InstrumentPanel>} />,
      path: () => <BankPath data={FED_PATH} />,
    },
  },
}

export default exampleSource('central-bank', pages)
