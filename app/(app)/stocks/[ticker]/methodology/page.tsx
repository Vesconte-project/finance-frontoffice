import CompanyMethodology from '@/components/instruments/pages/company-methodology'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'methodology', CompanyMethodology)
export const generateMetadata = tab.metadata
export default tab.Page
