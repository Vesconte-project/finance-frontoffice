import CompanyFinancials from '@/components/instruments/pages/company-financials'
import source from '@/components/instruments/pages/stocks'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'financials', CompanyFinancials)
export const generateMetadata = tab.metadata
export default tab.Page
