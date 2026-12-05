import Link from 'next/link'
import { Suspense } from 'react'
import { Search } from 'lucide-react'
import LabErrorPrompt from '@/components/model-lab/Problem'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { ComparePickProvider, PickTray } from '@/components/model-lab/runs/ComparePick'
import { JobSwitch, KeptSwitch } from '@/components/model-lab/runs/RunsControls'
import RunsTable, { type ThesisFacts } from '@/components/model-lab/runs/RunsTable'
import { PastDataNote } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import FilterChip from '@/components/ui/FilterChip'
import Skeleton from '@/components/ui/Skeleton'
import StatePrompt from '@/components/ui/StatePrompt'
import { capabilityTag, type Capabilities } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { jobInfo, stocksLabel, thesisFamily } from '@/lib/model-lab/lab-home'
import { RUN_FILTER_KINDS, UNIVERSE_KINDS, type RunFilterKind } from '@/lib/model-lab/read-models'
import { RUNS_PATH, RUNS_PER_PAGE, groupByThesis, jobChoices, largestJob, nextView, pageNumber, parseRunsView, previousView, rowsLine, runsHref, runsQueryOf, withFilters, type RunsView } from '@/lib/model-lab/runs-view'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Runs' }
export const dynamic = 'force-dynamic'

/** The column the served headline sits in: the same for every job today (BE-4 `numbers`). */
const MEASURE = 'After costs'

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

/**
 * Runs: one job's runs at a time, grouped by thesis, searched, filtered and paged
 * (`RUNS_PER_PAGE` at a time) (round-3 Runs board; N-decisions §1, §10.3 FO-5). It opens on the job with the most
 * runs; the switcher lists only jobs that have runs, from the served `counts.by_job`.
 * Nothing lists every run, and two runs of the one job shown can be compared.
 */
export default async function RunsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const view = parseRunsView(await searchParams)
  return (
    <PageFrame
      title={LAB_NAV.runs}
      path={{ steps: [{ label: LAB_NAV.runs }] }}
      actions={
        <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>
          New thesis
        </Link>
      }
    >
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

  const shown: RunsView = { ...asked, job }
  const { items, counts, nextCursor } = page.data
  const info = jobInfo(job, catalogue)
  const filtered = shown.q !== null || shown.kept !== null || shown.universeKind !== null || shown.thesisId !== null
  const anyRuns = Object.values(counts.byJob).some((n) => n > 0)
  const thesisById = new Map(theses.ok ? theses.data.map((t) => [t.id, t] as const) : [])
  const facts = new Map<string, ThesisFacts>(
    groupByThesis(items).map((g) => {
      const t = thesisById.get(g.thesisId)
      return [
        g.thesisId,
        {
          family: thesisFamily(t),
          stocks: t ? stocksLabel(t.assets) : null,
          onlyHref: shown.thesisId ? null : runsHref(withFilters(shown, { thesisId: g.thesisId })),
        },
      ]
    })
  )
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

  return (
    <div className="space-y-3 sm:space-y-5" data-runs-job={job}>
      <Filters view={shown} caps={caps.ok ? caps.data : null} thesisTitle={thesisTitle} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {choices.length > 1 ? <JobSwitch options={jobOptions} value={job} control={control} /> : null}
        {counts.jobNotRecorded > 0 ? (
          <span className="text-caption text-content-muted" data-job-not-recorded="">
            {counts.jobNotRecorded} without a recorded job
          </span>
        ) : null}
      </div>

      <section aria-labelledby="runs-job-heading" className="space-y-2 sm:space-y-3">
        {/* Phone (FV-35 length): the chosen job and its count already read in the switcher above, so
            the heading row stays for assistive technology only. Shown whenever there is no switcher or a tag. */}
        <div className={cn('flex flex-wrap items-baseline gap-x-4 gap-y-1', choices.length > 1 && !tag && 'max-sm:sr-only')} data-runs-heading="">
          <h2 id="runs-job-heading" className="text-section-title text-content-primary">
            {info.name}
          </h2>
          <span className="font-mono text-[13px] text-content-muted" data-runs-total="">
            {counts.total} {counts.total === 1 ? 'run' : 'runs'}
          </span>
          {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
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
            <RunsTable groups={groupByThesis(items)} facts={facts} caption={`${info.name}: runs grouped by thesis, newest first`} measure={MEASURE} />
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
              <span className="hidden font-mono text-[12px] text-content-muted sm:inline">Page {pageNumber(shown)}</span>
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
  return (
    <div className="space-y-2 sm:space-y-3" data-runs-filters="">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <form action={RUNS_PATH} method="get" role="search" className="flex min-w-0 flex-1 basis-72 items-center gap-2">
          {view.job ? <input type="hidden" name="job" value={view.job} /> : null}
          {view.kept !== null ? <input type="hidden" name="kept" value={String(view.kept)} /> : null}
          {view.universeKind ? <input type="hidden" name="universe_kind" value={view.universeKind} /> : null}
          {view.thesisId ? <input type="hidden" name="thesis" value={view.thesisId} /> : null}
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search runs</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="search"
              name="q"
              defaultValue={view.q ?? ''}
              maxLength={100}
              placeholder="Search theses"
              className="h-10 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-body-sm text-content-primary placeholder:text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
          </label>
          <button type="submit" className={buttonClass({ variant: 'secondary', size: 'sm' })}>
            Search
          </button>
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="inline-flex items-center gap-2">
          <span className="hidden text-caption text-content-muted sm:inline" aria-hidden="true">
            Kept
          </span>
          <KeptSwitch options={keptOptions} value={view.kept === null ? 'all' : view.kept ? 'kept' : 'not'} />
        </span>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Stocks">
          <span className="hidden text-caption text-content-muted sm:inline" aria-hidden="true">
            Stocks
          </span>
          {RUN_FILTER_KINDS.map((kind) => {
            const on = view.universeKind === kind
            return (
              <FilterChip
                key={kind}
                label={KIND_WORD[kind]}
                active={on}
                href={runsHref(withFilters(view, { universeKind: on ? null : kind }))}
                title={on ? 'Show every kind of stock list' : undefined}
                analyticsId="model_lab_runs_stocks"
              />
            )
          })}
          {others.length > 0 ? (
            <span
              className="inline-flex h-8 items-center gap-2 rounded-[var(--radius-pill)] border border-dashed border-[var(--line)] px-3 text-label-sm text-content-muted"
              data-universe-other={others.join(' ')}
              aria-disabled="true"
            >
              <span className="hidden sm:inline">{others.map((k) => OTHER_KIND_WORD[k]).join(' · ')}</span>
              <span className="sm:hidden">Other rules</span>
              <AvailTag tag="Not yet" reason={OTHER_KIND_REASON} />
            </span>
          ) : null}
          {view.thesisId ? (
            <FilterChip label={`This thesis: ${truncate(thesisTitle ?? '', 32)}`} active href={runsHref(withFilters(view, { thesisId: null }))} title="Show every thesis" analyticsId="model_lab_runs_thesis" />
          ) : null}
          {view.q ? <FilterChip label={`“${truncate(view.q, 24)}”`} active href={runsHref(withFilters(view, { q: null }))} title="Clear the search" analyticsId="model_lab_runs_search" /> : null}
        </div>
      </div>
    </div>
  )
}

const truncate = (text: string, n: number): string => (text.length > n ? `${text.slice(0, n - 1)}…` : text)
