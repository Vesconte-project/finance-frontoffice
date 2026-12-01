import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { picksSignInHref, type PickReadingKey } from '@/lib/picks-content'
import styles from './Rankings.module.css'

/**
 * The part of a ranking a reader is not entitled to: the catalog's
 * `picks.locked-rows` prompt in its place, with the count and nothing else.
 * No placeholder rows: the rows it stands for were dropped server-side in
 * `lib/picks-access.ts` (`lockedCount` is a number, not a list), so there is
 * nothing to draw. A signed-out reader is offered "Sign in" back to this
 * ranking as the second action, a signed-in one the free weekly picks.
 */
export default function PickGatedRows({
  reading,
  lockedCount,
  totalRanked,
  signedOut,
}: {
  reading: PickReadingKey
  lockedCount: number
  totalRanked: number
  signedOut: boolean
}) {
  if (lockedCount <= 0) return null

  return (
    <div className={styles.state} data-picks-locked="">
      <StatePrompt
        id={signedOut ? 'picks.locked-rows.signed-out' : 'picks.locked-rows'}
        params={{ count: totalRanked }}
        headingLevel="h2"
        actions={(copy) => (
          <>
            <Link href="/pricing" data-analytics-id="picks_locked_pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>
              {copy.primary}
            </Link>
            {signedOut ? (
              <Link href={picksSignInHref(reading)} data-analytics-id="picks_locked_sign_in" className={buttonClass({ variant: 'ghost', size: 'sm' })}>
                {copy.secondary}
              </Link>
            ) : (
              <Link href="/picks/weekly" data-analytics-id="picks_locked_weekly" className={buttonClass({ variant: 'ghost', size: 'sm' })}>
                {copy.secondary}
              </Link>
            )}
          </>
        )}
      />
    </div>
  )
}
