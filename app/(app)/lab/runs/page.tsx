import Link from 'next/link'
import { Suspense } from 'react'
import { ChevronDown } from 'lucide-react'
import AddressTurns from '@/components/arrival/AddressTurns'
import LabErrorPrompt from '@/components/model-lab/Problem'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { ComparePickProvider, PickTray } from '@/components/model-lab/runs/ComparePick'
import { GroupSwitch, JobSwitch, KeptSwitch } from '@/components/model-lab/runs/RunsControls'
import RunsByBenchmark from '@/components/model-lab/runs/RunsByBenchmark'
import type { ThesisFacts } from '@/components/model-lab/runs/RunsTable'
import { PastDataNote } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import ChoiceLink from '@/components/ui/ChoiceLink'
import FilterChip from '@/components/ui/FilterChip'
import Skeleton from '@/components/ui/Skeleton'
import StandingFields from '@/components/ui/StandingFields'
import StatePrompt from '@/components/ui/StatePrompt'
import { capabilityTag, type Capabilities } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { jobInfo, stocksLabel, thesisFamily } from '@/lib/model-lab/lab-home'
import { RUN_FILTER_KINDS, UNIVERSE_KINDS, type RunFilterKind } from '@/lib/model-lab/read-models'
import { readRunSearch, runSearchChip, searches } from '@/lib/model-lab/run-search'
import RunSearchBox from '@/components/model-lab/runs/RunSearchBox'
import { RUNS_PATH, RUNS_PER_PAGE, groupByThesis, jobChoices, largestJob, nextView, pageNumber, parseRunsView, previousView, rowsLine, runsHref, runsQueryOf, withFilters, type RunsView } from '@/lib/model-lab/runs-view'
import { cn } from '@/lib/utils'
import PricesStamp from '@/components/model-lab/frame/PricesStamp'
import { stampOfRead } from '@/lib/model-lab/dataset'
import { boardElement } from '@/lib/model-lab/board-elements'
import { latestPair, totalRuns } from '@/lib/model-lab/run-strip'
import QuestionList from '@/components/model-lab/question/list/QuestionList'
import { questionContext } from '@/lib/model-lab/question/server'
import { TYPE_WORDS } from '@/lib/model-lab/question/words'
import { requireSurface, surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/runs', { title: 'Runs' })
}
export const dynamic = 'force-dynamic'

const KIND_WORD: Readonly<Record<RunFilterKind, string>> = {
  one: 'One stock',
  list: 'List',
}
/** Universe kinds the index cannot filter on yet: runs do not store their rule (BE-6). */
const OTHER_KIND_WORD: Readonly<Record<string, string>> = {
  watchlist: 'Watchlist',
  sector: 'Sector',
  country: 'Country',
  etf: 'ETFs',
  platform: 'Every stock',
}
const OTHER_KIND_REASON = 'Runs don’t store this rule yet.'

type Query = Record<string, string | string[] | undefined>
/** What only the runs with money are narrowed by. An address with one of them shows those runs. */
const OF_MONEY = ['job', 'kept', 'universe_kind', 'thesis', 'group', 'cursor', 'trail', 'q']

/**
 * Every run in one list, of a question or with money, each opening its own page. Narrowed to
 * money (`?kind=money`) the same page has the columns that only those runs have.
 */
export default async function RunsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  // The frame below is drawn before the runs are read, so the page asks for itself first.
  await requireSurface('/lab/runs')
  if (query.kind === 'money' || OF_MONEY.some((key) => query[key] !== undefined)) return <MoneyRuns query={query} />
  const { api } = await questionContext()
  const first = await load(() => api.questions())
  if (!first.ok) return <LabErrorPrompt error={first.error} back={{ href: labHref.home(), label: 'Model Lab' }} />
  return <QuestionList first={first.data} />
}

/**
 * The runs with money: one job's runs at a time, grouped by thesis, searched, filtered and paged
 * (`RUNS_PER_PAGE` at a time) (round-3 Runs board; N-decisions §1, §10.3 FO-5). It opens on the job with the most
 * runs; the switcher lists only jobs that have runs, from the served `counts.by_job`.
 * Nothing lists every run, and two runs of the one job shown can be compared.
 */
async function MoneyRuns({ query }: { query: Query }) {
  const view = parseRunsView(query)
  return (
    <PageFrame
      title={LAB_NAV.runs}
      path={{ steps: [{ label: LAB_NAV.runs, href: labHref.runs() }, { label: TYPE_WORDS.money }] }}
      actions={
        <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>
          New thesis
        </Link>
      }
    >
      <AddressTurns />
      <Suspense key={runsHref(view)} fallback={<RunsSkeleton />}>
        <RunsBody view={view} />
      </Suspense>
    </PageFrame>
  )
}

function RunsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading runs" data-runs-loading="">
      <Skeleton className="h-10 w-full max-w-xl" />
      <Skeleton className="h-8 w-80 max-w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  )
}

async function RunsBody({ view }: { view: RunsView }) {
  const { source, viewer } = await labContext()
  const [caps, theses] = await Promise.all([load(() => source.capabilities()), load(() => source.listTheses())])
  // Kept runs across every job, from one read's served counts (round-3 Runs: "486 runs · 31 theses · 9 kept").
  const keptRead = load(() => source.listRuns({ job: view.job ?? catalogue0(caps) ?? 'beat', kept: true, limit: 1 }))
  const catalogue = caps.ok ? caps.data.jobs : null
  // Without a job, read one page to learn the served counts, then open on the largest job.
  // A cursor belongs to its job, so it is dropped when no job is named.
  const asked = view.job ? view : { ...view, cursor: null, trail: [] }
  const probe = view.job ?? catalogue?.[0]?.id ?? 'beat'
  let page = await load(() => source.listRuns(runsQueryOf(asked, probe)))
  let job = probe
  if (page.ok && !view.job) {
    const largest = largestJob(page.data.counts.byJob)
    if (largest && largest !== probe) {
      job = largest
      page = await load(() => source.listRuns(runsQueryOf(asked, largest)))
    }
  }
  if (!page.ok) {
    if (page.error.code === 'not-found') {
      // The platform answers 404 until the run index is installed (finance-backend#199).
      return (
        <StatePrompt
          id="lab.runs.unpublished"
          headingLevel="h2"
          actions={(c) => (
            <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>
              {c.primary}
            </Link>
          )}
        />
      )
    }
    return <LabErrorPrompt error={page.error} surface="inline" />
  }

  const keptPage = await keptRead
  const shown: RunsView = { ...asked, job }
  const { items, counts, nextCursor } = page.data
  const info = jobInfo(job, catalogue)
  const filtered = searches(readRunSearch(shown.q)) || shown.kept !== null || shown.universeKind !== null || shown.thesisId !== null
  const anyRuns = Object.values(counts.byJob).some((n) => n > 0)
  const thesisById = new Map(theses.ok ? theses.data.map((t) => [t.id, t] as const) : [])
  // A thesis's counts are known only when this page holds every run of the job (one page, no next).
  const whole = !shown.cursor && nextCursor === null
  const facts = new Map<string, ThesisFacts>(
    groupByThesis(items).map((g) => {
      const t = thesisById.get(g.thesisId)
      const pair = latestPair(g.runs)
      return [
        g.thesisId,
        {
          family: thesisFamily(t),
          stocks: t ? stocksLabel(t.assets) : null,
          onlyHref: shown.thesisId ? null : runsHref(withFilters(shown, { thesisId: g.thesisId })),
          from: runsHref(shown),
          total: whole ? { runs: g.runs.length, kept: g.runs.filter((r) => r.kept).length } : null,
          compareHref: pair ? labHref.compare({ testId: pair.a.testId }, { testId: pair.b.testId }) : null,
        },
      ]
    })
  )
  const jobTheses = theses.ok ? theses.data.filter((t) => t.job === job).length : null
  const jobKept = keptPage.ok ? keptPage.data.counts.byJob[job] ?? 0 : null
  const notOpen = catalogue ? catalogue.filter((j) => !j.example && j.availability.state !== 'available') : []
  const { choices, control } = jobChoices(counts.byJob, job)
  const jobOptions = choices.map((c) => ({
    value: c.job,
    label: `${jobInfo(c.job, catalogue).name} · ${c.count}`,
    href: runsHref(withFilters(shown, { job: c.job })),
  }))
  const tag = info.entry && info.entry.availability.state !== 'available' ? capabilityTag(info.entry.availability, viewer) : null
  const previous = previousView(shown)
  const thesisTitle = shown.thesisId ? (thesisById.get(shown.thesisId)?.statement ?? items[0]?.thesisTitle ?? 'One thesis') : null

  if (!anyRuns && !filtered) {
    return (
      <StatePrompt
        id="lab.runs.none"
        actions={(c) => (
          <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>
            {c.primary}
          </Link>
        )}
      />
    )
  }

  const statsLine = (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <p className="flex flex-wrap items-baseline gap-x-2 font-mono text-[14px] text-content-secondary" data-runs-stats="" {...boardElement('runs.stats')}>
        {filtered ? null : <span>{totalRuns(page.data)} runs</span>}
        {theses.ok ? <><span aria-hidden="true">{filtered ? '' : '·'}</span><span>{theses.data.length} {theses.data.length === 1 ? 'thesis' : 'theses'}</span></> : null}
        {keptPage.ok && !filtered ? <><span aria-hidden="true">·</span><span>{totalRuns(keptPage.data)} kept</span></> : null}
      </p>
      <PricesStamp stamp={stampOfRead(caps)} element="runs.price-stamp" width={176} height={24} className="sm:justify-end" />
    </div>
  )
  const groupOptions = [
    { value: 'thesis', label: 'Thesis', href: runsHref({ ...shown, flat: false }) },
    { value: 'none', label: 'None', href: runsHref({ ...shown, flat: true }) },
  ]
  const pages = Math.max(1, Math.ceil(counts.total / RUNS_PER_PAGE))
  return (
    <div className="space-y-3 sm:space-y-5" data-runs-job={job}>
      {statsLine}
      <Filters view={shown} caps={caps.ok ? caps.data : null} thesisTitle={thesisTitle} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="hidden text-caption text-content-muted sm:inline" aria-hidden="true">Job</span>
        {choices.length > 1 ? <JobSwitch from={runsHref(shown)} options={jobOptions} value={job} control={control} /> : null}
        {notOpen.length > 0 ? (
          <span
            className="hidden h-8 items-center rounded-[var(--radius-pill)] border border-dashed border-[var(--line-strong)] px-3 text-label-sm text-content-secondary sm:inline-flex"
            title={notOpen.map((j) => j.name).join(', ')}
            data-jobs-not-open={notOpen.length}
            {...boardElement('runs.jobs-not-open')}
          >
            {notOpen.length} {notOpen.length === 1 ? 'job' : 'jobs'} not open
            <span className="sr-only">: {notOpen.map((j) => j.name).join(', ')}</span>
          </span>
        ) : null}
        {counts.jobNotRecorded > 0 ? (
          <span className="text-caption text-content-muted" data-job-not-recorded="">
            {counts.jobNotRecorded} without a recorded job
          </span>
        ) : null}
      </div>

      <section aria-labelledby="runs-job-heading" className="space-y-2 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 sm:justify-between">
          {/* Phone (FV-35 length): the chosen job and its count already read in the switcher above, so
              the heading row stays for assistive technology only. Shown whenever there is no switcher or a tag. */}
          <div className={cn('flex flex-wrap items-baseline gap-x-4 gap-y-1', choices.length > 1 && !tag && 'max-sm:sr-only')} data-runs-heading="">
            <h2 id="runs-job-heading" className="text-section-title text-content-primary">
              {info.name}
            </h2>
            <span className="font-mono text-[13px] text-content-secondary" data-runs-total="">
              {counts.total} {counts.total === 1 ? 'run' : 'runs'}
              {jobTheses !== null && !filtered ? ` · ${jobTheses} ${jobTheses === 1 ? 'thesis' : 'theses'}` : ''}
              {jobKept !== null && !filtered ? ` · ${jobKept} kept` : ''}
            </span>
            {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
          </div>
          {items.length > 0 ? (
            <span className="inline-flex items-center gap-2" {...boardElement('runs.group-by')}>
              <span className="text-caption text-content-muted" aria-hidden="true">Group by</span>
              <GroupSwitch from={runsHref(shown)} options={groupOptions} value={shown.flat ? 'none' : 'thesis'} />
            </span>
          ) : null}
        </div>
        {items.length === 0 ? (
          filtered ? (
            <StatePrompt
              id="lab.runs.filtered"
              actions={(c) => (
                <Link href={runsHref({ job })} className={buttonClass({ size: 'sm' })}>
                  {c.primary}
                </Link>
              )}
            />
          ) : (
            <StatePrompt
              id="lab.runs.job-empty"
              actions={(c) => (
                <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>
                  {c.primary}
                </Link>
              )}
            />
          )
        ) : (
          <ComparePickProvider>
            <RunsByBenchmark job={job} items={items} thesisOf={(id) => thesisById.get(id)} facts={facts} caption={`${info.name}: runs ${shown.flat ? 'newest first' : 'grouped by thesis, newest first'}`} grouped={!shown.flat} />
            <PickTray jobName={info.name} />
          </ComparePickProvider>
        )}
        {items.length > 0 ? (
          <nav aria-label="Pages" className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
            <span className="font-mono text-[12px] text-content-muted">
              {rowsLine(shown, items.length, counts.total)}
              <span className="hidden sm:inline"> · {RUNS_PER_PAGE} per page</span>
            </span>
            <span className="ml-auto flex items-center gap-3">
              <span className="hidden font-mono text-[12px] text-content-muted sm:inline" data-page-of={pages}>Page {pageNumber(shown)} of {pages}</span>
              {previous ? (
                <Link href={runsHref(previous)} className={buttonClass({ variant: 'secondary', size: 'sm' })} rel="prev">
                  Previous
                </Link>
              ) : (
                <span aria-disabled="true" className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'border-dashed opacity-50')}>
                  Previous
                </span>
              )}
              {nextCursor ? (
                <Link href={runsHref(nextView(shown, nextCursor))} className={buttonClass({ variant: 'secondary', size: 'sm' })} rel="next">
                  Next
                </Link>
              ) : (
                <span aria-disabled="true" className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'border-dashed opacity-50')}>
                  Next
                </span>
              )}
            </span>
          </nav>
        ) : null}
      </section>
      <PastDataNote />
    </div>
  )
}

/** The catalogue's first job, the probe a read needs before the largest job is known. */
const catalogue0 = (caps: Awaited<ReturnType<typeof load<Capabilities>>>): string | null => (caps.ok ? caps.data.jobs[0]?.id ?? null : null)

/** Search, Kept and Stocks. Each is part of the address; changing one goes back to page 1. */
function Filters({ view, caps, thesisTitle }: { view: RunsView; caps: Capabilities | null; thesisTitle: string | null }) {
  const keptOptions = [
    {
      value: 'all',
      label: 'All',
      href: runsHref(withFilters(view, { kept: null })),
    },
    {
      value: 'kept',
      label: 'Kept',
      href: runsHref(withFilters(view, { kept: true })),
    },
    {
      value: 'not',
      label: 'Not kept',
      href: runsHref(withFilters(view, { kept: false })),
    },
  ]
  // Kinds the catalogue serves that the index cannot filter on: named, tagged, not offered.
  const served = caps ? caps.universes.map((u) => u.kind) : [...UNIVERSE_KINDS]
  const others = served.filter((k) => !(RUN_FILTER_KINDS as readonly string[]).includes(k) && OTHER_KIND_WORD[k])
  const searchChip = runSearchChip(readRunSearch(view.q))
  return (
    <div className="space-y-2 sm:space-y-3" data-runs-filters="">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-y-3">
        <RunSearchBox action={RUNS_PATH} value={view.q} label="Search runs" placeholder="Search theses, tickers or dates" className="basis-full sm:basis-72">
          <StandingFields names={['job', 'kept', 'universe_kind', 'thesis', 'group']} from={runsHref(view)} />
        </RunSearchBox>
        {/* Round-3 Runs: the search, Stocks and Kept share one line from 640 px. */}
        <StocksMenu view={view} others={others} />
        <span className="inline-flex items-center gap-2">
          <span className="hidden text-caption text-content-muted sm:inline" aria-hidden="true">
            Kept
          </span>
          <KeptSwitch from={runsHref(view)} options={keptOptions} value={view.kept === null ? 'all' : view.kept ? 'kept' : 'not'} />
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
          <FilterChip label={TYPE_WORDS.money} active chooses="kind" from={runsHref(view)} href={labHref.runs()} title="Show every kind" analyticsId="model_lab_runs_kind" />
          {view.thesisId ? (
            <FilterChip label={`This thesis: ${truncate(thesisTitle ?? '', 32)}`} active chooses="thesis" from={runsHref(view)} href={runsHref(withFilters(view, { thesisId: null }))} title="Show every thesis" analyticsId="model_lab_runs_thesis" />
          ) : null}
          {searchChip ? <FilterChip label={searchChip} active chooses="q" from={runsHref(view)} href={runsHref(withFilters(view, { q: null }))} title="Clear the search" analyticsId="model_lab_runs_search" /> : null}
      </div>
    </div>
  )
}

/**
 * Stocks: a menu (round-3 Runs "Stocks Any ⌄"): Any, then the kinds the index filters on, then the
 * kinds runs don't store yet, named and tagged but not offered. Links, so it works without script.
 */
function StocksMenu({ view, others }: { view: RunsView; others: readonly string[] }) {
  const current = view.universeKind ? KIND_WORD[view.universeKind] : 'Any'
  const item = 'flex min-h-9 items-center justify-between gap-3 rounded-md px-3 text-body-sm'
  return (
    <details className="group/stocks relative" data-stocks-menu="">
      <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 text-body-sm [&::-webkit-details-marker]:hidden">
        <span className="text-content-muted">Stocks</span>
        <span className="text-content-primary">{current}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 text-content-muted transition-transform group-open/stocks:rotate-180 motion-reduce:transition-none" />
      </summary>
      <ul className="absolute left-0 top-11 z-20 w-64 space-y-0.5 rounded-md border border-[var(--line)] bg-[var(--surface)] p-1 shadow-none" role="list">
        <li>
          <ChoiceLink chooses="universe_kind" from={runsHref(view)} href={runsHref(withFilters(view, { universeKind: null }))} aria-current={view.universeKind === null ? 'true' : undefined} className={cn(item, 'text-content-primary hover:bg-[var(--surface-soft)]')}>Any</ChoiceLink>
        </li>
        {RUN_FILTER_KINDS.map((kind) => (
          <li key={kind}>
            <ChoiceLink chooses="universe_kind" from={runsHref(view)} href={runsHref(withFilters(view, { universeKind: kind }))} aria-current={view.universeKind === kind ? 'true' : undefined} className={cn(item, 'text-content-primary hover:bg-[var(--surface-soft)]')}>{KIND_WORD[kind]}</ChoiceLink>
          </li>
        ))}
        {others.map((k) => (
          <li key={k} className={cn(item, 'text-content-muted')} data-universe-other={k}>
            {OTHER_KIND_WORD[k]}
            <AvailTag tag="Not yet" reason={OTHER_KIND_REASON} />
          </li>
        ))}
      </ul>
    </details>
  )
}

const truncate = (text: string, n: number): string => (text.length > n ? `${text.slice(0, n - 1)}…` : text)
