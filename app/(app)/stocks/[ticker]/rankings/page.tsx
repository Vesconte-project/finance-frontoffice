import CompanyRankings from '@/components/instruments/pages/company-rankings'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'rankings', CompanyRankings)
export const generateMetadata = tab.metadata
export default tab.Page
