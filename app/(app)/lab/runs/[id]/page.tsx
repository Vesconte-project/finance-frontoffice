import Link from 'next/link'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import Problem from '@/components/model-lab/Problem'
import LabPath from '@/components/model-lab/LabPath'
import { ExpiredResults, ResultsNotShown } from '@/components/model-lab/ResultStates'
import RunProgress from '@/components/model-lab/RunProgress'
import SetResults from '@/components/model-lab/SetResults'
import SetView from '@/components/model-lab/run/SetView'
import RunBlocks, { BLOCKS } from '@/components/model-lab/run/RunBlocks'
import KeepVariant from '@/components/model-lab/run/KeepVariant'
import { PastDataNote } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { basisLabel, keptVariantId } from '@/lib/model-lab/results'
import { isUuid } from '@/lib/model-lab/validate'
import { holdOutShown } from '@/lib/model-lab/holdout'

export const dynamic = 'force-dynamic'
export const metadata = { title: RUN.title }

/**
 * One run, one page (IA 2.3): its progress while it runs, its results once it has
 * them, under `/lab/runs/{id}`. A set opens on its set view; a single run on its one
 * variant. Until the platform reads a run by its test id (plan B1.3), the progress is
 * read by the job id the composer gets back and the results by the test id; both live
 * here, and the finished progress links to the results by their id. `?variant=v007`
 * opens one variant of a set in the same eight blocks, with a way back to the set.
 */
export default async function RunPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params
  const asked = (await searchParams).variant
  const variantId = typeof asked === 'string' && asked ? asked : null
  const back = { href: labHref.home(), label: 'All theses' }
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const { source, depth, viewer, mode } = await labContext()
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
  // A variant of a set named in the address must be one of its variants.
  const picked = set && variantId !== null ? r.variants.find((v) => v.id === variantId) ?? null : null
  if (set && variantId !== null && !picked && r.status !== 'expired') {
    return <Problem error={new ModelLabError('not-found')} back={{ href: labHref.run(r.id), label: 'Back to the set' }} />
  }
  // Which run of the thesis this is, and when it ran: the thesis lists its runs, newest first.
  const single = r.status === 'expired' ? null : !set ? r.variants[0] ?? null : picked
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
      <LabPath steps={picked
        ? [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title, href: labHref.run(r.id) }, { label: `Variant ${picked.id}` }]
        : [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]} />
      <header className="grid gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="max-w-4xl space-y-2">
          <h1 className="text-page-title text-content-primary">{picked ? `${title}, variant ${picked.id}` : title}</h1>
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
            {picked ? (
              <span className="text-content-primary" data-variant-values="">
                · {r.dimensions.map((d) => `${d.label} ${d.labels[d.values.findIndex((x) => x === picked.values[d.id])] ?? picked.values[d.id]}`).join(', ')}
              </span>
            ) : null}
            {set && at >= 0 ? <span data-run-index="">· {`${RUN.one} ${runs.length - at} of ${runs.length} on this thesis`}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:justify-end">
          {picked ? (
            <Link href={labHref.run(r.id)} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-back-to-set="">
              {`Back to the set of ${r.variants.length}`}
            </Link>
          ) : null}
          {single ? (
            <KeepVariant
              testId={r.id}
              variantId={single.id}
              guardsHold={!!single.checks?.guards.length && single.checks.guards.every((g) => g.state === 'holds')}
              kept={keptVariantId(r) === single.id}
            />
          ) : null}
          {r.status !== 'expired' ? (
            <Link href={labHref.compare({ testId: r.id, variantId: single?.id })} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-compare-entry="">
              Compare with…
            </Link>
          ) : null}
          {/* Depth changes every block below, so it sits at the head of them (FV-29). */}
          {(single && detail) || (set && r.status !== 'expired') ? <DepthSwitch depth={depth} lab={viewer.role === 'admin'} /> : null}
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
          <RunBlocks results={r} variant={single} detail={detail} evidence={own} ledger={at >= 0 ? { at: runs.length - at, of: runs.length } : null} depth={depth} holdOut={holdOutShown(mode) ? { kept: keptVariantId(r) === single.id } : null} />
        </div>
      ) : (
        <>
          <SetView results={r} depth={depth} />
          <SetResults results={r} />
        </>
      )}
      <PastDataNote />
    </div>
  )
}
