import Link from 'next/link'
import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import { buttonClass, type ButtonClassOptions } from '@/components/ui/Button'
import { weeklyRankingPublished } from '@/lib/picks'
import type { ResolvedStateCopy } from '@/lib/state-copy'

/**
 * The way out of a page that has nothing to show yet: the free weekly ranking
 * when it has rows, else the header's company search. Never a ranking that
 * stops a signed-out reader at a Pro gate.
 */
export default async function WeeklyRankingWayOut({
  copy,
  size,
  analyticsId,
}: {
  copy: ResolvedStateCopy
  size?: ButtonClassOptions['size']
  analyticsId: string
}) {
  if (copy.fallback && !(await weeklyRankingPublished())) {
    return (
      <HeaderSearchButton size={size} analyticsId={`${analyticsId}_search`}>
        {copy.fallback}
      </HeaderSearchButton>
    )
  }
  return (
    <Link href="/picks/weekly" data-analytics-id={`${analyticsId}_weekly`} className={buttonClass({ variant: 'primary', size })}>
      {copy.primary}
    </Link>
  )
}
