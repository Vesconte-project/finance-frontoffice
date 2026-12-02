import Problem from '@/components/model-lab/Problem'
import LabPath from '@/components/model-lab/LabPath'
import { ExpiredResults, ResultsNotShown } from '@/components/model-lab/ResultStates'
import RunProgress from '@/components/model-lab/RunProgress'
import SetResults from '@/components/model-lab/SetResults'
import { PastDataNote } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { basisLabel } from '@/lib/model-lab/results'
import { isUuid } from '@/lib/model-lab/validate'

export const dynamic = 'force-dynamic'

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
  const { source } = await labContext()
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
  const set = r.dimensions.length > 0
  return (
    <div className="space-y-5">
      <LabPath steps={[{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: RUN.title }]} />
      <header className="max-w-4xl space-y-2">
        <h1 className="text-page-title text-content-primary">{RUN.title}</h1>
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
          {r.status !== 'expired' ? <span data-return-basis="">· {basisLabel(null)}</span> : null}
        </p>
      </header>
      {r.status === 'expired' ? <ExpiredResults results={r} /> : <SetResults results={r} />}
      <PastDataNote />
    </div>
  )
}
