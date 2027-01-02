import CompanyFundamentals from '@/components/instruments/pages/company-fundamentals'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'fundamentals', CompanyFundamentals)
export const generateMetadata = tab.metadata
export default tab.Page
