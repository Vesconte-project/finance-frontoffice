import { MISSING_REASON } from '@/lib/missing-value'
import Link from 'next/link'
import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import LabPath from '@/components/model-lab/LabPath'
import CompareQuestions from '@/components/model-lab/question/compare/CompareQuestions'
import { readAnswersParam } from '@/lib/model-lab/question/compare'
import { questionContext } from '@/lib/model-lab/question/server'
import Problem from '@/components/model-lab/Problem'
import ComparePrompt from '@/components/model-lab/compare/ComparePrompt'
import { ConfigDiff, Difference, Facts, JobGuardLine, SideBySide, type CompareSideView } from '@/components/model-lab/compare/CompareView'
import { BAheadHero, CompareReturn, GapEachYear, PickTwo, SideCard, type PickerSearch } from '@/components/model-lab/results/CompareBlocks'
import { nextView, parseRunsView, previousView, runsQueryOf, withPickerParams } from '@/lib/model-lab/runs-view'
import { readRunSearch, searches } from '@/lib/model-lab/run-search'
import type { RunsQuery } from '@/lib/model-lab/read-models'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import LabTabs from '@/components/model-lab/frame/LabTabs'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import ChoiceLink from '@/components/ui/ChoiceLink'
import BeingBuilt from '@/components/ui/BeingBuilt'
import BlockFrame from '@/components/model-lab/frame/BlockFrame'
import Fold from '@/components/model-lab/results/Fold'
import { boardElement } from '@/lib/model-lab/board-elements'
import { buttonClass } from '@/components/ui/Button'
import { PastDataNote, Section, Tag } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { comparedYears, differenceView, jobGuard, jobName, pickableRuns, readRunsParam, sharedAxis } from '@/lib/model-lab/compare'
import MorePicks from '@/components/model-lab/results/MorePicks'
import { jobEntry } from '@/lib/model-lab/run-report'
import { reasonText } from '@/lib/model-lab/results'
import { periodsView, settingText } from '@/lib/model-lab/results-view'
import { periodsDifferText } from '@/lib/model-lab/test-periods'
import type { Job } from '@/lib/model-lab/jobs'
import { ModelLabError, type CompareRef, type TestResults, type TestSummary, type Variant } from '@/lib/model-lab/contract'
import { LAB_NAV, RUN, labHref } from '@/lib/model-lab/ia'
import { formatDay } from '@/lib/format-date'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'
export async function generateMetadata() {
  return surfaceMetadata('/lab/compare', { title: 'Compare runs' })
}

const TITLE = 'Compare runs'
/** Other theses read for the picker; a longer list is cut, never paged in silently. */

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
const COMPARE_TABS = ['overview', 'measures', 'checks', 'features'] as const
type CompareTab = (typeof COMPARE_TABS)[number]
const TAB_LABEL: Readonly<Record<CompareTab, string>> = { overview: 'Overview', measures: 'Measures', checks: 'Checks', features: 'Features' }
const readTab = (x: unknown): CompareTab => (typeof x === 'string' && (COMPARE_TABS as readonly string[]).includes(x) ? (x as CompareTab) : 'overview')
const withTab = (href: string, tab: CompareTab) => (tab === 'overview' ? href : `${href}${href.includes('?') ? '&' : '?'}tab=${tab}`)
const FAMILY_OF_WHO: Readonly<Record<string, string>> = { momentum: 'Momentum', lowvol: 'Volatility', value: 'Value', quality: 'Quality', growth: 'Growth', liquid: 'Liquidity' }

type CompareQuery = { answers?: string | string[]; runs?: string | string[]; tab?: string | string[]; q?: string | string[]; cursor?: string | string[]; trail?: string | string[] }

async function ComparedQuestions({ asked }: { asked: string | string[] }) {
  const back = { href: labHref.runs(), label: LAB_NAV.runs }
  const sides = readAnswersParam(asked)
  if (!sides) return <Problem error={new ModelLabError('not-found')} back={back} />
  const { api } = await questionContext()
  // Not waited for: the difference comes into its own place.
  const apart = sides[1] ? load(() => api.compare(sides[0], sides[1]!)) : null
  const [a, b, others] = await Promise.all([
    load(() => api.answer(sides[0].testId, { version: sides[0].version })),
    sides[1] ? load(() => api.answer(sides[1]!.testId, { version: sides[1]!.version })) : null,
    sides[1] ? null : load(() => api.questions({ state: 'finished' })),
  ])
  const failed = !a.ok ? a.error : b && !b.ok ? b.error : null
  if (failed) return <Problem error={failed} back={back} />
  return <CompareQuestions a={a.ok ? a.data : null!} b={b?.ok ? b.data : null} others={others?.ok ? others.data : null} apart={apart} />
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<CompareQuery> }) {
  const query = await searchParams
  const { source, viewer } = await labContext()
  // Two questions stand side by side on their own view; two runs with money keep theirs.
  if (query.answers) return <ComparedQuestions asked={query.answers} />
  // The picker's search and page (round-3 Compare "Search runs"), read as the Runs page reads its own.
  const pick = parseRunsView({ q: query.q, cursor: query.cursor, trail: query.trail })
  // A search or a page in the address pages by the address (Previous / Next); otherwise further pages load in place (MorePicks).
  const pagedByAddress = !!pick.q || !!pick.cursor
  // Paged by the address: the Runs page's query and page size. Otherwise the index's own first page, which MorePicks continues with the same query.
  const pickQuery = (job: Job, thesisId: string): RunsQuery => (pagedByAddress ? { ...runsQueryOf({ ...pick, kept: null, universeKind: null, thesisId }, job), job } : { job, thesisId })
  const pickerSearch = (here: string, tab: string | null, nextCursor: string | null): PickerSearch => {
    const [action, raw] = here.split('?')
    const hidden: Record<string, string> = Object.fromEntries(new URLSearchParams(raw ?? ''))
    if (tab && tab !== 'overview') hidden.tab = tab
    const base = tab && tab !== 'overview' ? withTab(here, tab as CompareTab) : here
    const previous = previousView(pick)
    return {
      action,
      hidden,
      value: pick.q,
      filtered: searches(readRunSearch(pick.q)),
      clearHref: base,
      previousHref: previous ? withPickerParams(base, previous) : null,
      nextHref: nextCursor ? withPickerParams(base, nextView(pick, nextCursor)) : null,
    }
  }
  const { refs, valid } = readRunsParam(query.runs)
  const tab = readTab(query.tab)
  const back = { href: labHref.home(), label: 'Lab home' }
  if (!valid) return <ComparePrompt id="lab.compare.pick" href={labHref.home()} />
  // The job's name in the board's words ("Beat a benchmark") comes from the capabilities, read once beside the runs.
  const [capabilities, ...loaded] = await Promise.all([load(() => source.capabilities()), ...refs.map((r) => load(() => source.getTestResults(r.testId)))])
  const jobLabel = (job: string) => jobEntry(capabilities.ok ? capabilities.data : null, job)?.name ?? jobName(job)
  const failed = loaded.find((l) => !l.ok)
  if (failed && !failed.ok) return <Problem error={failed.error} back={back} />
  const results = loaded.map((l) => (l.ok ? l.data : null)) as TestResults[]
  const [ra, rb] = results
  const [a, b] = refs
  const path = <LabPath steps={[{ label: ra.statement, href: labHref.thesis(ra.thesisId) }, { label: TITLE }]} />
  const head = <h1 className="text-page-title text-content-primary">{TITLE}</h1>

  // A set side without its variant: ask for it first, A before B.
  const pickVariant = (r: TestResults, ref: CompareRef) => r.status === 'completed' && isSet(r) && !ref.variantId
  if (pickVariant(ra, a)) {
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
    // One read of the run index for this thesis and job, never one read per thesis or run; further pages on the reader's ask.
    const index = await load(() => source.listRuns(pickQuery(job as Job, ra.thesisId)))
    const items = index.ok ? pickableRuns(index.data.items, { aId: a.testId, picking: 'b' }) : null
    return (
      <div className="space-y-5">
        {path}
        {head}
        <PickTwo items={items} itemsMissing={MISSING_REASON.notLoaded} jobName={jobLabel(job)} aId={a.testId} bId={null} hrefA={(id) => labHref.compare({ testId: id })} hrefB={(id) => labHref.compare(a, { testId: id })} search={pickerSearch(labHref.compare(a), null, index.ok && pagedByAddress ? index.data.nextCursor : null)}>
          {index.ok && index.data.nextCursor && !pagedByAddress ? <MorePicks job={job as Job} thesisId={ra.thesisId} cursor={index.data.nextCursor} a={a} b={null} listed={index.data.items.map((i) => i.testId)} /> : null}
        </PickTwo>
      </div>
    )
  }
  if (pickVariant(rb, b)) {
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
    job: (tag === 'A' ? guard.a : guard.b) ? jobLabel((tag === 'A' ? guard.a : guard.b) as string) : null,
    href: labHref.run(r.id),
    detail: detail?.ok ? detail.data : null,
  })
  const sa = side('A', ra, va, testsA, da)
  const sb = side('B', rb, vb, testsB, db)
  const thesis = ta.ok ? ta.data : null
  const job = guard.a ?? ra.job ?? null
  const index = job ? await load(() => source.listRuns(pickQuery(job as Job, ra.thesisId))) : null
  const family = thesis ? FAMILY_OF_WHO[thesis.summary.sentence.who] ?? null : null
  const benchmark = va?.benchmarkSymbol ?? 'Benchmark'
  // The difference's state and words are the served reason's (finance-backend `compare`): a plan
  // reason locks it, any other reason says why it was not worked out (differenceView).
  const diff = differenceView(c)
  const planWithholds = diff.state === 'locked'
  // Never re-based to fit: one axis only when every fact is the same and the runs share every day.
  const axis = c.comparable ? sharedAxis(sa.detail, sb.detail, c.difference) : null
  const yearsCount = comparedYears(sa.detail, sb.detail, c.difference)
  const heroState = diff.state
  const heroReason = diff.reason
  // The facts' durable rows are read from Pro up (MINIMUM_PLAN `compare_difference`): on Free the backend
  // serves them as not recorded, so "Comparable?" is locked by the plan, in the served plan reason when there is one.
  const factsWithheld = viewer.plan === 'free'
  const planLocked = (title: string, element?: string) => (
    <div className="min-w-0" {...(element ? boardElement(element) : {})} data-plan-withheld="">
      <BlockFrame title={title} state="locked" reason={diff.state === 'locked' ? diff.reason : reasonText('internal_plan_required')} plan="pro" structure={{ chartHeight: 150 }} level={2} className="h-full" />
    </div>
  )
  const periodsDiffer = periodsDifferText(c.a.testPeriods, c.b.testPeriods)
  const here = labHref.compare(a, b)
  const tabs = COMPARE_TABS.map((t) => ({ key: t, label: TAB_LABEL[t], href: withTab(here, t) }))
  const sentence = (
    <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      {family ? <FamilyMark family={family} className="items-start [&>span:last-child]:whitespace-normal [&>span:first-child]:mt-[0.45em]">{ra.statement}</FamilyMark> : <span>{ra.statement}</span>}
      {job ? <span data-job={job}><Tag className="h-auto py-0.5 text-caption"><span className="mr-1.5 text-content-muted">Job</span>{jobLabel(job)}</Tag></span> : null}
    </span>
  )
  const model = (v: Variant | null) => settingText(v?.values, 'model')
  // As on the board: "Dec 2 · single", "Dec 4 · v3".
  const cardName = (r: TestResults, v: Variant | null, tests: readonly TestSummary[]) => `${formatDay(tests.find((t) => t.id === r.id)?.at) ?? RUN.title}${isSet(r) ? (v ? ` · ${v.id}` : '') : ' · single'}`
  // On Free the facts are withheld by the plan, not unrecorded: no "Not compared" claim.
  const notCompared = withheld && !planWithholds
  const overview = notCompared ? (
    <div className="space-y-4">
      <section aria-label="Not compared" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" data-not-compared="">
        <p className="text-caption uppercase tracking-[0.08em] text-content-secondary">Not compared</p>
        <h2 className="mt-1 text-card-title text-content-primary">{guard.state === 'differs' ? 'Different questions' : 'Job not recorded'}</h2>
        <div className="mt-2"><JobGuardLine guard={guard} /></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={labHref.run(ra.id)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Open A</Link>
          <Link href={labHref.run(rb.id)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Open B</Link>
        </div>
      </section>
      <Facts comparison={c} />
    </div>
  ) : (
    <div className="space-y-4">
      <ConfigDiff rows={c.configDiff} reason={c.unavailable.configDiff} />
      <div className="grid gap-4 lg:grid-cols-2">
        <BAheadHero difference={c.difference} state={heroState} reason={heroReason} />
        <Fold summary="Gap each year" from="md">
          {c.difference?.calendarYears.length ? (
            <GapEachYear years={c.difference.calendarYears} counts={yearsCount} />
          ) : planWithholds ? (
            planLocked('Gap each year', 'compare.gap-years')
          ) : !c.difference ? (
            // Not worked out for a served reason: the years say the same reason as the hero, at their size.
            <div className="min-w-0 md:min-h-[259px]" {...boardElement('compare.gap-years')} data-gap-years-not-evaluated="">
              <BlockFrame title="Gap each year" state="not_evaluated" reason={diff.reason} level={2} className="h-full" />
            </div>
          ) : (
            <BeingBuilt size="block" height={250} label="Gap each year" headingLevel="h2" element="compare.gap-years">How far B was ahead of A in each calendar year.</BeingBuilt>
          )}
        </Fold>
      </div>
      <Fold summary="Growth of 1" from="md">
        {axis ? <CompareReturn a={sa.detail} b={sb.detail} axis={axis} benchmark={benchmark} /> : <SideBySide a={sa} b={sb} />}
      </Fold>
    </div>
  )
  const body = tab === 'measures' ? (
    <div className="space-y-4">
      {factsWithheld ? planLocked('Comparable?') : <Facts comparison={c} />}
      {withheld || planWithholds ? null : <Difference comparison={c} yearsCount={yearsCount} />}
    </div>
  ) : tab === 'checks' ? (
    <BeingBuilt size="block" height={420} label="Checks side by side" headingLevel="h2">Each check’s mark for A and for B, row by row.</BeingBuilt>
  ) : tab === 'features' ? (
    <BeingBuilt size="block" height={420} label="Features side by side" headingLevel="h2">The features each run learned from, and which differ.</BeingBuilt>
  ) : overview
  const picker = (
    <PickTwo items={index?.ok ? pickableRuns(index.data.items, { aId: a.testId, picking: 'both' }) : null} itemsMissing={index ? MISSING_REASON.notLoaded : 'Not shown'} jobName={job ? jobLabel(job) : null} aId={a.testId} bId={b.testId} hrefA={(id) => labHref.compare({ testId: id }, b)} hrefB={(id) => labHref.compare(a, { testId: id })} search={index ? pickerSearch(here, tab, index.ok && pagedByAddress ? index.data.nextCursor : null) : null}>
      {job && index?.ok && index.data.nextCursor && !pagedByAddress ? <MorePicks job={job as Job} thesisId={ra.thesisId} cursor={index.data.nextCursor} a={a} b={b} listed={index.data.items.map((i) => i.testId)} /> : null}
    </PickTwo>
  )
  return (
    <div data-comparable={!withheld && c.comparable ? 'yes' : 'no'} data-job-state={guard.state}>
      <PageFrame title={TITLE} path={{ steps: [{ label: ra.statement, href: labHref.thesis(ra.thesisId) }, { label: 'Compare' }] }} sentence={sentence}>
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_18.75rem] xl:items-start">
          <div className="min-w-0 space-y-4">
            <div className="space-y-2">
              <ol className="flex flex-col items-stretch gap-2 md:flex-row md:items-center md:gap-3" aria-label="Runs compared">
                <li className="min-w-0 flex-1" data-compare-side="A" data-side-job={sa.job ?? ''}><SideCard tag="A" name={cardName(ra, va, testsA)} model={model(va)} job={sa.job} periods={periodsView(c.a)} variant={va} removed={c.a.status === 'expired'} benchmark={benchmark} href={sa.href} /></li>
                <li className="self-center"><ChoiceLink chooses="runs" href={withTab(labHref.compare(b, a), tab)} aria-label="Swap A and B" className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--line)] text-content-primary hover:bg-[var(--surface)]" data-swap=""><ArrowLeftRight aria-hidden="true" className="h-4 w-4" /></ChoiceLink></li>
                <li className="min-w-0 flex-1" data-compare-side="B" data-side-job={sb.job ?? ''}><SideCard tag="B" name={cardName(rb, vb, testsB)} model={model(vb)} job={sb.job} periods={periodsView(c.b)} variant={vb} removed={c.b.status === 'expired'} benchmark={benchmark} href={sb.href} /></li>
              </ol>
              {periodsDiffer ? <p className="text-caption text-content-secondary md:text-body-sm" data-periods-differ="">{periodsDiffer}</p> : null}
            </div>
            {!withheld && !planWithholds && guard.state !== 'same' ? <JobGuardLine guard={guard} /> : null}
            <LabTabs items={tabs} activeKey={tab} label="Compare" />
            {body}
          </div>
          <Fold summary="Pick two runs" from="md">{picker}</Fold>
        </div>
      </PageFrame>
      <PastDataNote />
    </div>
  )
}
