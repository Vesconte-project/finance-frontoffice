import CompanyOwnership from '@/components/instruments/pages/company-ownership'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'ownership', CompanyOwnership)
export const generateMetadata = tab.metadata
export default tab.Page
