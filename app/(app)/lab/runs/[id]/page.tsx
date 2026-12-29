import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import Problem from '@/components/model-lab/Problem'
import QuestionResult from '@/components/model-lab/question/answer/QuestionResult'
import RunState from '@/components/model-lab/question/answer/RunState'
import LabPath from '@/components/model-lab/LabPath'
import { ExpiredResults, ResultsNotShown } from '@/components/model-lab/ResultStates'
import RunProgress from '@/components/model-lab/RunProgress'
import RunBlocks, { BLOCKS } from '@/components/model-lab/run/RunBlocks'
import RunReport from '@/components/model-lab/run/report/RunReport'
import RunWarnings from '@/components/model-lab/run/RunWarnings'
import KeepVariant from '@/components/model-lab/run/KeepVariant'
import OfferDelete from '@/components/model-lab/OfferDelete'
import { PastDataNote } from '@/components/model-lab/ui'
import { readQuestionRun } from '@/lib/model-lab/question/run-page'
import { coinsOf } from '@/lib/model-lab/question/server'
import { labContext, load, readLabRemovals } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { keptVariantId } from '@/lib/model-lab/results'
import { isUuid } from '@/lib/model-lab/validate'
import { holdOutShown } from '@/lib/model-lab/holdout'
import { guardsHold } from '@/lib/model-lab/guards'
import { isSignalRun } from '@/lib/model-lab/signal-view'
import { readViewChoice } from '@/lib/model-lab/run-view'
import { evidenceDocumentTitle, leadVariant, runDayTitle, readEvidence, readReportTab } from '@/lib/model-lab/run-report'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'
const one = (x: string | string[] | undefined) => (typeof x === 'string' && x ? x : null)

/*
 * The run's results and its thesis, read once per request (React `cache`): the page and its
 * document title share the same reads, never a second round-trip to the backend.
 */
const readResults = cache(async (id: string) => {
  const { source } = await labContext()
  return load(() => source.getTestResults(id))
})
const readThesis = cache(async (thesisId: string) => {
  const { source } = await labContext()
  return load(() => source.getThesis(thesisId))
})

/** Each evidence page under Checks names itself in the document title: "Placebo and leakage · Dec 4 run" (§9 "Focus on arrival"); every other view is the run. */
export async function generateMetadata({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const [{ id }, query] = await Promise.all([params, searchParams])
  const page = one(query.tab) === 'checks' ? readEvidence(one(query.evidence)) : null
  const run = await surfaceMetadata('/lab/runs/[id]', { title: RUN.title })
  if (!page && isUuid(id)) {
    const question = await readQuestionRun(id, one(query.version))
    if (question?.state === 'answer') return { title: question.answer.short_name }
    return run
  }
  if (!page || !isUuid(id)) return run
  const results = await readResults(id)
  const thesis = results.ok ? await readThesis(results.data.thesisId) : null
  return { title: evidenceDocumentTitle(page, (thesis?.ok ? runDayTitle(thesis.data.tests, id) : null) ?? RUN.title) }
}

/**
 * One run, one page (IA 2.3): its progress while it runs, its report once it has results,
 * under `/lab/runs/{id}`. The report (FO-4, round-3 RunReport) is addressable tabs, `?tab=falls`,
 * `costs`, `checks`, `details`, and a set's `?tab=variants` page; `?block=` opens one block in full.
 * A set leads with the variant in the address, else its kept one, else its base one, never the
 * best. A signal test keeps its own eight-block view. The progress is read by the job id the
 * composer gets back and the results by the test id; both live here.
 */
export default async function RunPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params
  const query = await searchParams
  const variantId = one(query.variant)
  const back = { href: labHref.home(), label: 'All theses' }
  const { source, viewer, mode } = await labContext()
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  // Asked now and waited for only where it is drawn (`OfferDelete`).
  void readLabRemovals()
  // A question has its own answer; a run with money answers 404 there, so each run has one way.
  const question = await readQuestionRun(id, one(query.version))
  if (question?.state === 'ended') redirect(question.href)
  if (question?.state === 'run') return <RunState run={question.run} />
  if (question?.state === 'answer') return <QuestionResult answer={question.answer} drawing={question.drawing} apart={question.apart} drawingFailed={question.drawingFailed} coins={coinsOf(viewer)} />
  if (question?.state === 'failed') return <Problem error={question.error} back={back} />
  const results = await readResults(id)

  if (!results.ok) {
    // Not a finished run's results: it may be a run still in progress, read by its own id.
    if (results.error.code === 'not-found' || results.error.code === 'conflict') {
      const run = await load(() => source.getRun(id))
      if (run.ok) {
        const { testId, thesisId } = run.data
        return <RunProgress initial={run.data} remove={testId ? <OfferDelete kind="run" id={testId} after={thesisId ? labHref.thesis(thesisId) : labHref.home()} /> : null} />
      }
      if (results.error.code === 'not-found') return <Problem error={run.error} back={back} />
    }
    return <ResultsNotShown id={id} error={results.error} />
  }

  const r = results.data
  const set = r.dimensions.length > 0 || r.variants.length > 1
  const keptId = keptVariantId(r)
  const lead = r.status === 'expired' ? null : leadVariant(r, set ? variantId : null, keptId)
  // A variant of a set named in the address must be one of its variants.
  if (r.status !== 'expired' && !lead && variantId !== null) {
    return <Problem error={new ModelLabError('not-found')} back={{ href: labHref.run(r.id), label: 'Back to the set' }} />
  }
  const v = lead?.variant ?? null
  const job = r.job ?? v?.job ?? null
  // The rail: one read of the run index for this thesis and job, never one read per run.
  // The run in the money the address asks for, beside every comparison (ENG-1724). Asked now, waited for where it is drawn.
  const choice = readViewChoice(query)
  const view = v && (set || !isSignalRun(v.envelope, null)) ? load(() => source.runView(r.id, v.id, choice)) : null
  const [thesis, detail, evidence, capabilities, runIndex] = await Promise.all([
    readThesis(r.thesisId),
    v ? load(() => source.getVariantDetail(r.id, v.id)) : Promise.resolve(null),
    v ? load(() => source.getEvidence(r.thesisId)) : Promise.resolve(null),
    load(() => source.capabilities()),
    job ? load(() => source.listRuns({ job, thesisId: r.thesisId })) : Promise.resolve(null),
  ])
  const runs = thesis.ok ? thesis.data.tests : []
  const at = runs.findIndex((t) => t.id === r.id)
  // As on the round-3 boards: "Dec 4 run".
  const title = runDayTitle(runs, r.id) ?? RUN.title
  const ledger = at >= 0 ? { at: runs.length - at, of: runs.length } : null
  // The thesis's evidence reads its latest run only; it is used here only when it reads this one.
  const own = evidence?.ok && evidence.data.testId === r.id && (evidence.data.variantId === null || evidence.data.variantId === v?.id) ? evidence.data : null

  if (r.status === 'expired' || !v || !detail || !lead) {
    return (
      <div className="space-y-5">
        <LabPath steps={[{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]} />
        <h1 className="text-page-title text-content-primary">{title}</h1>
        <ExpiredResults results={r} unit={viewer.quota.unit} holdOut={holdOutShown(mode)} />
        <PastDataNote />
      </div>
    )
  }

  // A signal test keeps its own view: no model, no positions, eight blocks. It has no money, so no view of it was asked for.
  if (!view || (!set && isSignalRun(v.envelope, detail.ok ? detail.data : null))) {
    return (
      <div className="space-y-5">
        <LabPath steps={[{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]} />
        <header className="grid gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="max-w-4xl space-y-2">
            <h1 className="text-page-title text-content-primary">{title}</h1>
            <p className="font-[var(--font-display)] text-lg leading-snug text-content-primary">{r.statement}</p>
            <p className="flex flex-wrap gap-x-2 text-caption text-content-muted" data-run-kind="">
              <span>Signal test · no model, no positions</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:justify-end">
            {viewer.plan === 'internal' ? <KeepVariant testId={r.id} variantId={v.id} guardsHold={guardsHold(v.checks?.guards)} kept={keptId === v.id} /> : null}
            <Link href={labHref.compare({ testId: r.id, variantId: v.id })} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-compare-entry="">
              Compare with…
            </Link>
            <OfferDelete kind="run" id={r.id} after={labHref.thesis(r.thesisId)} models={keptId ? 1 : 0} />
          </div>
        </header>
        <RunWarnings receipt={r.receipt} />
        <div className="xl:grid xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-8">
          <nav aria-label="Blocks" className="hidden xl:block">
            <ol className="sticky top-24 space-y-1.5 text-caption">
              {BLOCKS.map(([blockId, name], k) => (
                <li key={blockId}>
                  <a href={`#${blockId}`} className="inline-flex min-h-6 items-center gap-2 text-content-muted hover:text-content-primary">
                    <span className="font-mono">{k + 1}</span>
                    {name}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <RunBlocks results={r} variant={v} detail={detail} evidence={own} ledger={ledger} holdOut={holdOutShown(mode) ? { kept: keptId === v.id, canOpen: viewer.plan === 'internal', unit: viewer.quota.unit } : null} />
        </div>
        <PastDataNote />
      </div>
    )
  }

  return (
    <RunReport
      results={r}
      variant={v}
      chosen={lead.why}
      detail={detail}
      evidence={own}
      thesis={thesis.ok ? thesis.data : null}
      capabilities={capabilities.ok ? capabilities.data : null}
      viewer={viewer}
      holdOut={holdOutShown(mode)}
      tab={readReportTab(one(query.tab), set)}
      evidencePage={one(query.tab) === 'checks' ? readEvidence(one(query.evidence)) : null}
      title={title}
      ledger={ledger}
      runs={runIndex?.ok ? runIndex.data.items : null}
      choice={choice}
      view={view}
    />
  )
}
