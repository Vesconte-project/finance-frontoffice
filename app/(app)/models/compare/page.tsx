import Link from 'next/link'
import ComparePicker from '@/components/model-lab/ComparePicker'
import CompareResults, { type CompareRow } from '@/components/model-lab/CompareResults'
import Problem from '@/components/model-lab/Problem'
import { PageTitle, PastDataNote } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { COMPARE_MAX, COMPARE_MIN } from '@/lib/model-lab/compare'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { isUuid } from '@/lib/model-lab/validate'
import { stateCopy } from '@/lib/state-copy'

export const metadata = { title: 'Compare theses' }
export const dynamic = 'force-dynamic'

const AGAIN = { href: '/models/compare', label: 'Choose again' } as const

const listOf = (raw: string | string[] | undefined) => [...new Set((Array.isArray(raw) ? raw.join(',') : raw ?? '').split(',').filter(Boolean))]

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string | string[]; pick?: string | string[] }> }) {
  const query = await searchParams
  const ids = listOf(query.ids)
  // `pick` reopens the picker with the theses just compared still ticked.
  const pick = listOf(query.pick).filter(isUuid)
  const { source } = await labContext()

  // An address that names something that is not a thesis id is an error; a count
  // outside two to four goes back to the picker with what was chosen.
  if (ids.some((id) => !isUuid(id))) return <Problem error={new ModelLabError('not-found')} back={AGAIN} />

  if (ids.length < COMPARE_MIN || ids.length > COMPARE_MAX) {
    const theses = await load(() => source.listTheses())
    if (!theses.ok) return <Problem error={theses.error} />
    // A draft has no evidence to put beside another thesis.
    const tested = theses.data.filter((t) => t.status !== 'draft')
    const few = stateCopy('lab.compare.too-few')
    return (
      <>
        <PageTitle title="Compare theses" />
        {tested.length < COMPARE_MIN ? (
          <PromptPanel
            surface={few.surface}
            status={few.status}
            statusLabel={few.statusLabel}
            title={few.title}
            actions={<Link href="/models/new" className={buttonClass({ size: 'sm' })}>{few.primary}</Link>}
          />
        ) : (
          <ComparePicker theses={tested} initial={ids.length ? ids : pick} />
        )}
      </>
    )
  }

  const loaded = await Promise.all(ids.map(async (id) => ({ detail: await load(() => source.getThesis(id)), evidence: await load(() => source.getEvidence(id)) })))
  const rows: CompareRow[] = []
  for (const { detail, evidence } of loaded) {
    if (!detail.ok) return <Problem error={detail.error} back={AGAIN} />
    if (!evidence.ok) return <Problem error={evidence.error} back={AGAIN} />
    rows.push({ summary: detail.data.summary, evidence: evidence.data })
  }

  return (
    <>
      <PageTitle title="Compare theses" actions={<Link href={`/models/compare?pick=${ids.join(',')}`} className={buttonClass({ variant: 'secondary' })}>Choose again</Link>} />
      <CompareResults rows={rows} />
      <PastDataNote />
    </>
  )
}
