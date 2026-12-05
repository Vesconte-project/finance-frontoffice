import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import LabPath from '@/components/model-lab/LabPath'
import Problem from '@/components/model-lab/Problem'
import ComparePrompt from '@/components/model-lab/compare/ComparePrompt'
import { ConfigDiff, Difference, Facts, JobGuardLine, Overlay, SideBySide, Sides, type CompareSideView } from '@/components/model-lab/compare/CompareView'
import { PastDataNote, Section } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { jobGuard, jobName, readRunsParam } from '@/lib/model-lab/compare'
import { type CompareRef, type TestResults, type TestSummary, type ThesisDetail, type Variant } from '@/lib/model-lab/contract'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { formatDay } from '@/lib/format-date'
import type { ModelLabSource } from '@/lib/model-lab/source'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Compare runs' }

const TITLE = 'Compare runs'
/** Other theses read for the picker; a longer list is cut, never paged in silently. */
const MAX_THESES = 20

function runName(tests: readonly TestSummary[], id: string): string {
  const day = formatDay(tests.find((t) => t.id === id)?.at)
  return day ? `${RUN.title} of ${day}` : RUN.title
}

function variantName(results: TestResults, v: Variant): string {
  if (results.dimensions.length === 0) return v.id
  return results.dimensions.map((d) => `${d.label} ${d.labels[d.values.findIndex((x) => x === v.values[d.id])] ?? String(v.values[d.id])}`).join(', ')
}

const isSet = (r: TestResults) => r.dimensions.length > 0 || r.variants.length > 1

function Row({ href, name, meta }: { href: string; name: string; meta: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-11 items-center justify-between gap-4 px-5 py-2.5 hover:bg-[var(--surface-soft)]">
        <span className="min-w-0">
          <span className="block text-body-sm font-medium text-content-primary">{name}</span>
          <span className="block truncate text-caption text-content-muted">{meta}</span>
        </span>
        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-content-muted" />
      </Link>
    </li>
  )
}

/** A set's variants, to pick the one this side stands for. */
function VariantPicker({ results, tag, href, back }: { results: TestResults; tag: 'A' | 'B'; href: (v: Variant) => string; back: { href: string; label: string } }) {
  return (
    <Section title={`Pick a variant for ${tag}`} aside={`${results.variants.length} variants`}>
      <div className="-m-5">
        <p className="border-b border-[var(--line)] px-5 py-3 text-caption text-content-muted">{results.statement}</p>
        <ul className="divide-y divide-[var(--line-soft,var(--line))]" aria-label="Variants">
          {results.variants.map((v) => <Row key={v.id} href={href(v)} name={variantName(results, v)} meta={v.id} />)}
        </ul>
        <p className="border-t border-[var(--line)] px-5 py-3 text-caption"><Link href={back.href} className="text-[var(--color-accent)] underline underline-offset-2">{back.label}</Link></p>
      </div>
    </Section>
  )
}

/**
 * Finished runs of the same job, this thesis first. Never every run: another job's runs
 * are not offered, and a run with no recorded job is not paired (the page says so first).
 */
async function RunPicker({ source, a, results, job }: { source: ModelLabSource; a: CompareRef; results: TestResults; job: string }) {
  const [own, list] = await Promise.all([load(() => source.getThesis(results.thesisId)), load(() => source.listTheses())])
  const others = list.ok ? list.data.filter((t) => t.id !== results.thesisId && t.job === job).slice(0, MAX_THESES) : []
  const details = await Promise.all(others.map((t) => load(() => source.getThesis(t.id))))
  const groups: { title: string; detail: ThesisDetail }[] = []
  if (own.ok) groups.push({ title: 'This thesis', detail: own.data })
  for (const d of details) if (d.ok) groups.push({ title: d.data.summary.statement, detail: d.data })
  const rows = groups
    .map((g) => ({ ...g, tests: g.detail.tests.filter((t) => t.status === 'completed' && t.job === job && (t.id !== a.testId || t.kind === 'set')) }))
    .filter((g) => g.tests.length > 0)
  return (
    <Section title="Compare with…" aside={`Job · ${jobName(job)}`}>
      <div className="-m-5 divide-y divide-[var(--line)]" data-run-picker="">
        {rows.length === 0 ? <p className="px-5 py-4 text-body-sm text-content-secondary">No other finished {RUN.many} of this job.</p> : null}
        {rows.map((g) => (
          <div key={g.detail.summary.id} data-picker-group={g.detail.summary.id === results.thesisId ? 'own' : 'other'}>
            <h3 className="truncate px-5 pt-3 text-caption text-content-muted" title={g.title}>{g.title}</h3>
            <ul className="divide-y divide-[var(--line-soft,var(--line))]" aria-label={g.title}>
              {g.tests.map((t) => (
                <Row
                  key={t.id}
                  href={labHref.compare(a, { testId: t.id })}
                  name={runName(g.detail.tests, t.id)}
                  meta={t.kind === 'set' ? `Set of ${t.variants} variants` : `Single ${RUN.one}`}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}

/**
 * Compare, `/lab/compare?runs=<id>[:v003],<id>[:v001]` (IA 2.3 and 2.6). Reached from a
 * run ("Compare with…") or a thesis's runs; never a nav item, and never a list of every
 * run. Two runs of the SAME job: What changed first, then the facts, then the difference
 * and the charts. When the jobs differ or are not recorded the page leads with one
 * honest line, shows the two runs' facts, and draws no difference and no shared chart.
 */
export default async function ComparePage({ searchParams }: { searchParams: Promise<{ runs?: string | string[] }> }) {
  const { refs, valid } = readRunsParam((await searchParams).runs)
  const back = { href: labHref.home(), label: 'Lab home' }
  if (!valid) return <ComparePrompt id="lab.compare.pick" href={labHref.home()} />
  const { source } = await labContext()
  const loaded = await Promise.all(refs.map((r) => load(() => source.getTestResults(r.testId))))
  const failed = loaded.find((l) => !l.ok)
  if (failed && !failed.ok) return <Problem error={failed.error} back={back} />
  const results = loaded.map((l) => (l.ok ? l.data : null)) as TestResults[]
  const [ra, rb] = results
  const [a, b] = refs
  const path = <LabPath steps={[{ label: ra.statement, href: labHref.thesis(ra.thesisId) }, { label: TITLE }]} />
  const head = <h1 className="text-page-title text-content-primary">{TITLE}</h1>

  // A set side without its variant: ask for it first, A before B.
  const pick = (r: TestResults, ref: CompareRef) => r.status === 'completed' && isSet(r) && !ref.variantId
  if (pick(ra, a)) {
    return (
      <div className="space-y-5">
        {path}
        {head}
        <VariantPicker results={ra} tag="A" href={(v) => labHref.compare({ testId: a.testId, variantId: v.id }, ...(b ? [b] : []))} back={{ href: labHref.run(a.testId), label: `Back to the ${RUN.one}` }} />
      </div>
    )
  }
  if (!b) {
    // One side: offer only runs of its job. A run with no recorded job is not paired.
    const own = await load(() => source.getThesis(ra.thesisId))
    const job = ra.job ?? (own.ok ? own.data.summary.job ?? null : null)
    if (!job) return <ComparePrompt id="lab.compare.no-job" href={labHref.run(a.testId)} />
    return (
      <div className="space-y-5">
        {path}
        {head}
        <RunPicker source={source} a={a} results={ra} job={job} />
      </div>
    )
  }
  if (pick(rb, b)) {
    return (
      <div className="space-y-5">
        {path}
        {head}
        <VariantPicker results={rb} tag="B" href={(v) => labHref.compare(a, { testId: b.testId, variantId: v.id })} back={{ href: labHref.compare(a), label: 'Pick another run' }} />
      </div>
    )
  }

  const variantOf = (r: TestResults, ref: CompareRef) => (ref.variantId ? r.variants.find((v) => v.id === ref.variantId) : r.variants[0]) ?? null
  const va = variantOf(ra, a)
  const vb = variantOf(rb, b)
  const [comparison, da, db, ta, tb] = await Promise.all([
    load(() => source.compareRuns(a, b)),
    va ? load(() => source.getVariantDetail(ra.id, va.id)) : Promise.resolve(null),
    vb ? load(() => source.getVariantDetail(rb.id, vb.id)) : Promise.resolve(null),
    load(() => source.getThesis(ra.thesisId)),
    ra.thesisId === rb.thesisId ? Promise.resolve(null) : load(() => source.getThesis(rb.thesisId)),
  ])
  if (!comparison.ok) {
    return (
      <div className="space-y-5">
        {path}
        {head}
        <Problem error={comparison.error} back={{ href: labHref.compare(a), label: 'Pick another run' }} />
      </div>
    )
  }

  const c = comparison.data
  const guard = jobGuard(c)
  // An expired side has no facts to guard; its own reason is shown in their place.
  const withheld = c.facts !== null && guard.state !== 'same'
  const testsA = ta.ok ? ta.data.tests : []
  const testsB = tb === null ? testsA : tb.ok ? tb.data.tests : []
  const side = (tag: 'A' | 'B', r: TestResults, v: Variant | null, tests: readonly TestSummary[], detail: typeof da): CompareSideView => ({
    tag,
    name: `${runName(tests, r.id)}${v && isSet(r) ? ` · ${variantName(r, v)}` : ''}`,
    statement: r.statement,
    job: (tag === 'A' ? guard.a : guard.b) ? jobName((tag === 'A' ? guard.a : guard.b) as string) : null,
    href: labHref.run(r.id),
    detail: detail?.ok ? detail.data : null,
  })
  const sa = side('A', ra, va, testsA, da)
  const sb = side('B', rb, vb, testsB, db)
  return (
    <div className="space-y-5" data-comparable={!withheld && c.comparable ? 'yes' : 'no'} data-job-state={guard.state}>
      {path}
      {head}
      <Sides a={sa} b={sb} change={labHref.compare(a)} />
      {/* With no facts to hold back, the guard's own line still says what it found. */}
      {!withheld && guard.state !== 'same' ? <JobGuardLine guard={guard} /> : null}
      {withheld ? (
        <>
          <JobGuardLine guard={guard} />
          <Facts comparison={c} />
        </>
      ) : (
        <>
          <ConfigDiff rows={c.configDiff} reason={c.unavailable.configDiff} />
          <Facts comparison={c} />
          <Difference comparison={c} />
          {/* Never re-based to fit: one axis only when every fact is the same. */}
          {c.comparable ? <Overlay a={sa} b={sb} /> : <SideBySide a={sa} b={sb} />}
        </>
      )}
      <PastDataNote />
    </div>
  )
}
