import Link from 'next/link'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'

export const metadata = { title: 'Runs' }
export const dynamic = 'force-dynamic'

/**
 * Runs: every run, one job at a time, grouped by thesis, searched and paged (round-3 Runs
 * board). Not built yet: the page says so honestly in the Lab frame, and each thesis
 * still lists its own runs. FO-5 fills it from the runs index.
 */
export default function RunsPage() {
  return (
    <PageFrame title={LAB_NAV.runs}>
      <StatePrompt id="lab.runs.unpublished" headingLevel="h2" actions={(c) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
    </PageFrame>
  )
}
