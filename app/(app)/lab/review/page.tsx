import Link from 'next/link'
import { Check, Hourglass, X, type LucideIcon } from 'lucide-react'
import Problem from '@/components/model-lab/Problem'
import SelectCandidate from '@/components/model-lab/SelectCandidate'
import alertStyles from '@/components/model-lab/alerts/alerts.module.css'
import { PageTitle, pct } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import PromptPanel from '@/components/ui/PromptPanel'
import StatePrompt from '@/components/ui/StatePrompt'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError, type Candidate, type SharedModel } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'

export const metadata = { title: 'Review' }
export const dynamic = 'force-dynamic'

/**
 * Where a candidate stands in the backoffice, in its own three words, drawn in the
 * inbox's ink shapes: waiting in a quiet ring, approved in an ink ring, declined in
 * solid ink. No gain or loss colour: neither is a call to buy or sell.
 */
const REVIEW: Readonly<Record<Candidate['review'], { label: string; tone: 'ok' | 'warn' | 'bad'; Icon: LucideIcon }>> = {
  waiting: { label: 'Waiting for approval', tone: 'ok', Icon: Hourglass },
  approved: { label: 'Approved', tone: 'warn', Icon: Check },
  declined: { label: 'Declined', tone: 'bad', Icon: X },
}

function ReviewState({ review }: { review: Candidate['review'] }) {
  const { label, tone, Icon } = REVIEW[review]
  return (
    <span className="inline-flex items-center gap-2 text-label-sm text-content-primary">
      <span aria-hidden="true" data-tone={tone} data-size="sm" className={alertStyles.tone}><Icon strokeWidth={2.5} /></span>
      {label}
    </span>
  )
}

function Returns({ model }: { model: Pick<SharedModel, 'returnAfterCosts' | 'benchmarkReturn'> }) {
  if (model.returnAfterCosts === null) return <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Return after costs" />
  const r = model.returnAfterCosts
  return (
    <span className="text-right">
      <span className="sr-only">After costs </span>
      <span className={cn('block font-mono text-[15px] leading-tight tabular-nums', r > 0 ? 'text-[var(--up-ink,var(--up))]' : r < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{pct(r)}</span>
      <span className="block text-caption text-content-muted">
        vs {model.benchmarkReturn !== null ? <span className="font-mono tabular-nums">{pct(model.benchmarkReturn)}</span> : <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Benchmark" />}
      </span>
    </span>
  )
}

const ROW = 'grid gap-x-5 gap-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 md:items-center'

/**
 * Review, for admins: one page, no tabs (IA 2.2). Shared theses first, then the
 * candidates put forward from them; approval happens in the backoffice. Checks are not
 * built, so no row carries a count or a readiness mark.
 */
export default async function ReviewPage() {
  const { source, viewer } = await labContext()
  if (viewer.role !== 'admin') return <Problem error={new ModelLabError('forbidden')} />

  const [shared, candidates] = await Promise.all([load(() => source.adminShared()), load(() => source.adminCandidates())])
  const selected = new Set(candidates.ok ? candidates.data.map((c) => c.thesisId) : [])
  // A candidates list that is not served (404) hides Select: a select would 404 too.
  const canSelect = candidates.ok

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
          <span />
        </div>
        <ul className="space-y-2">
          {shared.data.map((m) => (
            <li key={m.thesisId} className={cn(ROW, 'md:grid-cols-[minmax(0,1fr)_6.5rem_10rem]')}>
              <div className="min-w-0 space-y-1">
                <p className="text-caption text-content-muted">
                  Shared by {m.mine ? 'you' : m.sharedBy}
                  {formatDay(m.sharedAt) ? <> · <time dateTime={m.sharedAt} className="font-mono tabular-nums">{formatDay(m.sharedAt)}</time></> : null}
                </p>
                {m.mine ? (
                  <Link href={labHref.thesis(m.thesisId)} className="line-clamp-2 text-[15px] leading-snug text-content-primary underline-offset-2 hover:underline">{m.statement}</Link>
                ) : (
                  <p className="line-clamp-2 text-[15px] leading-snug text-content-primary">{m.statement}</p>
                )}
              </div>
              <div className="md:justify-self-end"><Returns model={m} /></div>
              <div className="md:justify-self-end">
                {canSelect ? <SelectCandidate thesisId={m.thesisId} selected={selected.has(m.thesisId)} /> : null}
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
                Selected by {c.selectedBy === 'You' ? 'you' : c.selectedBy}
                {formatDay(c.selectedAt) ? <> · <time dateTime={c.selectedAt} className="font-mono tabular-nums">{formatDay(c.selectedAt)}</time></> : null}
              </p>
              <p className="line-clamp-2 text-[15px] leading-snug text-content-primary">{c.name}</p>
            </div>
            <span className="inline-flex items-center gap-2 text-caption text-content-muted">
              Checks <MissingValue variant="label" reason={MISSING_REASON.notBuilt} subject="Checks" />
            </span>
            <div className="md:justify-self-end"><ReviewState review={c.review} /></div>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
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
          <p className="text-caption text-content-muted">Approval happens in the backoffice.</p>
        </div>
        {candidatesBody}
      </section>
    </>
  )
}
