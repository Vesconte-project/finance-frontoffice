import Link from 'next/link'
import { Check } from 'lucide-react'
import { Suspense } from 'react'
import AlertsFeed from '@/components/model-lab/AlertsFeed'
import Allowance from '@/components/model-lab/Allowance'
import { buttonClass } from '@/components/ui/Button'
import { ADMIN_REVIEW_SERVED, LAB_NAV, labHref } from '@/lib/model-lab/ia'
import FirstUse from '@/components/model-lab/FirstUse'
import Problem from '@/components/model-lab/Problem'
import { HomeLegend, JobGroupBlock, KeptModels, MoreJobs, PriceStamp, RecentRuns, StartByJob, WorthComparing, groupMeasure, type JobRunsRead, type WorthComparingRead } from '@/components/model-lab/home/LabHome'
import { boardElement } from '@/lib/model-lab/board-elements'
import { jobsToRead, measureFor, rangeKey, rangeRows, totalRuns, worthComparing } from '@/lib/model-lab/run-strip'
import type { Measure } from '@/lib/model-lab/run-strip'
import { PastDataNote } from '@/components/model-lab/ui'
import { NOT_SERVED_DATASET } from '@/lib/model-lab/dataset'
import PromptPanel from '@/components/ui/PromptPanel'
import RetryButton from '@/components/ui/RetryButton'
import Skeleton from '@/components/ui/Skeleton'
import { labContext, load } from '@/lib/model-lab/context'
import { screenHues } from '@/lib/model-lab/frame'
import { THESES_SHOWN, modelsByJob, thesesByJob, thesisFamily } from '@/lib/model-lab/lab-home'
import { stateCopy } from '@/lib/state-copy'
import type { Viewer } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Model Lab' }
export const dynamic = 'force-dynamic'

/**
 * The Lab home (round-3 Home, HomePhone): theses grouped by job, each with its run strip,
 * latest value and kept count; the coins, kept models, recent runs by job and a pair worth
 * comparing in the rail. One read of the run index per job with tested theses (at most four),
 * never one per thesis. One screen plus a fold: a job group shows three theses and opens the
 * rest with "Show more"; on a phone each job folds, only the first open. A new account sees
 * the example, the ideas and the jobs a run can do.
 */
export default async function ModelsHomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeBody />
    </Suspense>
  )
}

function HomeSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your theses" data-home-loading="">
      <Skeleton className="h-12 w-72 max-w-full" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-96" />
        <Skeleton className="h-72" />
      </div>
    </div>
  )
}

async function HomeBody() {
  const { source, viewer } = await labContext()
  const [theses, alerts, models, caps] = await Promise.all([
    load(() => source.listTheses()),
    load(() => source.listAlerts()),
    load(() => source.listModels()),
    load(() => source.capabilities()),
  ])
  if (!theses.ok) return <Problem error={theses.error} />
  const catalogue = caps.ok ? caps.data.jobs : null
  const admin = viewer.role === 'admin' && ADMIN_REVIEW_SERVED

  if (theses.data.length === 0) {
    return (
      <>
        <HomeTitle viewer={viewer} admin={admin} />
        <FirstUse />
        {catalogue ? <StartByJob jobs={catalogue} viewer={viewer} /> : null}
        <PastDataNote />
      </>
    )
  }

  // Models are read once; a platform without them (404) lists none. A failed read says so in
  // its block, and every kept count is not known (null), never "None kept" (review C2).
  const kept = models.ok ? models.data : models.error.code === 'not-found' ? [] : null
  const groups = thesesByJob(theses.data, kept, catalogue)
  const families = new Map(theses.data.map((t) => [t.id, thesisFamily(t)] as const))
  const keptGroups = kept ? modelsByJob(kept, theses.data, catalogue) : []
  // At most three family hues on the screen (FV-35): the first three in render order, theses
  // first, then the kept models; later families are drawn in ink.
  const held = screenHues([
    ...groups.flatMap((g) => g.theses.map((line) => thesisFamily(line.thesis))),
    ...keptGroups.flatMap((g) => g.models.map((m) => families.get(m.thesisId))),
  ])
  // One read of the run index per job that has a tested thesis (at most four), in parallel:
  // the strips, the run counts, Recent runs, the kept models' numbers and Worth comparing all
  // come from these pages. Never one read per thesis.
  const wanted = jobsToRead(groups)
  const jobs = wanted.length > 0 ? wanted : groups.flatMap((g) => (g.job ? [g.job] : [])).slice(0, 1)
  const reads = await Promise.all(jobs.map(async (job) => ({ job, read: (await load(() => source.listRuns({ job, limit: RUN_READ }))) as JobRunsRead })))
  const readOf = new Map<string | null, JobRunsRead>(reads.map((r) => [r.job, r.read] as const))
  const measures = new Map<string | null, Measure>(groups.map((g) => [g.job, groupMeasure(g, readOf.get(g.job) ?? null)] as const))
  const pages = reads.flatMap((r) => (r.read?.ok ? [r.read.data] : []))
  const runs = pages.length > 0 ? totalRuns(pages[0]) : null
  const indexClosed = reads.length === 0 || reads.every((r) => r.read && !r.read.ok && r.read.error.code === 'not-found')
  const pair = worthComparing(pages)
  // The "Chance range" key item: drawn with a band, locked by the plan, Being built, or none (`rangeKey`).
  const range = rangeKey(rangeRows(groups, (job) => {
    const read = readOf.get(job)
    return read?.ok ? read.data : null
  }))
  // The day the research data a new run would use ends (capabilities `dataset`), why not, or Being built.
  const dataset = caps.ok ? caps.data.dataset : NOT_SERVED_DATASET
  // The pair's gap is one compare read, A against B: the served difference is A − B, and the
  // card's Compare opens the same order, so the page it opens shows the card's sign.
  const compare: WorthComparingRead = pair
    ? {
        pair,
        measure: measures.get(pair.job) ?? measureFor(pair.job, [], []),
        comparison: await load(() => source.compareRuns({ testId: pair.a.testId, variantId: null }, { testId: pair.b.testId, variantId: null })),
      }
    : null

  // What changed since the reader last looked, as a link into the site inbox. An inbox
  // that is not served (404) has nothing to say and draws nothing; one that failed says so.
  let aside: React.ReactNode = null
  if (alerts.ok) {
    if (alerts.data.some((a) => !a.read)) aside = <AlertsFeed alerts={alerts.data} unread={viewer.unreadAlerts} />
  } else if (alerts.error.code !== 'not-found') {
    const copy = stateCopy('lab.home.alerts.failed')
    aside = (
      <PromptPanel
        surface={copy.surface}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        actions={<RetryButton feedback={false} variant="primary" size="sm" analyticsId="model_lab_home_alerts_retry">{copy.primary}</RetryButton>}
      />
    )
  }

  const n = theses.data.length
  const stats = (
    <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-[14px] text-content-secondary" data-home-stats="">
      <span>{n} {n === 1 ? 'thesis' : 'theses'}</span>
      {runs !== null ? <span data-home-runs={runs}>{runs} {runs === 1 ? 'run' : 'runs'}</span> : null}
      {kept !== null ? (
        <span className="inline-flex items-center gap-1">
          <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{kept.length} kept</span>
        </span>
      ) : null}
    </p>
  )
  const first = groups.slice(0, PHONE_JOBS)
  const rest = groups.slice(PHONE_JOBS)
  const block = (g: (typeof groups)[number], i: number) => <JobGroupBlock key={g.job ?? 'none'} group={g} viewer={viewer} held={held} read={readOf.get(g.job) ?? null} open={i === 0} rows={i === 0 ? THESES_SHOWN : LATER_ROWS} />
  return (
    <>
      {/*
        Round-3 Home, without its title (FV-44): the counts and price stamp, then from 1280 px the key
        to the run marks, on the left, level with the foot of the coins and New thesis atop the rail;
        then the theses beside the rail. Narrower the rail stacks under the theses and the key stays
        in the theses' head; on a phone (HomePhone) the coins and a full-width New thesis follow the counts.
      */}
      <div className="grid gap-x-12 gap-y-4 sm:gap-y-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-2 xl:col-start-1 xl:row-start-1 xl:self-end">
          {/* FV-44: no title announcing the page. The heading stays for screen readers and the compact header. */}
          <h1 className="sr-only" data-lab-home-title="">Your theses</h1>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            {stats}
            <span className="max-sm:hidden"><PriceStamp stamp={dataset} className="justify-end" /></span>
          </div>
          <div className="hidden xl:block"><HomeLegend range={range} /></div>
        </div>
        <div className="min-w-0 space-y-2 sm:space-y-3 xl:col-start-2 xl:row-start-1 xl:self-end" data-home-coins="">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3 sm:flex-nowrap sm:justify-between" {...boardElement('home.coins')}>
            <Allowance viewer={viewer} />
            <Link href={labHref.newThesis()} className={cn(buttonClass({ size: 'sm' }), 'max-sm:w-full max-sm:min-h-11 shrink-0')}>New thesis</Link>
          </div>
          <span className="block sm:hidden"><PriceStamp stamp={dataset} /></span>
          <HomeLinks admin={admin} />
        </div>
        <section aria-label="Theses" className="min-w-0 xl:col-start-1 xl:row-start-2" data-home-theses="">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2.5 sm:justify-start xl:pb-0">
            <h2 className="shrink-0 whitespace-nowrap text-section-title text-content-primary sm:sr-only">By job</h2>
            <div className="xl:hidden"><HomeLegend range={range} /></div>
          </div>
          {first.map(block)}
          {rest.length > 0 ? <MoreJobs count={rest.length}>{rest.map((g, i) => block(g, i + PHONE_JOBS))}</MoreJobs> : null}
        </section>
        <div className="flex min-w-0 flex-col gap-4 sm:gap-6 xl:col-start-2 xl:row-start-2 xl:border-t xl:border-[var(--line)] xl:pt-5">
          {aside ? <div className="order-first">{aside}</div> : null}
          <div className="order-2 xl:order-1">
            {kept !== null ? (
              <KeptModels groups={keptGroups} total={kept.length} families={families} held={held} reads={readOf} measures={measures} />
            ) : (
              <section aria-label="Kept models" className="space-y-2" {...boardElement('home.kept-models')}>
                <h2 className="text-section-title text-content-primary">Kept models</h2>
                {models.ok ? null : <Problem error={models.error} surface="inline" />}
                {/* The way to Models does not depend on this read. */}
                <Link href={labHref.models()} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2" data-models-link="">{LAB_NAV.models}</Link>
              </section>
            )}
          </div>
          <div className="order-1 border-[var(--line)] xl:order-2 xl:border-t xl:pt-5">
            <RecentRuns reads={reads} catalogue={catalogue} measures={measures} families={families} held={held} total={runs} />
          </div>
          {/* The phone board (HomePhone) has no Worth comparing; every wider width draws it. */}
          <div className="order-3 hidden border-[var(--line)] sm:block xl:border-t xl:pt-5">
            <WorthComparing read={compare} families={families} held={held} unread={indexClosed} />
          </div>
        </div>
      </div>
      {catalogue ? <StartByJob jobs={catalogue} viewer={viewer} notOnPhone /> : null}
      <PastDataNote />
    </>
  )
}

/** One read of the run index per job: the most the platform pages at once (BE-4 `limit` 1 to 100). */
const RUN_READ = 100
/** The groups after the first show this many theses before "Show N more", so a full account keeps the page in budget (FV-35: 1800 px at 1440). */
const LATER_ROWS = 2
/** On a phone, the job groups past this many fold behind one line (HomePhone draws four). */
const PHONE_JOBS = 4

/** The places the home reaches that its board draws no block for: the Feature Lab (HomeMap) and, for admins, Review. */
function HomeLinks({ admin }: { admin: boolean }) {
  return (
    <p className="hidden flex-wrap gap-x-4 text-label-sm sm:flex">
      {/* HomeMap lists the Feature Lab among the home's destinations; HomePhone draws none: on a phone the composer's Features step leads there. */}
      <Link href={labHref.features()} className="inline-flex min-h-8 items-center text-content-secondary underline underline-offset-2" data-feature-lab-link="">{LAB_NAV.features}</Link>
      {/* Review has no other way in: the site header does not know the Lab role (HomeMap puts it in the account menu). */}
      {admin ? <Link href={labHref.review()} className="inline-flex min-h-8 items-center text-content-secondary underline underline-offset-2" data-review-link="">{LAB_NAV.review}</Link> : null}
    </p>
  )
}

/** First use: no title (FV-44), the Feature Lab link and the coins with New thesis on one row. */
function HomeTitle({ viewer, admin }: { viewer: Viewer; admin: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3" data-lab-home-title="">
      <h1 className="sr-only">Your theses</h1>
      <HomeLinks admin={admin} />
      <div className="flex w-full flex-wrap items-end gap-x-5 gap-y-3 sm:ml-auto sm:w-auto sm:flex-nowrap" {...boardElement('home.coins')}>
        <Allowance viewer={viewer} />
        <Link href={labHref.newThesis()} className={cn(buttonClass({ size: 'sm' }), 'max-sm:w-full max-sm:min-h-11')}>New thesis</Link>
      </div>
    </div>
  )
}
