import CompanyRelationships from '@/components/instruments/pages/company-relationships'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'relationships', CompanyRelationships)
export const dynamic = 'force-dynamic'
export const generateMetadata = tab.metadata
export default tab.Page
