import CompanyAiResearch from '@/components/instruments/pages/company-ai-research'
import source from '@/components/instruments/pages/company'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'ai-research', CompanyAiResearch)
export const generateMetadata = tab.metadata
export default tab.Page
