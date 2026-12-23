import Link from 'next/link'
import LabPath from '@/components/model-lab/LabPath'
import Problem from '@/components/model-lab/Problem'
import { ClaimTally, ReviewState } from '@/components/model-lab/models/review'
import { PageTitle, pct } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import PromptPanel from '@/components/ui/PromptPanel'
import StatePrompt from '@/components/ui/StatePrompt'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import type { Candidate, SharedThesis } from '@/lib/model-lab/models'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/review', { title: 'Review' })
}
export const dynamic = 'force-dynamic'

function Returns({ model }: { model: Pick<SharedThesis, 'returnAfterCosts' | 'benchmarkReturn'> }) {
  if (model.returnAfterCosts === null) return <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Return after costs" />
  const r = model.returnAfterCosts
  return (
    <span className="text-right">
      <span className="sr-only">After costs </span>
      <span className={cn('block font-mono text-[15px] leading-tight tabular-nums', r > 0 ? 'text-[var(--up-ink,var(--up))]' : r < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{pct(r / 100)}</span>
      <span className="block text-caption text-content-muted">
        vs {model.benchmarkReturn !== null ? <span className="font-mono tabular-nums">{pct(model.benchmarkReturn / 100)}</span> : <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Benchmark" />}
      </span>
    </span>
  )
}

const ROW = 'grid gap-x-5 gap-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 md:items-center'

/**
 * Review, for admins: one page, no tabs (IA 2.2), read-only (F5.1). Shared theses first,
 * each with the model that stands for it, then the models their owners proposed to
 * Vesconte with consent (B5.2). Admins cannot put a model forward: the platform answers
 * 410 `owner_must_propose`. Approval happens in the backoffice; `review` is only reported.
 */
export default async function ReviewPage() {
  const { source, viewer } = await labContext()
  if (viewer.role !== 'admin') return <Problem error={new ModelLabError('forbidden')} />

  const [shared, list] = await Promise.all([load(() => source.adminShared()), load(() => source.adminCandidates())])
  const candidates = list.ok ? ({ ok: true, data: list.data.candidates } as const) : list
  const proposed = new Set(candidates.ok ? candidates.data.map((c: Candidate) => c.modelId) : [])

  let sharedBody: React.ReactNode
  // Not served (404): the platform has no list of shared theses yet. A neutral state, not an error.
  const sharedUnserved = !shared.ok && shared.error.code === 'not-found'
  if (sharedUnserved) {
    sharedBody = <StatePrompt id="lab.admin.shared.unpublished" actions={(copy) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>} />
  } else if (!shared.ok) {
    sharedBody = <Problem error={shared.error} surface="inline" />
  } else if (shared.data.length === 0) {
    const copy = stateCopy('lab.admin.shared.empty')
    sharedBody = (
      <PromptPanel
        surface={copy.surface}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        description={copy.description}
        actions={<Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>}
      />
    )
  } else {
    sharedBody = (
      <>
        <div aria-hidden="true" className="hidden gap-x-5 px-4 text-caption text-content-muted md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_10rem]">
          <span>Thesis</span>
          <span className="justify-self-end">After costs</span>
          <span className="justify-self-end">Model</span>
        </div>
        <ul className="space-y-2">
          {shared.data.map((m) => (
            <li key={m.thesisId} className={cn(ROW, 'md:grid-cols-[minmax(0,1fr)_6.5rem_10rem]')}>
              <div className="min-w-0 space-y-1">
                <p className="text-caption text-content-muted">
                  Shared by {m.mine ? 'you' : 'another admin'}
                  {formatDay(m.sharedAt) ? <> · <time dateTime={m.sharedAt} className="font-mono tabular-nums">{formatDay(m.sharedAt)}</time></> : null}
                </p>
                {m.mine ? (
                  <Link href={labHref.thesis(m.thesisId)} className="line-clamp-2 text-[15px] leading-snug text-content-primary underline-offset-2 hover:underline">{m.statement}</Link>
                ) : (
                  <p className="line-clamp-2 text-[15px] leading-snug text-content-primary">{m.statement}</p>
                )}
              </div>
              <div className="md:justify-self-end"><Returns model={m} /></div>
              <div className="flex flex-wrap items-center gap-2 md:justify-self-end">
                {m.modelId ? (
                  <>
                    <Link href={labHref.model(m.modelId)} className="font-mono text-[12px] text-content-primary underline underline-offset-2">{m.modelId.slice(-4)}</Link>
                    {proposed.has(m.modelId) ? <span className="text-caption text-content-muted">Proposed</span> : null}
                  </>
                ) : (
                  <MissingValue variant="label" reason="Nothing kept" subject="Model" />
                )}
              </div>
            </li>
          ))}
        </ul>
      </>
    )
  }

  let candidatesBody: React.ReactNode
  if (!candidates.ok && candidates.error.code === 'not-found') {
    // Not served (404): not built yet, and nothing to point at.
    candidatesBody = <StatePrompt id="lab.admin.candidates.unpublished" actions={(copy) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>} />
  } else if (!candidates.ok) {
    candidatesBody = <Problem error={candidates.error} surface="inline" />
  } else if (candidates.data.length === 0 && sharedUnserved) {
    // Empty, and the shared list it would point to is not served: no way on from here.
    candidatesBody = <StatePrompt id="lab.admin.candidates.empty.no-shared" actions={(copy) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>} />
  } else if (candidates.data.length === 0) {
    const copy = stateCopy('lab.admin.candidates.empty')
    candidatesBody = (
      <PromptPanel
        surface={copy.surface}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        description={copy.description}
        actions={<Link href="#shared" className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>}
      />
    )
  } else {
    candidatesBody = (
      <ul className="space-y-2">
        {candidates.data.map((c) => (
          <li key={c.id} className={cn(ROW, 'md:grid-cols-[minmax(0,1fr)_auto_11rem]')}>
            <div className="min-w-0 space-y-1">
              <p className="text-caption text-content-muted">
                Proposed by its owner
                {formatDay(c.putForwardAt) ? <> · <time dateTime={c.putForwardAt} className="font-mono tabular-nums">{formatDay(c.putForwardAt)}</time></> : null}
              </p>
              <Link href={labHref.candidate(c.id)} className="line-clamp-2 text-[15px] leading-snug text-content-primary underline-offset-2 hover:underline" data-candidate-link="">{c.name}</Link>
            </div>
            <ClaimTally candidate={c} />
            <div className="md:justify-self-end"><ReviewState review={c.review} /></div>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      <LabPath steps={[{ label: LAB_NAV.review }]} />
      <PageTitle title={LAB_NAV.review} />
      <section id="shared" aria-labelledby="shared-heading" className="scroll-mt-24 space-y-3">
        <div className="flex items-baseline gap-3">
          <h2 id="shared-heading" className="text-section-title text-content-primary">Shared theses</h2>
          {shared.ok ? <span className="text-caption tabular-nums text-content-muted">{shared.data.length}</span> : null}
        </div>
        {sharedBody}
      </section>
      <section id="candidates" aria-labelledby="candidates-heading" className="scroll-mt-24 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="flex items-baseline gap-3">
            <h2 id="candidates-heading" className="text-section-title text-content-primary">Candidates</h2>
            {candidates.ok ? <span className="text-caption tabular-nums text-content-muted">{candidates.data.length}</span> : null}
          </div>
          <p className="text-caption text-content-muted">
            {list.ok ? <><span className="font-mono tabular-nums">{list.data.platform.candidates}</span> proposed of <span className="font-mono tabular-nums">{list.data.platform.modelsKept}</span> models kept · </> : null}
            Approval happens in the backoffice.
          </p>
        </div>
        {candidatesBody}
      </section>
    </>
  )
}
