import Link from 'next/link'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'

export const metadata = { title: 'Feature Lab' }
export const dynamic = 'force-dynamic'

/**
 * The Feature Lab: the catalogue, a feature's dossier and sets (round-3 Features boards,
 * read-only in version one, N-decisions §6). Not built yet: the page says so honestly in
 * the Lab frame. FO-8 fills it.
 */
export default function FeaturesPage() {
  return (
    <PageFrame title={LAB_NAV.features}>
      <StatePrompt id="lab.features.unpublished" headingLevel="h2" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
    </PageFrame>
  )
}
