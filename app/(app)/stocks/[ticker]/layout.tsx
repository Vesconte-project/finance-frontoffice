import { instrumentLayout, tickerMetadata } from '@/components/instruments/InstrumentRoute'
import source from '@/components/instruments/pages/stocks'

export const generateMetadata = tickerMetadata
export default instrumentLayout(source)
