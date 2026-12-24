import Link from 'next/link'
import LabPath from '@/components/model-lab/LabPath'
import ModelCardView, { ClaimRow, GuardList, HoldOutLog, NullLine } from '@/components/model-lab/models/ModelCardView'
import { ReviewState } from '@/components/model-lab/models/review'
import Problem from '@/components/model-lab/Problem'
import { PastDataNote } from '@/components/model-lab/ui'
import MissingValue from '@/components/ui/MissingValue'
import { formatFullDay } from '@/lib/format-date'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import type { Candidate } from '@/lib/model-lab/models'
import { isUuid } from '@/lib/model-lab/validate'
import { cn } from '@/lib/utils'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/review/[id]', { title: 'Candidate' })
}
export const dynamic = 'force-dynamic'

const n = (x: number) => x.toLocaleString('en-US')

/** Kept → proposed → review → decision: where the model is, with no step invented. */
function Lifecycle({ candidate, keptAt }: { candidate: Candidate; keptAt: string }) {
  const steps: readonly { label: string; at: string | null; done: boolean; current?: boolean }[] = [
    { label: 'Kept', at: keptAt, done: true },
    { label: 'Proposed', at: candidate.putForwardAt, done: true },
    { label: 'In review', at: null, done: candidate.review !== 'waiting', current: candidate.review === 'waiting' },
    { label: 'Decision', at: null, done: false },
  ]
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Where the model is" data-lifecycle="">
      {steps.map((s) => (
        <li key={s.label} aria-current={s.current ? 'step' : undefined} className={cn('space-y-1.5 border-t-2 pt-2', s.done ? 'border-content-primary' : s.current ? 'border-content-secondary border-dashed' : 'border-[var(--line)]')}>
          <p className={cn('text-label-sm', s.done || s.current ? 'text-content-primary' : 'text-content-muted')}>{s.label}</p>
          <p className="text-caption text-content-muted">
            {s.at ? <time dateTime={s.at} className="font-mono tabular-nums">{formatFullDay(s.at) ?? s.at}</time> : s.label === 'Decision' ? <MissingValue reason="Not built yet" subject="Decision" detail="The backoffice decides." /> : s.current ? <ReviewState review={candidate.review} /> : null}
          </p>
        </li>
      ))}
    </ol>
  )
}

function Panel({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-md border border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--line)] px-4 py-3">
        <h2 className="text-card-title text-content-primary">{title}</h2>
        {aside ? <div className="text-caption text-content-muted">{aside}</div> : null}
      </div>
      <div className="px-4 py-3.5">{children}</div>
    </section>
  )
}

/**
 * One candidate for admins (plan Phase 5, F5.1; `GET /admin/candidates/{id}`), read-only:
 * the required checks (the guards at the keep and the claims judged on the hold-out when
 * the owner proposed it), the trial ledger, the hold-out access log, the stress on the run
 * page, and where the model is in its life. No approve button: the backoffice decides. The
 * paired difference against the active model stays dashed until a model can be active.
 */
export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const back = { href: labHref.review(), label: LAB_NAV.review }
  const { source, viewer } = await labContext()
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  if (viewer.role !== 'admin') return <Problem error={new ModelLabError('forbidden')} />
  const review = await load(() => source.adminCandidate(id))
  if (!review.ok) return <Problem error={review.error} back={back} />
  const { candidate: c, model, vsActive, platform } = review.data
  const guards = model.lines.guards
  const ledger = c.ledger

  return (
    <div className="space-y-5">
      <LabPath steps={[{ label: LAB_NAV.review, href: labHref.review() }]} />
      <header className="space-y-3">
        <h1 className="max-w-4xl font-[var(--font-display)] text-[1.5rem] font-medium leading-tight tracking-[-0.01em] text-content-primary sm:text-[1.875rem]">{c.name}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-content-muted">
          <ReviewState review={c.review} />
          <span>Proposed by its owner <time dateTime={c.putForwardAt} className="font-mono tabular-nums">{formatFullDay(c.putForwardAt) ?? c.putForwardAt}</time></span>
          <span>Consent <span className="font-mono">{c.consent.textVersion}</span></span>
          <Link href={labHref.model(c.modelId)} className="underline underline-offset-2">Model card</Link>
        </div>
      </header>

      <Lifecycle candidate={c} keptAt={model.kept.keptAt} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Claims on the hold-out" aside="Judged when proposed">
          {c.holdOut.claims ? <ul className="divide-y divide-[var(--line)]" data-candidate-claims="">{c.holdOut.claims.map((claim) => <ClaimRow key={claim.id} c={claim} />)}</ul> : <MissingValue variant="label" reason="Not reported" subject="Claims" />}
        </Panel>
        <Panel title="Guards at the keep">
          {guards.value ? <GuardList guards={guards.value.guards} /> : <NullLine line={guards} subject="Guards" />}
        </Panel>
        <Panel title="Hold-out access" aside="When proposed">
          <HoldOutLog h={c.holdOut} />
        </Panel>
        <Panel title="Trial ledger" aside={<><span className="font-mono tabular-nums">{n(c.platformModelsKept)}</span> models kept across accounts then</>}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-caption">
            <div className="space-y-1"><dt className="text-content-muted">Trial in thesis</dt><dd className="font-mono text-[12px] tabular-nums text-content-primary">{ledger.trialIndexInThesis !== null ? `#${n(ledger.trialIndexInThesis)}` : <MissingValue reason="Not recorded" subject="Trial in thesis" />}</dd></div>
            <div className="space-y-1"><dt className="text-content-muted">Variants in its run</dt><dd className="font-mono text-[12px] tabular-nums text-content-primary">{ledger.setSize !== null ? n(ledger.setSize) : <MissingValue reason="Not recorded" subject="Variants in its run" />}</dd></div>
            <div className="space-y-1"><dt className="text-content-muted">Thesis runs</dt><dd className="font-mono text-[12px] tabular-nums text-content-primary">{ledger.thesis ? `${n(ledger.thesis.completed)} done · ${n(ledger.thesis.failed)} failed` : <MissingValue reason="Not recorded" subject="Thesis runs" />}</dd></div>
            <div className="space-y-1"><dt className="text-content-muted">Family runs</dt><dd className="font-mono text-[12px] tabular-nums text-content-primary">{ledger.family ? `${n(ledger.family.completed)} done · ${n(ledger.family.failed)} failed` : <MissingValue reason="Not recorded" subject="Family runs" />}</dd></div>
          </dl>
        </Panel>
        <Panel title="Stress and against the active model">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-caption">
            <div className="space-y-1">
              <dt className="text-content-muted">Stress</dt>
              <dd><Link href={labHref.variant(c.testId, c.variantId)} className="text-[var(--color-accent)] underline underline-offset-2">On the run page</Link></dd>
            </div>
            <div className="space-y-1">
              <dt className="text-content-muted">Against the active model</dt>
              <dd>{vsActive.value === null ? <NullLine line={vsActive} subject="Against the active model" /> : null}</dd>
            </div>
          </dl>
        </Panel>
        <Panel title="Across accounts">
          <p className="text-caption text-content-muted">
            <span className="font-mono tabular-nums text-content-primary">{n(platform.candidates)}</span> proposed of <span className="font-mono tabular-nums text-content-primary">{n(platform.modelsKept)}</span> models kept
          </p>
        </Panel>
      </div>

      <h2 className="pt-2 text-section-title text-content-primary">Model card</h2>
      <ModelCardView card={model} />
      <PastDataNote />
    </div>
  )
}
