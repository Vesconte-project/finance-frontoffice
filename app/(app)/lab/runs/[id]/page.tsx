import DepthSwitch from '@/components/model-lab/DepthSwitch'
import Problem from '@/components/model-lab/Problem'
import LabPath from '@/components/model-lab/LabPath'
import { ExpiredResults, ResultsNotShown } from '@/components/model-lab/ResultStates'
import RunProgress from '@/components/model-lab/RunProgress'
import SetResults, { Receipt } from '@/components/model-lab/SetResults'
import { RunOutcome } from '@/components/model-lab/thesis/LatestRun'
import { PastDataNote } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError, type EvidencePerformance, type TestResults, type Variant } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { formatDay } from '@/lib/format-date'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { basisLabel } from '@/lib/model-lab/results'
import { isUuid } from '@/lib/model-lab/validate'

export const dynamic = 'force-dynamic'
export const metadata = { title: RUN.title }

/**
 * One run, one page (IA 2.3): its progress while it runs, its results once it has
 * them, under `/lab/runs/{id}`. A set opens on its set view; a single run on its one
 * variant. Until the platform reads a run by its test id (plan B1.3), the progress is
 * read by the job id the composer gets back and the results by the test id; both live
 * here, and the finished progress links to the results by their id.
 */
export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const back = { href: labHref.home(), label: 'All theses' }
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const { source, depth, viewer } = await labContext()
  const results = await load(() => source.getTestResults(id))

  if (!results.ok) {
    // Not a finished run's results: it may be a run still in progress, read by its own id.
    if (results.error.code === 'not-found' || results.error.code === 'conflict') {
      const run = await load(() => source.getRun(id))
      if (run.ok) return <RunProgress initial={run.data} />
      if (results.error.code === 'not-found') return <Problem error={run.error} back={back} />
    }
    return <ResultsNotShown error={results.error} />
  }

  const r = results.data
  const set = r.dimensions.length > 0 || r.variants.length > 1
  // Which run of the thesis this is, and when it ran: the thesis lists its runs, newest first.
  const thesis = await load(() => source.getThesis(r.thesisId))
  const runs = thesis.ok ? thesis.data.tests : []
  const at = runs.findIndex((t) => t.id === r.id)
  const day = at >= 0 ? formatDay(runs[at].at) : null
  const title = day ? `${RUN.title} of ${day}` : RUN.title
  const single = !set && r.status !== 'expired' ? r.variants[0] ?? null : null
  return (
    <div className="space-y-5">
      <LabPath steps={[{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]} />
      <header className="max-w-4xl space-y-2">
        <h1 className="text-page-title text-content-primary">{title}</h1>
        <p className="font-[var(--font-display)] text-lg leading-snug text-content-primary">{r.statement}</p>
        <p className="flex flex-wrap gap-x-2 text-caption text-content-muted" data-run-kind="">
          {set && r.status !== 'expired' ? (
            <>
              <span>{`Set of ${r.variants.length} variants from`}</span>
              <span className="text-content-primary">{r.dimensions.map((d) => `${d.label} (${d.values.length})`).join(' × ')}</span>
            </>
          ) : (
            <span>{set ? 'Set of variants' : `Single ${RUN.one}`}</span>
          )}
          {/* A single run's Outcome block carries its own basis badge; a set names it here. */}
          {set && r.status !== 'expired' ? <span data-return-basis="">· {basisLabel(r.variants[0]?.returnBasis)}</span> : null}
          {at >= 0 ? <span data-run-index="">· {`${RUN.one} ${runs.length - at} of ${runs.length} on this thesis`}</span> : null}
        </p>
      </header>
      {r.status === 'expired' ? <ExpiredResults results={r} /> : single ? <SingleRun results={r} variant={single} depth={depth} admin={viewer.role === 'admin'} /> : <SetResults results={r} />}
      <PastDataNote />
    </div>
  )
}

/** A variant's figures in the shape the run outcome reads. Worst fall and the benchmark's own return are not in a run's results, so they are left out, not drawn missing. */
function outcomeOf(r: TestResults, v: Variant): EvidencePerformance {
  const reasons: Record<string, string> = {}
  for (const [to, from] of [['returnAfterCosts', 'netReturn'], ['excessPoints', 'excessPoints'], ['sharpe', 'sharpe'], ['hitRate', 'hitRate'], ['series', 'series']] as const) {
    const reason = v.unavailable[from] ?? r.unavailable[from]
    if (reason) reasons[to] = reason
  }
  return {
    series: { dates: v.dates ?? r.dates, thesis: v.series, baseline: null, benchmark: v.benchmarkSeries ?? r.benchmarkSeries },
    stats: {
      returnAfterCosts: v.netReturn,
      worstFall: null,
      sharpe: v.sharpe,
      benchmarkReturn: null,
      excessPoints: v.excessPoints,
      hitRate: v.hitRate,
      grossReturn: v.grossReturn,
      costPoints: v.costPoints,
      costDragPoints: v.costDragPoints,
    },
    benchmarkSymbol: v.benchmarkSymbol,
    benchmarkDaysMissing: v.benchmarkDaysMissing,
    benchmarkDaysTotal: v.benchmarkDaysTotal,
    returnBasis: v.returnBasis,
    matchesLabelBasis: v.matchesLabelBasis,
    unavailable: reasons,
  }
}

/**
 * A single run: one variant, so no set view (no strip, no neighbours, no median). Its
 * outcome in the same blocks as the thesis's latest run, with the detail switch in
 * the outcome's header (FV-29), then what it cost. A set reads no depth: no switch.
 */
function SingleRun({ results, variant, depth, admin }: { results: TestResults; variant: Variant; depth: Depth; admin: boolean }) {
  return (
    <div className="space-y-5" data-single-run="">
      <section aria-labelledby="outcome-heading" className="overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--line)] px-5 py-3">
          <h2 id="outcome-heading" className="text-card-title text-content-primary">Outcome</h2>
          <DepthSwitch depth={depth} lab={admin} />
        </div>
        <div className="p-5">
          <RunOutcome perf={outcomeOf(results, variant)} depth={depth} omit={['worstFall', 'benchmarkReturn']} />
        </div>
      </section>
      <Receipt receipt={results.receipt} reason={results.unavailable.receipt} />
    </div>
  )
}
