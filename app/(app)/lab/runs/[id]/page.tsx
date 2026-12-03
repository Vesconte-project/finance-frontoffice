import Link from 'next/link'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import Problem from '@/components/model-lab/Problem'
import LabPath from '@/components/model-lab/LabPath'
import { ExpiredResults, ResultsNotShown } from '@/components/model-lab/ResultStates'
import RunProgress from '@/components/model-lab/RunProgress'
import SetResults from '@/components/model-lab/SetResults'
import RunBlocks, { BLOCKS } from '@/components/model-lab/run/RunBlocks'
import { PastDataNote } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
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
  const single = !set && r.status !== 'expired' ? r.variants[0] ?? null : null
  const [thesis, detail, evidence] = await Promise.all([
    load(() => source.getThesis(r.thesisId)),
    single ? load(() => source.getVariantDetail(r.id, single.id)) : Promise.resolve(null),
    single ? load(() => source.getEvidence(r.thesisId)) : Promise.resolve(null),
  ])
  const runs = thesis.ok ? thesis.data.tests : []
  const at = runs.findIndex((t) => t.id === r.id)
  const day = at >= 0 ? formatDay(runs[at].at) : null
  const title = day ? `${RUN.title} of ${day}` : RUN.title
  // The thesis's evidence reads its latest run only; it is used here only when it reads this one.
  const own = evidence?.ok && evidence.data.testId === r.id && (evidence.data.variantId === null || evidence.data.variantId === single?.id) ? evidence.data : null
  return (
    <div className="space-y-5">
      <LabPath steps={[{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]} />
      <header className="grid gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="max-w-4xl space-y-2">
          <h1 className="text-page-title text-content-primary">{title}</h1>
          <p className="font-[var(--font-display)] text-lg leading-snug text-content-primary">{r.statement}</p>
          <p className="flex flex-wrap gap-x-2 text-caption text-content-muted" data-run-kind="">
            {set && r.status !== 'expired' ? (
              <>
                <span>{`Set of ${r.variants.length} variants from`}</span>
                <span className="text-content-primary">{r.dimensions.map((d) => `${d.label} (${d.values.length})`).join(' × ')}</span>
              </>
            ) : (
              <span>{set ? 'Set of variants' : single?.envelope?.kind === 'signal_test' ? 'Signal test · no model, no positions' : `Single ${RUN.one}`}</span>
            )}
            {set && r.status !== 'expired' ? <span data-return-basis="">· {basisLabel(r.variants[0]?.returnBasis)}</span> : null}
            {set && at >= 0 ? <span data-run-index="">· {`${RUN.one} ${runs.length - at} of ${runs.length} on this thesis`}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:justify-end">
          {r.status !== 'expired' ? (
            <Link href={labHref.compare({ testId: r.id, variantId: single?.id })} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-compare-entry="">
              Compare with…
            </Link>
          ) : null}
          {/* Depth changes every block below, so it sits at the head of them (FV-29). */}
          {single && detail ? <DepthSwitch depth={depth} lab={viewer.role === 'admin'} /> : null}
        </div>
      </header>
      {r.status === 'expired' ? (
        <ExpiredResults results={r} />
      ) : single && detail ? (
        <div className="xl:grid xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-8">
          <nav aria-label="Blocks" className="hidden xl:block">
            <ol className="sticky top-24 space-y-1.5 text-caption">
              {BLOCKS.map(([id, name], k) => (
                <li key={id}>
                  <a href={`#${id}`} className="inline-flex min-h-6 items-center gap-2 text-content-muted hover:text-content-primary">
                    <span className="font-mono">{k + 1}</span>
                    {name}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <RunBlocks results={r} variant={single} detail={detail} evidence={own} ledger={at >= 0 ? { at: runs.length - at, of: runs.length } : null} depth={depth} />
        </div>
      ) : (
        <SetResults results={r} />
      )}
      <PastDataNote />
    </div>
  )
}
