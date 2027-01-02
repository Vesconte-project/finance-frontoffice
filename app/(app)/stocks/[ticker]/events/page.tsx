import CompanyEvents from '@/components/instruments/pages/company-events'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'events', CompanyEvents)
export const generateMetadata = tab.metadata
export default tab.Page
