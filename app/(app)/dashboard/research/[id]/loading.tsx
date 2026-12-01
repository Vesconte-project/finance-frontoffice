import Skeleton from '@/components/ui/Skeleton'
import styles from '@/components/dashboard/Personal.module.css'

/** A saved answer's shape while it loads: question, then the answer beside its sources. */
export default function SavedAnswerLoading() {
  return (
    <div className={styles.detail} aria-busy="true" data-saved-answer-loading="">
      <div className={styles.detailHead}>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-full max-w-2xl" />
      </div>
      <div className={styles.detailBody}>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  )
}
