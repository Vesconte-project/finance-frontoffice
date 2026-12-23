import Link from 'next/link'
import { Bell } from 'lucide-react'
import LabPath from '@/components/model-lab/LabPath'
import LatestRun, { type LatestGuards } from '@/components/model-lab/thesis/LatestRun'
import LineageBlock from '@/components/model-lab/thesis/LineageBlock'
import NotesBlock from '@/components/model-lab/thesis/NotesBlock'
import RunsBlock from '@/components/model-lab/thesis/RunsBlock'
import ScheduleTriggers from '@/components/model-lab/thesis/ScheduleTriggers'
import ShareWithAdmins from '@/components/model-lab/thesis/ShareWithAdmins'
import Glossary from '@/components/model-lab/Glossary'
import Problem from '@/components/model-lab/Problem'
import DeleteAction from '@/components/model-lab/DeleteAction'
import { removalsShown } from '@/lib/model-lab/removals'
import { PastDataNote } from '@/components/model-lab/ui'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { buttonClass } from '@/components/ui/Button'
import { labContext, load } from '@/lib/model-lab/context'
import { isUuid } from '@/lib/model-lab/validate'
import { ModelLabError, type TestResults, type ThesisStatus } from '@/lib/model-lab/contract'
import type { Loaded } from '@/lib/model-lab/context'
import { ADMIN_REVIEW_SERVED, RUN, alertsHref, labHref } from '@/lib/model-lab/ia'
import { formatDay } from '@/lib/format-date'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import { ComparePickProvider, PickTray } from '@/components/model-lab/runs/ComparePick'
import RunsByBenchmark from '@/components/model-lab/runs/RunsByBenchmark'
import { PhoneMoreList } from '@/components/model-lab/PhoneFold'
import { PHONE_OPEN_RUNS, phoneFoldCount } from '@/lib/model-lab/phone-fold'
import { jobInfo, stocksLabel, thesisFamily } from '@/lib/model-lab/lab-home'
import { RUNS_PER_PAGE, runsHref, thesisRunsSource } from '@/lib/model-lab/runs-view'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'
export async function generateMetadata() {
  return surfaceMetadata('/lab/theses/[id]', { title: 'Thesis' })
}

// The platform serves draft and tested; a schedule is its own block, never a status word.
const STATUS: Readonly<Record<ThesisStatus, string>> = { watching: 'Tested', tested: 'Tested', draft: 'Draft' }
const SHOWN_STOCKS = 10

/**
 * A thesis is one scrolling page (IA 2.2): its latest run, its runs, its schedule
 * when the platform serves one, its notes, and how it was calculated, in one reading for
 * every reader (FV-38: no depth modes).
 * No tab row of its own and no New thesis: Test again is its one primary action
 * (FV-29). A path replaces the back link.
 */
export default async function ThesisPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const back = { href: labHref.home(), label: 'All theses' }
  const { source, viewer, mode } = await labContext()
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const detail = await load(() => source.getThesis(id))
  if (!detail.ok) return <Problem error={detail.error} back={back} />

  const { summary, tests, notes, versions, lineage } = detail.data
  // The thesis's standing (finance-backend #155): its latest keep. A record the page cannot read is no standing.
  const standing = detail.data.standing && typeof detail.data.standing.variantId === 'string' && typeof detail.data.standing.testId === 'string' ? detail.data.standing : null
  const admin = viewer.role === 'admin'
  const job = summary.job ?? null
  const [evidence, alerts, caps, runIndex] = await Promise.all([
    load(() => source.getEvidence(id)),
    load(() => source.listAlerts()),
    load(() => source.capabilities()),
    // The thesis's runs from the run index (one job, filtered on the thesis), with their numbers.
    // A thesis with no recorded job, or a platform without the index, lists them from the thesis.
    job && tests.length > 0 ? load(() => source.listRuns({ job, thesisId: id, limit: RUNS_PER_PAGE })) : Promise.resolve(null),
  ])
  const catalogue = caps.ok ? caps.data.jobs : null
  const info = jobInfo(job, catalogue)
  // The index only when its counts account for every run of the thesis (review C7).
  const runsFrom = thesisRunsSource(runIndex?.ok ? runIndex.data : null, tests.length)
  const alertCount = alerts.ok ? alerts.data.filter((a) => a.kind === 'thesis' && a.sourceId === id).length : 0
  const latest = evidence.ok && evidence.data.testId ? tests.find((t) => t.id === evidence.data.testId) ?? null : null
  // The latest single run's guards live on its results (finance-backend #145); the evidence does not carry them.
  const latestTest = evidence.ok && evidence.data.status === 'available' && evidence.data.performance ? evidence.data.testId : null
  const latestResults = latestTest ? await load(() => source.getTestResults(latestTest)) : null
  const latestGuards = latestResults ? guardsOf(latestResults, evidence.ok ? evidence.data.variantId : null) : null
  const tested = formatDay(summary.testedAt)
  const extra = summary.assets.length - SHOWN_STOCKS

  return (
    <div className="space-y-4 md:space-y-5">
      {/* The parent only: the h1 just below names the thesis (critic r2, N1). */}
      <LabPath steps={[]} />
      <header className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0 space-y-4">
          <h1 className="max-w-4xl font-[var(--font-display)] text-[1.5rem] font-medium leading-tight tracking-[-0.01em] text-content-primary sm:text-[1.875rem]">{summary.statement}</h1>
          <dl className="flex flex-wrap items-start gap-x-8 gap-y-3 text-caption">
            <div className="space-y-1">
              <dt className="text-content-muted">Last {RUN.one}</dt>
              <dd className="font-mono text-[12px] text-content-primary">
                {tested ? <time dateTime={summary.testedAt ?? undefined}>{tested}</time> : <MissingValue reason={MISSING_REASON.notTested} subject={`Last ${RUN.one}`} />}
              </dd>
            </div>
            <div className="space-y-1" data-thesis-job={job ?? 'none'}>
              <dt className="text-content-muted">Job</dt>
              <dd className="text-content-primary">
                <FamilyMark family={thesisFamily(summary)}>{info.name}</FamilyMark>
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-content-muted">Status</dt>
              <dd className="text-content-primary">{STATUS[summary.status]}</dd>
            </div>
            <div className="space-y-1" data-standing="">
              <dt className="text-content-muted">Kept</dt>
              <dd className="text-content-primary">
                {standing ? (
                  <Link href={`${labHref.run(standing.testId)}?variant=${encodeURIComponent(standing.variantId)}`} className="inline-flex min-h-6 items-center gap-1.5 underline underline-offset-2" data-standing-variant={standing.variantId}>
                    <span aria-hidden="true" className="relative inline-block h-3 w-3 rounded-full border-2 border-[var(--text)]"><i className="absolute left-1/2 top-1/2 block h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" /></span>
                    <span className="font-mono text-[12px]">{standing.variantId}</span>
                    {standing.ledger?.trialIndexInThesis != null ? <span className="font-mono text-[12px] text-content-muted">· trial {standing.ledger.trialIndexInThesis}</span> : null}
                    {formatDay(standing.keptAt) ? <span className="text-content-muted">· {formatDay(standing.keptAt)}</span> : null}
                  </Link>
                ) : <span className="text-content-muted" data-standing-none="">None yet</span>}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-content-muted">{RUN.titleMany}</dt>
              <dd className="font-mono text-[12px] tabular-nums text-content-primary">{tests.length}</dd>
            </div>
            <div className="min-w-0 space-y-1">
              <dt className="text-content-muted">{summary.assets.length} {summary.assets.length === 1 ? 'stock' : 'stocks'}</dt>
              <dd>
                <ul className="flex flex-wrap gap-1" aria-label="Stocks">
                  {summary.assets.slice(0, SHOWN_STOCKS).map((a) => <li key={a} className="rounded-sm border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs text-content-secondary">{a}</li>)}
                  {extra > 0 ? (
                    <li>
                      <details className="group">
                        <summary className="inline-flex min-h-6 cursor-pointer list-none items-center rounded-sm border border-dashed border-[var(--line-strong)] px-1.5 py-0.5 font-mono text-xs text-content-secondary focus-visible:outline-2 focus-visible:outline-[var(--accent)] group-open:hidden">+{extra}</summary>
                        <span className="flex flex-wrap gap-1">
                          {summary.assets.slice(SHOWN_STOCKS).map((a) => <span key={a} className="rounded-sm border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs text-content-secondary">{a}</span>)}
                        </span>
                      </details>
                    </li>
                  ) : null}
                </ul>
              </dd>
            </div>
            {alertCount > 0 ? (
              <div className="space-y-1">
                <dt className="text-content-muted">Alerts</dt>
                <dd>
                  <Link href={alertsHref({ source: { kind: 'thesis', id } })} className="inline-flex min-h-6 items-center gap-1.5 text-[var(--color-accent)] underline underline-offset-2" data-thesis-alerts="">
                    <Bell aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span className="font-mono tabular-nums">{alertCount}</span> in Alerts
                  </Link>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:max-w-md lg:justify-end">
          {/* Quiet, first and furthest from Test again; whether it can go now is the platform's answer, in the dialog. */}
          {removalsShown(mode) ? <DeleteAction kind="thesis" id={id} after={labHref.home()} /> : null}
          {admin && ADMIN_REVIEW_SERVED ? <ShareWithAdmins thesisId={id} shared={summary.sharedAt !== null} /> : null}
          {/* The kept variant is a model (B5.1): its card is where the owner proposes it. */}
          {standing ? <Link href={labHref.model(`${standing.testId}-${standing.variantId}`)} className={buttonClass({ variant: 'secondary', size: 'sm' })} data-thesis-model="">Model card</Link> : null}
          <Link href={labHref.newRun(id, { edit: true })} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Edit thesis</Link>
          {/* BE-41: Test again reuses every setting of the latest run and trains again (FV-37). */}
          <Link href={latest ? labHref.testAgain(latest.id) : labHref.newRun(id)} className={buttonClass({ size: 'sm' })}>Test again</Link>
        </div>
      </header>

      {evidence.ok ? <LatestRun thesisId={id} evidence={evidence.data} latest={latest} guards={latestGuards} /> : <Problem error={evidence.error} surface="inline" />}
      {job && runIndex?.ok && runsFrom.kind === 'index' ? (
        <section id="runs" aria-labelledby="runs-heading" className="scroll-mt-24 space-y-3" data-thesis-runs="index">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="runs-heading" className="text-card-title text-content-primary">{RUN.titleMany}</h2>
            {runIndex.data.nextCursor ? (
              <Link href={runsHref({ job, thesisId: id })} className="text-label-sm text-content-secondary underline underline-offset-2">This thesis’s runs</Link>
            ) : null}
          </div>
          <ComparePickProvider>
            {/* Phone: the newest runs open, the rest behind "Show N more" (FV-35 length). */}
            <PhoneMoreList folded={phoneFoldCount(runIndex.data.items.length, PHONE_OPEN_RUNS)} buttonClassName="mt-2">
              <RunsByBenchmark
                job={job}
                items={runIndex.data.items}
                thesisOf={() => summary}
                facts={new Map([[id, { family: thesisFamily(summary), stocks: stocksLabel(summary.assets), onlyHref: null }]])}
                caption={`${info.name}: this thesis’s runs, newest first`}
                phoneOpen={PHONE_OPEN_RUNS}
                phoneHeads={false}
              />
            </PhoneMoreList>
            <PickTray jobName={info.name} />
          </ComparePickProvider>
          {runsFrom.others.length > 0 ? (
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-caption text-content-muted" data-thesis-runs-other="">
              <span>Other jobs</span>
              {runsFrom.others.map((o) => (
                <Link key={o.job} href={runsHref({ job: o.job, thesisId: id })} className="inline-flex min-h-6 items-center text-label-sm text-content-secondary underline underline-offset-2">
                  {jobInfo(o.job, catalogue).name} · {o.count}
                </Link>
              ))}
            </p>
          ) : null}
        </section>
      ) : (
        <RunsBlock thesisId={id} tests={tests} unit={viewer.quota.unit} />
      )}
      {evidence.ok && evidence.data.watch ? <ScheduleTriggers thesisId={id} initial={evidence.data.watch} /> : null}
      <section id="notes" aria-label="Notes" className="scroll-mt-24">
        <NotesBlock thesisId={id} notes={notes} versions={versions} />
      </section>
      <LineageBlock lineage={lineage} />
      <Glossary />
      <PastDataNote />
    </div>
  )
}

/** One variant's guards: the one the evidence names, or a single run's only variant. */
function guardsOf(results: Loaded<TestResults>, variantId: string | null): LatestGuards {
  if (!results.ok) return { guards: null, reason: 'detail_unread' }
  const r = results.data
  const v = variantId ? r.variants.find((x) => x.id === variantId) : r.variants.length === 1 ? r.variants[0] : undefined
  if (!v) return { guards: null, reason: r.status === 'expired' ? 'test_purged' : 'not_recorded' }
  return v.checks ? { guards: v.checks.guards } : { guards: null, reason: v.unavailable.checks ?? 'envelope_not_served' }
}
