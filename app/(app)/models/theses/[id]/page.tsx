import Link from 'next/link'
import { ArrowLeft, Eye } from 'lucide-react'
import EvidenceTab from '@/components/model-lab/thesis/EvidenceTab'
import LineageTab from '@/components/model-lab/thesis/LineageTab'
import NotesTab from '@/components/model-lab/thesis/NotesTab'
import ShareWithAdmins from '@/components/model-lab/thesis/ShareWithAdmins'
import TestsTab from '@/components/model-lab/thesis/TestsTab'
import WatchingTab from '@/components/model-lab/thesis/WatchingTab'
import Problem from '@/components/model-lab/Problem'
import SelectCandidate from '@/components/model-lab/SelectCandidate'
import { CountDots } from '@/components/model-lab/alerts/marks'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { buttonClass } from '@/components/ui/Button'
import Tabs, { type TabItem } from '@/components/ui/Tabs'
import { labContext, load } from '@/lib/model-lab/context'
import { currentTimeMs } from '@/lib/model-lab/time'
import { isUuid } from '@/lib/model-lab/validate'
import { ModelLabError, type ThesisStatus } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'

export const dynamic = 'force-dynamic'

type TabKey = 'evidence' | 'tests' | 'watching' | 'notes' | 'lineage'

const STATUS: Readonly<Record<ThesisStatus, string>> = { watching: 'Watching', tested: 'Tested', draft: 'Draft' }
const SHOWN_STOCKS = 10

export default async function ThesisPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params
  const { tab: requested } = await searchParams
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={{ href: '/models', label: 'All theses' }} />
  const { source, depth, viewer } = await labContext()
  const detail = await load(() => source.getThesis(id))
  if (!detail.ok) return <Problem error={detail.error} back={{ href: '/models', label: 'All theses' }} />

  const { summary, tests, notes, versions, lineage } = detail.data
  const tabs: (TabItem & { key: TabKey })[] = [
    { key: 'evidence', label: 'Evidence', href: `/models/theses/${id}` },
    ...(depth !== 'guided' ? [{ key: 'tests' as const, label: 'Tests', href: `/models/theses/${id}?tab=tests` }] : []),
    { key: 'watching', label: 'Watching', href: `/models/theses/${id}?tab=watching` },
    { key: 'notes', label: 'Notes and versions', href: `/models/theses/${id}?tab=notes` },
    ...(depth === 'lab' && lineage ? [{ key: 'lineage' as const, label: 'How it was calculated', href: `/models/theses/${id}?tab=lineage` }] : []),
  ]
  const active: TabKey = tabs.some((t) => t.key === requested) ? (requested as TabKey) : 'evidence'
  const lastSet = tests.find((t) => t.status === 'completed')
  const admin = viewer.role === 'admin'
  const candidates = admin ? await load(() => source.adminCandidates()) : null
  const selected = candidates?.ok === true && candidates.data.some((c) => c.thesisId === id)
  const tested = formatDay(summary.testedAt)
  const extra = summary.assets.length - SHOWN_STOCKS

  let body: React.ReactNode
  if (active === 'evidence') {
    const evidence = await load(() => source.getEvidence(id))
    body = evidence.ok ? <EvidenceTab summary={summary} evidence={evidence.data} depth={depth} lastTestId={lastSet?.id ?? null} /> : <Problem error={evidence.error} surface="inline" />
  } else if (active === 'tests') {
    body = <TestsTab thesisId={id} tests={tests} unit={viewer.quota.unit} />
  } else if (active === 'watching') {
    const evidence = await load(() => source.getEvidence(id))
    body = evidence.ok ? <WatchingTab thesisId={id} history={evidence.data.history} total={summary.checksTotal} initial={evidence.data.watch} /> : <Problem error={evidence.error} surface="inline" />
  } else if (active === 'notes') {
    body = <NotesTab thesisId={id} notes={notes} versions={versions} holding={summary.checksHolding} total={summary.checksTotal} nowMs={currentTimeMs()} />
  } else {
    body = lineage ? <LineageTab lineage={lineage} /> : <Problem error={new ModelLabError('forbidden')} />
  }

  return (
    <div className="space-y-5">
      <Link href="/models" className="inline-flex min-h-6 items-center gap-1.5 text-label-sm text-content-secondary hover:text-content-primary">
        <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
        All theses
      </Link>
      <header className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0 space-y-4">
          <h1 className="max-w-4xl font-[var(--font-display)] text-[1.5rem] font-medium leading-tight tracking-[-0.01em] text-content-primary sm:text-[1.875rem]">{summary.statement}</h1>
          <dl className="flex flex-wrap items-start gap-x-8 gap-y-3 text-caption">
            <div className="space-y-1">
              <dt className="text-content-muted">Checks hold</dt>
              <dd><CountDots before={null} after={{ count: summary.checksHolding, of: summary.checksTotal }} noun="checks hold" /></dd>
            </div>
            <div className="space-y-1">
              <dt className="text-content-muted">Last test</dt>
              <dd className="font-mono text-[12px] text-content-primary">
                {tested ? <time dateTime={summary.testedAt ?? undefined}>{tested}</time> : <MissingValue reason={MISSING_REASON.notTested} subject="Last test" />}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-content-muted">Status</dt>
              <dd className="inline-flex items-center gap-1.5 text-content-primary">
                {summary.status === 'watching' ? <Eye aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} /> : null}
                {STATUS[summary.status]}
              </dd>
            </div>
            <div className="min-w-0 basis-full space-y-1 sm:basis-auto">
              <dt className="text-content-muted">{summary.assets.length} {summary.assets.length === 1 ? 'stock' : 'stocks'}</dt>
              <dd>
                <ul className="flex flex-wrap gap-1" aria-label="Stocks">
                  {summary.assets.slice(0, SHOWN_STOCKS).map((a) => <li key={a} className="rounded-sm border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] text-content-secondary">{a}</li>)}
                  {extra > 0 ? (
                    <li>
                      <details className="group">
                        <summary className="inline-flex min-h-6 cursor-pointer list-none items-center rounded-sm border border-dashed border-[var(--line-strong)] px-1.5 py-0.5 font-mono text-[11px] text-content-secondary focus-visible:outline-2 focus-visible:outline-[var(--accent)] group-open:hidden">+{extra}</summary>
                        <span className="flex flex-wrap gap-1">
                          {summary.assets.slice(SHOWN_STOCKS).map((a) => <span key={a} className="rounded-sm border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] text-content-secondary">{a}</span>)}
                        </span>
                      </details>
                    </li>
                  ) : null}
                </ul>
              </dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:max-w-md lg:justify-end">
          {admin ? <ShareWithAdmins thesisId={id} shared={summary.sharedAt !== null} /> : null}
          {admin ? <SelectCandidate thesisId={id} selected={selected} /> : null}
          <Link href={`/models/new?thesis=${id}&edit=1`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Edit thesis</Link>
          <Link href={`/models/new?thesis=${id}`} className={buttonClass({ size: 'sm' })}>Test again</Link>
        </div>
      </header>
      <Tabs items={tabs} activeKey={active} variant="underline" label="Thesis sections" />
      {body}
    </div>
  )
}
