import type { Metadata } from 'next'
import { fundTabMetadata, fundTabPage, type FundProps } from '@/components/instruments/InstrumentRoute'
import source from '@/components/instruments/pages/fund'

export async function generateMetadata({ params }: FundProps): Promise<Metadata> {
  const { title, robots } = await fundTabMetadata(source, 'exposure', params)
  return { title, robots }
}

export default fundTabPage(source, 'exposure')
