import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'
import { Suspense } from 'react'
import Allowance from '@/components/model-lab/Allowance'
import { buttonClass } from '@/components/ui/Button'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import FirstUse from '@/components/model-lab/FirstUse'
import Problem from '@/components/model-lab/Problem'
import LabStage, { LabPivot } from '@/components/model-lab/home/LabStage'
import { jobAvailability, jobSelectable } from '@/lib/model-lab/composer-steps'
import RecentlyDeleted from '@/components/model-lab/home/RecentlyDeleted'
import RailSwitch from '@/components/model-lab/home/RailSwitch'
import ThesisLight from '@/components/model-lab/home/ThesisLight'
import { HomeLegend, RAIL_PANEL, JobGroupBlock, KeptModels, MoreJobs, PriceStamp, RailAll, RecentRuns, StartByJob, groupMeasure, type JobRunsRead } from '@/components/model-lab/home/LabHome'
import { boardElement } from '@/lib/model-lab/board-elements'
import { jobsToRead, rangeKey, rangeRows, totalRuns } from '@/lib/model-lab/run-strip'
import type { Measure } from '@/lib/model-lab/run-strip'
import { PastDataNote } from '@/components/model-lab/ui'
import { stampOfRead } from '@/lib/model-lab/dataset'
import LifeHome from '@/components/model-lab/life/LifeHome'
import Skeleton from '@/components/ui/Skeleton'
import { labContext, load, readLabRemovals } from '@/lib/model-lab/context'
import { lifeContext } from '@/lib/model-lab/life/server'
import { LIFE } from '@/lib/model-lab/life/words'
import { screenHues } from '@/lib/model-lab/frame'
import { THESES_SHOWN, modelsByJob, thesesByJob, thesisFamily } from '@/lib/model-lab/lab-home'
import type { Viewer } from '@/lib/model-lab/contract'
import { deletedRow } from '@/lib/model-lab/removals'
import { cn } from '@/lib/utils'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab', { title: 'Model Lab' })
}
export const dynamic = 'force-dynamic'

/**
 * The Lab home (round-3 Home, HomePhone): theses grouped by job, each with its run strip,
 * latest value and kept count; the coins, kept models, recent runs by job and a pair worth
 * comparing in the rail. One read of the run index per job with tested theses (at most four),
 * never one per thesis. One screen plus a fold: a job group shows three theses and opens the
 * rest with "Show more"; on a phone each job folds, only the first open. A new account sees
 * the example, the ideas and the jobs a run can do.
 *
 * Where kept models are open (`model_lab.kept_models`), the page opens with them (`LifeHome`) and
 * all of the above stands under "With money".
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
  const [{ source, viewer }, { models: life }] = await Promise.all([labContext(), lifeContext()])
  // Asked now and waited for only where it is drawn (`Deleted`).
  void readLabRemovals()
  const [theses, models, caps] = await Promise.all([
    load(() => source.listTheses()),
    load(() => source.listModels()),
    load(() => source.capabilities()),
  ])
  const head = life ? <LifeHome viewer={viewer} /> : null
  if (!theses.ok) return head ? <LabStage>{head}<WithMoney><Problem error={theses.error} surface="inline" /></WithMoney></LabStage> : <Problem error={theses.error} />
  const catalogue = caps.ok ? caps.data.jobs : null
  // Start by job: a job is a link when it is served available and a draft can say it; one served available without that reads "Not yet" with its reason, as in the composer.
  const startJobs = catalogue?.map((j) => ({ ...j, availability: jobAvailability(j) })) ?? null
  const startable = new Set(catalogue?.filter(jobSelectable).map((j) => j.id) ?? [])
  const admin = viewer.role === 'admin'

  if (theses.data.length === 0) {
    return (
      <LabStage>
        {head ?? <HomeTitle viewer={viewer} />}
        {head ? <WithMoney /> : null}
        <FirstUse />
        <PastDataNote />
        {catalogue ? <StartByJob jobs={startJobs!} startable={startable} viewer={viewer} /> : null}
        <div className="space-y-4 sm:max-w-[320px]">
          <HomeLinks admin={admin} />
          <Suspense fallback={null}><Deleted /></Suspense>
        </div>
      </LabStage>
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
  // the strips, the run counts, Recent runs, and the kept models' numbers all
  // come from these pages. Never one read per thesis.
  const wanted = jobsToRead(groups)
  const jobs = wanted.length > 0 ? wanted : groups.flatMap((g) => (g.job ? [g.job] : [])).slice(0, 1)
  const reads = await Promise.all(jobs.map(async (job) => ({ job, read: (await load(() => source.listRuns({ job, limit: RUN_READ }))) as JobRunsRead })))
  const readOf = new Map<string | null, JobRunsRead>(reads.map((r) => [r.job, r.read] as const))
  const measures = new Map<string | null, Measure>(groups.map((g) => [g.job, groupMeasure(g, readOf.get(g.job) ?? null)] as const))
  const pages = reads.flatMap((r) => (r.read?.ok ? [r.read.data] : []))
  const runs = pages.length > 0 ? totalRuns(pages[0]) : null
  // What the reader already has on each job that can be started: its theses, and its runs where a read of the index says.
  const byJob = pages.length > 0 ? pages[0].counts.byJob : null
  const jobCounts = new Map([...startable].map((id) => [id, { theses: groups.find((g) => g.job === id)?.theses.length ?? 0, runs: byJob ? byJob[id] ?? 0 : null }] as const))
  // The "Chance range" key item: drawn with a band, locked by the plan, Being built, or none (`rangeKey`).
  const range = rangeKey(rangeRows(groups, (job) => {
    const read = readOf.get(job)
    return read?.ok ? read.data : null
  }))
  // The day the research data a new run would use ends (capabilities `dataset`), why not, or Being built.
  const dataset = stampOfRead(caps)

  const first = groups.slice(0, PHONE_JOBS)
  const rest = groups.slice(PHONE_JOBS)
  const block = (g: (typeof groups)[number], i: number) => <JobGroupBlock key={g.job ?? 'none'} group={g} viewer={viewer} held={held} read={readOf.get(g.job) ?? null} open={i === 0} rows={i === 0 ? THESES_SHOWN : LATER_ROWS} legend={i === 0 && range.state !== 'none' ? <HomeLegend range={range} /> : undefined} />
  return (
    <LabStage>
      {head}
      {head ? <WithMoney><div className="max-sm:hidden"><HomeLegend range={range} /></div></WithMoney> : null}
      {/*
        Round-3 Home, with the Lab's name where its opening line starts (FV, 2026-12-08, after FV-44 had removed the title) and without counts above the work (FV, 2026-12-08):
        one quiet line (the Lab's name and New; the coins ring), then the theses by
        job beside the rail, both starting level. The price date is the theses' foot and Start by job
        follows them in their column. Narrower than 1200 px (`xl`) the rail stacks under the theses.
        The universe turns behind the opening line; each job and each rail block is a solid panel.
      */}
      <div className="grid gap-x-6 gap-y-4 sm:gap-y-6 xl:grid-cols-[minmax(0,1fr)_21rem] xl:grid-rows-[auto_auto_1fr]">
        {head ? null : <>
        {/* The heading stays for screen readers and the compact header; the Lab's name is written in the opening line. */}
        <h1 className="sr-only" data-lab-home-title="">Your theses</h1>
        {/* One line opens the page: the Lab’s name, then New, then the chance range key when there is one; the coins ring ends it on the right. Both columns start level under it. */}
        <div className="relative flex min-w-0 flex-wrap items-center gap-x-2 gap-y-3 sm:gap-x-6 xl:col-span-2 xl:row-start-1" data-home-coins="" data-rankings-band="">
          <LabPivot />
          {/* The page says where the reader is, at the start of its opening line (FV, 2026-12-08, replacing FV-44's no title); on a phone New and the ring end the line. */}
          <p className="text-[18px] font-medium leading-none text-content-primary max-sm:mr-auto min-[360px]:text-[20px] sm:text-[22px]" data-lab-home-name="">{LAB_NAME}</p>
          <Link href={labHref.ask()} className={cn(buttonClass({ size: 'sm' }), 'max-sm:min-h-11 shrink-0')} data-ask-link="">Ask</Link>
          <Link href={labHref.newThesis()} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-1.5 max-sm:min-h-11 shrink-0')}><Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2} />New<span className="sr-only"> thesis</span></Link>
          {/* The chance range's key, only when a strip draws, locks or awaits one; on a phone it sits inside the first job's panel. */}
          <div className="max-sm:hidden"><HomeLegend range={range} /></div>
          <div className="flex items-center sm:ml-auto" {...boardElement('home.coins')}>
            <Allowance viewer={viewer} />
          </div>
        </div>
        </>}
        {/* From 1200 px (`xl`) one column beside the rail; narrower, its two parts are the page's own, with the rail between them. */}
        <div className="max-xl:contents xl:col-start-1 xl:row-span-2 xl:row-start-2 xl:min-w-0 xl:space-y-6">
          <section aria-label="Theses" className="min-w-0 space-y-2 sm:space-y-5" data-home-theses="">
            <h2 className="sr-only">By job</h2>
            {first.map(block)}
            {rest.length > 0 ? <MoreJobs count={rest.length}>{rest.map((g, i) => block(g, i + PHONE_JOBS))}</MoreJobs> : null}
            {/* Reference, not news: how to read the marks and the day the prices end close the list. */}
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-1" data-home-foot="">
              <PriceStamp stamp={dataset} />
              {/* What the numbers above are, said beside them, not at the page's far end (FV, 2026-12-08). */}
              <PastDataNote />
            </div>
          </section>
          {/* What else a run can do follows the theses in their own column, beside the rail, not under an empty half-page. */}
          {catalogue ? <div className="min-w-0 max-xl:order-last"><StartByJob jobs={startJobs!} startable={startable} counts={jobCounts} viewer={viewer} /></div> : null}
        </div>
        {/* Beside the theses from 1200 px (`xl`); under them, where there is room (640 px up), Recent runs and Kept models stand side by side, not one long panel over another. */}
        <div className="flex min-w-0 flex-col gap-2 sm:gap-4 sm:max-xl:grid sm:max-xl:grid-cols-2 sm:max-xl:items-start xl:col-start-2 xl:row-start-2">
          <RailSwitch
            kept={kept !== null ? (
              <KeptModels groups={keptGroups} total={kept.length} families={families} held={held} reads={readOf} measures={measures} />
            ) : (
              <section aria-label="Kept models" className={cn(RAIL_PANEL, 'space-y-2')} {...boardElement('home.kept-models')}>
                <h2 className="text-section-title text-content-primary">Kept models</h2>
                {models.ok ? null : <Problem error={models.error} surface="inline" />}
                {/* The way to Models does not depend on this read. */}
                <RailAll href={labHref.models()} count={null} what="kept models" data-models-link="" />
              </section>
            )}
            runs={<RecentRuns reads={reads} catalogue={catalogue} measures={measures} families={families} held={held} total={runs} />}
          />
          {/* The places the home draws no block for have their own rail panel, never a loose link at the page's end (FV, 2026-12-08). */}
          <div className="order-3 sm:max-xl:col-span-2"><HomeLinks admin={admin} /></div>
          <ThesisLight />
        </div>
        {/* What was thrown away never stands before the way to start something new: the page's last part, or the rail's. */}
        <Suspense fallback={null}><Deleted className="max-xl:order-last xl:col-start-2 xl:row-start-3 xl:-mt-2 xl:self-start" /></Suspense>
      </div>
    </LabStage>
  )
}

/** The way back to what was deleted, for as long as there is one. An empty list draws nothing, nor one that cannot be read. */
async function Deleted({ className }: { className?: string }) {
  const removals = await readLabRemovals()
  if (!removals.ok || removals.data.deleted.length === 0) return null
  const now = new Date()
  return (
    <section aria-labelledby="deleted-heading" className={cn(RAIL_PANEL, 'space-y-2', className)}>
      <h2 id="deleted-heading" className="text-section-title text-content-primary">Recently deleted</h2>
      <RecentlyDeleted rows={removals.data.deleted.map((removal) => deletedRow(removal, now))} />
    </section>
  )
}

/** What tests with money have, under the models. A new one begins here. */
function WithMoney({ children }: { children?: React.ReactNode }) {
  return (
    <section aria-labelledby="with-money" className="space-y-4 border-t border-[var(--line)] pt-6" data-with-money="">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="with-money" className="text-section-title text-content-primary">{LIFE.withMoney}</h2>
        <Link href={labHref.newThesis()} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-1.5 max-sm:min-h-11')}><Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2} />New<span className="sr-only"> thesis</span></Link>
      </div>
      {children}
    </section>
  )
}

/** The Lab's name, as the page's metadata writes it. */
const LAB_NAME = 'Model Lab'

/** One read of the run index per job: the most the platform pages at once (BE-4 `limit` 1 to 100). */
const RUN_READ = 100
/** The groups after the first show this many theses before "Show N more", so a full account keeps the page in budget (FV-35: 1800 px at 1440). */
const LATER_ROWS = 2
/** On a phone, the job groups past this many fold behind one line (HomePhone draws four). */
const PHONE_JOBS = 4

/** The places the home reaches that its board draws no block for, at the page's foot, never at its head (FV, 2026-12-08): the Feature Lab (HomeMap) and, for admins, Review. */
/**
 * The places the home draws no block for, as a rail panel of their own: the Feature Lab (HomeMap
 * lists it among the home's destinations) and, for an admin, Review, which has no other way in
 * (the site header does not know the Lab role). At every width (FV, 2026-12-08); the composer’s
 * Features step leads to the Feature Lab.
 */
function HomeLinks({ admin }: { admin: boolean }) {
  const row = 'group/all flex min-h-11 items-center justify-between gap-3 rounded-md px-3 py-2 hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
  const arrow = <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-content-muted transition-transform group-hover/all:translate-x-0.5 motion-reduce:transition-none" strokeWidth={1.75} />
  return (
    <nav aria-label="More of the Lab" className={cn(RAIL_PANEL, '!py-1 !pl-1 !pr-2 sm:!py-2')} data-home-links="">
      {/* On the narrowest phones the home has no room for this row: the Ask page leads to the same list. */}
      <Link href={labHref.runs()} className={cn(row, 'max-[359px]:hidden')} data-questions-link="">
        <span className="text-[15px] font-medium text-content-primary">All runs</span>
        {arrow}
      </Link>
      <Suspense fallback={null}><ForecastsLink className={row}>{arrow}</ForecastsLink></Suspense>
      <Link href={labHref.features()} className={row} data-feature-lab-link="">
        <span>
          <span className="block text-[15px] font-medium text-content-primary">{LAB_NAV.features}</span>
          <span className="block text-caption text-content-muted">What your models learn from</span>
        </span>
        {arrow}
      </Link>
      {admin ? (
        <Link href={labHref.review()} className={row} data-review-link="">
          <span className="text-[15px] font-medium text-content-primary">{LAB_NAV.review}</span>
          {arrow}
        </Link>
      ) : null}
    </nav>
  )
}

/** The way to every forecast, where the backend keeps them and the page does not open with them. */
async function ForecastsLink({ className, children }: { className: string; children: React.ReactNode }) {
  const { api, models } = await lifeContext()
  if (models || !(await load(() => api.forecasts({ limit: 1 }))).ok) return null
  return <Link href={labHref.forecasts()} className={className} data-forecasts-link=""><span className="text-[15px] font-medium text-content-primary">{LIFE.page}</span>{children}</Link>
}

/** First use: the Lab's name, the coins ring and New on one row. */
function HomeTitle({ viewer }: { viewer: Viewer }) {
  return (
    <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-3" data-lab-home-title="" data-rankings-band="">
      <LabPivot />
      <h1 className="sr-only">Your theses</h1>
      <p className="text-[18px] font-medium leading-none text-content-primary min-[360px]:text-[20px] sm:text-[22px]" data-lab-home-name="">{LAB_NAME}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:ml-auto sm:flex-nowrap" {...boardElement('home.coins')}>
        <Allowance viewer={viewer} />
        <Link href={labHref.ask()} className={cn(buttonClass({ size: 'sm' }), 'max-sm:min-h-11')} data-ask-link="">Ask</Link>
        <Link href={labHref.newThesis()} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-1.5 max-sm:min-h-11')}><Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2} />New<span className="sr-only"> thesis</span></Link>
      </div>
    </div>
  )
}
