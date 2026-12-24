'use client'

import Lead from '@/components/companies/Lead'
import companies from '@/components/companies/Companies.module.css'
import Skeleton from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'
import { TITLE } from '@/lib/watched/words'
import styles from './Watchlist.module.css'

const ROWS = 6

/** The place of the title, the figures and the companies while the list is read. */
export default function WatchlistSkeleton() {
  return (
    <div className={cn(companies.stage, styles.stage)} aria-busy="true" data-companies-stage="" data-watchlist-loading="">
      <div className={cn(companies.board, styles.board)} data-phase="blank">
        <div className={companies.page}>
          <Lead title={TITLE}>{null}</Lead>
          <div className={styles.waiting} />
          <div className={styles.tree}>
            {Array.from({ length: ROWS }, (_, index) => (
              <div key={index} className={styles.skeletonRow}>
                <Skeleton className="h-5 w-40 max-w-full" />
                <Skeleton className="h-4 w-14 justify-self-end" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
