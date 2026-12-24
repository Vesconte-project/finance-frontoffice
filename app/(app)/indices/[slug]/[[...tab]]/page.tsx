import type { Metadata } from 'next'
import { instrumentMetadata, instrumentPage, type InstrumentPageProps } from '@/components/instruments/InstrumentRoute'
import source from '@/components/instruments/pages/equity-index'

export async function generateMetadata({ params }: InstrumentPageProps): Promise<Metadata> {
  const { title, robots } = await instrumentMetadata(source, params)
  return { title, robots }
}

export default instrumentPage(source)
