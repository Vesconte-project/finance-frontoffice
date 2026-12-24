import Skeleton from '@/components/ui/Skeleton'
import WatchlistSkeleton from '@/components/watched/WatchlistSkeleton'
import personal from '@/components/dashboard/Personal.module.css'
import styles from '@/components/dashboard/Watchlist.module.css'
import { surfaceAccess } from '@/lib/surface-access'

/** The watchlist's shape while it loads: heading, the sort, then rows with their roses beside the panel. */
export default async function WatchlistLoading() {
  // The page's own question (page.tsx): what stands here has the shape of what comes.
  if ((await surfaceAccess('/companies')).state === 'open') return <WatchlistSkeleton />
  return (
    <div aria-busy="true" data-watchlist-loading="">
      <div className={personal.head}>
        <Skeleton className="h-9 w-40" />
      </div>
      <div className={styles.profiles}>
        <Skeleton className="mb-5 h-10 w-80 max-w-full rounded-full" />
        <div className={styles.profilesBody}>
          <div className={styles.listFrame}>
            <div className={styles.list}>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className={styles.row}>
                  <Skeleton className="size-12 rounded-full [grid-area:rose]" />
                  <Skeleton className="h-5 w-40 max-w-full [grid-area:id]" />
                  <Skeleton className="h-4 w-12 justify-self-end [grid-area:date]" />
                </div>
              ))}
            </div>
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    </div>
  )
}
