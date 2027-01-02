import CompanyValuation from '@/components/instruments/pages/company-valuation'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'valuation', CompanyValuation)
export const generateMetadata = tab.metadata
export default tab.Page
