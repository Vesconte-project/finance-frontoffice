import CompanyOverview from '@/components/instruments/pages/company-overview'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'overview', CompanyOverview)
export const dynamic = 'force-dynamic'
export const generateMetadata = tab.metadata
export default tab.Page
