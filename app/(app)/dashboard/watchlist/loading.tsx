import Skeleton from '@/components/ui/Skeleton'
import personal from '@/components/dashboard/Personal.module.css'

/** The watchlist's shape while it loads, the same for the list with its scores and for the one with its figures: heading, the order, then rows. */
export default function WatchlistLoading() {
  return (
    <div aria-busy="true" data-watchlist-loading="">
      <div className={personal.head}>
        <Skeleton className="h-9 w-40" />
      </div>
      <Skeleton className="mb-5 h-10 w-80 max-w-full rounded-full" />
      <div className="border-t border-[var(--line)]">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex h-[4.5rem] items-center justify-between gap-6 border-b border-[var(--line-soft)]">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </div>
  )
}
