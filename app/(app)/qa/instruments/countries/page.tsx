import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import styles from '../Boards.module.css'
import CountriesBoard from './CountriesBoard'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Countries', robots: { index: false, follow: false } }

export default function CountriesBoardPage() {
  if (!stateGalleryEnabled()) notFound()
  return (
    <div className={layout.page}>
      <div className={layout.content}><CountriesBoard /></div>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
