import Skeleton from '@/components/ui/Skeleton'
import styles from '@/components/dashboard/Personal.module.css'

/** The watchlist's shape while it loads: heading, then rows on hairlines. */
export default function WatchlistLoading() {
  return (
    <div aria-busy="true" data-watchlist-loading="">
      <div className={styles.head}>
        <Skeleton className="h-9 w-40" />
      </div>
      <div className={styles.table}>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className={styles.row}>
            <Skeleton className="h-5 w-48 max-w-full [grid-area:identity]" />
            <Skeleton className="h-4 w-12 [grid-area:date] justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  )
}
