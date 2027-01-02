import CompanyBusiness from '@/components/instruments/pages/company-business'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'business', CompanyBusiness)
export const generateMetadata = tab.metadata
export default tab.Page
