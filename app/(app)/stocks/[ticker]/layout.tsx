import { instrumentLayout, tickerMetadata } from '@/components/instruments/InstrumentRoute'
import source from '@/components/instruments/pages/company'

export const generateMetadata = tickerMetadata
export default instrumentLayout(source)
