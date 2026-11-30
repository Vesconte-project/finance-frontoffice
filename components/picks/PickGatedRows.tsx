import Link from 'next/link'
import type { CSSProperties } from 'react'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import styles from './Rankings.module.css'

/**
 * The ranking a reader is not entitled to: its silhouette, with the catalog's
 * `picks.locked-rows` prompt on top.
 *
 * The ghost rows are built from nothing: no rank, no blurred real data and no
 * hidden data behind them, because the rows they stand for were dropped
 * server-side in `lib/picks-access.ts` — `lockedCount` is a number, not a list.
 */
export default function PickGatedRows({
  lockedCount,
  totalRanked,
}: {
  lockedCount: number
  totalRanked: number
}) {
  if (lockedCount <= 0) return null

  const ghosts = Math.min(lockedCount, 6)

  return (
    <div className={styles.locked} data-picks-locked="">
      <ul className={styles.ghostList} aria-hidden="true">
        {Array.from({ length: ghosts }, (_, index) => (
          <li key={index} className={styles.ghost} style={{ '--i': index } as CSSProperties}>
            <span className={styles.ghostBar} style={{ width: '1.25rem' }} />
            <span style={{ display: 'grid', gap: '0.5rem' }}>
              <span className={styles.ghostBar} style={{ width: '3.5rem' }} />
              <span className={styles.ghostBar} style={{ width: '8rem', height: '0.5rem' }} />
            </span>
            <span className={styles.ghostParts}>
              <span className={styles.ghostBar} style={{ height: '0.375rem' }} />
              <span className={styles.ghostBar} style={{ height: '0.375rem' }} />
              <span className={styles.ghostBar} style={{ height: '0.375rem' }} />
            </span>
            <span className={styles.ghostBar} style={{ width: '2rem', justifySelf: 'end' }} />
          </li>
        ))}
      </ul>

      <div className={styles.gate}>
        <StatePrompt
          id="picks.locked-rows"
          params={{ count: totalRanked }}
          actions={(copy) => (
            <>
              <Link href="/pricing" data-analytics-id="picks_locked_pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>
                {copy.primary}
              </Link>
              <Link href="/picks/weekly" data-analytics-id="picks_locked_weekly" className={buttonClass({ variant: 'ghost', size: 'sm' })}>
                {copy.secondary}
              </Link>
            </>
          )}
        />
      </div>
    </div>
  )
}
