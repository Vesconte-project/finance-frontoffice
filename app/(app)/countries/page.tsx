import type { Metadata } from 'next'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import styles from '@/components/instruments/country/Country.module.css'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { COUNTRIES_BEING_BUILT } from '@/lib/instruments/being-built'

export const metadata: Metadata = { title: 'Countries', robots: { index: false, follow: false } }

/** Every country at once. The drawn page is `components/instruments/country/Countries.tsx`, which the gallery shows. */
export default function CountriesPage() {
  return (
    <div className={layout.content}>
      <header className={styles.top}>
        <div className={styles.title}><h1>Countries</h1><BeingBuiltBadge /></div>
      </header>
      <BeingBuiltTab tab={COUNTRIES_BEING_BUILT} name="Countries" />
    </div>
  )
}
