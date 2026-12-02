import Link from 'next/link'
import { Check, Hourglass, X, type LucideIcon } from 'lucide-react'
import Problem from '@/components/model-lab/Problem'
import SelectCandidate from '@/components/model-lab/SelectCandidate'
import { CountDots } from '@/components/model-lab/alerts/marks'
import alertStyles from '@/components/model-lab/alerts/alerts.module.css'
import { CheckMark, PageTitle, pct } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import PromptPanel from '@/components/ui/PromptPanel'
import Tabs, { type TabItem } from '@/components/ui/Tabs'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError, type Candidate, type SharedModel } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Admin' }
export const dynamic = 'force-dynamic'

type TabKey = 'shared' | 'candidates'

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

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const query = await searchParams
  const { source, viewer } = await labContext()
  if (viewer.role !== 'admin') return <Problem error={new ModelLabError('forbidden')} />

  const tabs: (TabItem & { key: TabKey })[] = [
    { key: 'shared', label: 'Shared models', href: '/models/admin' },
    { key: 'candidates', label: 'Candidates', href: '/models/admin?tab=candidates' },
  ]
  const active: TabKey = tabs.some((t) => t.key === query.tab) ? (query.tab as TabKey) : 'shared'
  const candidates = await load(() => source.adminCandidates())
  let body: React.ReactNode

  if (active === 'shared') {
    const shared = await load(() => source.adminShared())
    const selected = new Set(candidates.ok ? candidates.data.map((c) => c.thesisId) : [])
    if (!shared.ok) {
      body = <Problem error={shared.error} surface="inline" />
    } else if (shared.data.length === 0) {
      const copy = stateCopy('lab.admin.shared.empty')
      body = (
        <PromptPanel
          surface={copy.surface}
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          description={copy.description}
          actions={<Link href="/models" className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>}
        />
      )
    } else {
      body = (
        <section aria-labelledby="shared-heading" className="space-y-3">
          <div className="flex items-baseline gap-3">
            <h2 id="shared-heading" className="text-section-title text-content-primary">Shared by admins</h2>
            <span className="text-caption tabular-nums text-content-muted">{shared.data.length}</span>
          </div>
          <div aria-hidden="true" className="hidden gap-x-5 px-4 text-caption text-content-muted md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_10rem]">
            <span>Thesis</span>
            <span>Checks hold</span>
            <span className="justify-self-end">After costs</span>
            <span />
          </div>
          <ul className="space-y-2">
            {shared.data.map((m) => (
              <li key={m.thesisId} className={cn(ROW, 'md:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_10rem]')}>
                <div className="min-w-0 space-y-1">
                  <p className="text-caption text-content-muted">
                    Shared by {m.mine ? 'you' : m.sharedBy}
                    {formatDay(m.sharedAt) ? <> · <time dateTime={m.sharedAt} className="font-mono tabular-nums">{formatDay(m.sharedAt)}</time></> : null}
                  </p>
                  {m.mine ? (
                    <Link href={`/models/theses/${m.thesisId}`} className="line-clamp-2 text-[15px] leading-snug text-content-primary underline-offset-2 hover:underline">{m.statement}</Link>
                  ) : (
                    <p className="line-clamp-2 text-[15px] leading-snug text-content-primary">{m.statement}</p>
                  )}
                </div>
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 md:contents">
                  <CountDots before={null} after={{ count: m.checksHolding, of: m.checksTotal }} noun="checks hold" />
                  <div className="justify-self-end"><Returns model={m} /></div>
                </div>
                <div className="md:justify-self-end">
                  <SelectCandidate thesisId={m.thesisId} selected={selected.has(m.thesisId)} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )
    }
  } else if (!candidates.ok) {
    body = <Problem error={candidates.error} surface="inline" />
  } else if (candidates.data.length === 0) {
    const copy = stateCopy('lab.admin.candidates.empty')
    body = (
      <PromptPanel
        surface={copy.surface}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        description={copy.description}
        actions={<Link href="/models/admin" className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>}
      />
    )
  } else {
    const labels = candidates.data[0].checks.map((k) => k.label)
    const sameChecks = candidates.data.every((c) => c.checks.length === labels.length && c.checks.every((k, i) => k.label === labels[i]))
    body = (
      <section aria-labelledby="candidates-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="flex items-baseline gap-3">
            <h2 id="candidates-heading" className="text-section-title text-content-primary">Candidates for production</h2>
            <span className="text-caption tabular-nums text-content-muted">{candidates.data.length}</span>
          </div>
          <p className="text-caption text-content-muted">Approval happens in the backoffice.</p>
        </div>
        {sameChecks ? (
          <ol aria-label="Readiness checks" className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-caption text-content-muted">
            {labels.map((l, i) => (
              <li key={l}><span className="mr-1 font-mono text-content-secondary">{i + 1}</span>{l}</li>
            ))}
          </ol>
        ) : null}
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
              <ul aria-label="Readiness" className="flex flex-wrap items-center gap-1.5">
                {c.checks.map((k, i) => (
                  <li key={k.label} className="inline-flex items-center gap-1" title={k.label}>
                    {sameChecks ? <span aria-hidden="true" className="font-mono text-[10px] text-content-muted">{i + 1}</span> : null}
                    <span className="sr-only">{k.label}: </span>
                    <CheckMark state={k.state} size="sm" />
                    {sameChecks ? null : <span className="text-caption text-content-secondary">{k.label}</span>}
                  </li>
                ))}
              </ul>
              <div className="md:justify-self-end"><ReviewState review={c.review} /></div>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  return (
    <>
      <PageTitle title="Admin" />
      <Tabs items={tabs} activeKey={active} variant="underline" label="Admin sections" />
      {body}
    </>
  )
}
