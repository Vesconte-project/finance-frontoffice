import source from '@/components/instruments/pages/stocks'
import { tickerTab } from '@/components/instruments/InstrumentRoute'

const tab = tickerTab(source, 'holdings')
export const generateMetadata = tab.metadata
export default tab.Page
