import Skeleton from '@/components/ui/Skeleton'
import styles from '@/components/dashboard/Personal.module.css'

/** Saved research's shape while it loads: heading, then one line per question. */
export default function SavedResearchLoading() {
  return (
    <div aria-busy="true" data-saved-research-loading="">
      <div className={styles.head}>
        <Skeleton className="h-9 w-56" />
      </div>
      <div className={styles.runsFrame}>
        <div className={styles.runs}>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className={styles.run}>
              <Skeleton className="h-4 w-32 [grid-area:when]" />
              <Skeleton className="h-5 w-full [grid-area:question]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
