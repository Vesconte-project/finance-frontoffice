import Link from 'next/link'
import { Suspense } from 'react'
import AlertsFeed from '@/components/model-lab/AlertsFeed'
import Allowance from '@/components/model-lab/Allowance'
import { buttonClass } from '@/components/ui/Button'
import { ADMIN_REVIEW_SERVED, LAB_NAV, labHref } from '@/lib/model-lab/ia'
import FirstUse from '@/components/model-lab/FirstUse'
import Problem from '@/components/model-lab/Problem'
import { HomeLegend, JobGroupBlock, KeptModels, PriceStamp, RecentRuns, StartByJob, WorthComparing, type RecentRunsRead } from '@/components/model-lab/home/LabHome'
import { LabEyebrow } from '@/components/model-lab/LabPath'
import { PastDataNote } from '@/components/model-lab/ui'
import PromptPanel from '@/components/ui/PromptPanel'
import RetryButton from '@/components/ui/RetryButton'
import Skeleton from '@/components/ui/Skeleton'
import { labContext, load } from '@/lib/model-lab/context'
import { screenHues } from '@/lib/model-lab/frame'
import { RECENT_RUNS, modelsByJob, recentRunsJob, thesesByJob, thesisFamily } from '@/lib/model-lab/lab-home'
import { stateCopy } from '@/lib/state-copy'

export const metadata = { title: 'Model Lab' }
export const dynamic = 'force-dynamic'

/**
 * The Lab home (round-3 Home, HomePhone): theses grouped by job, each with its latest run
 * and kept count; the kept models; one job's recent runs. One screen plus a fold: a job
 * group shows three theses and opens the rest with "Show more". A new account sees the
 * example, the ideas and the jobs a run can do.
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
  const allowance = <Allowance viewer={viewer} />
  const admin = viewer.role === 'admin' && ADMIN_REVIEW_SERVED

  if (theses.data.length === 0) {
    return (
      <>
        <HomeTitle allowance={allowance} admin={admin} />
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
  // One job's recent runs, from one read of the run index (never one read per job).
  const job = recentRunsJob(theses.data)
  const recent: RecentRunsRead = job ? await load(() => source.listRuns({ job, limit: RECENT_RUNS })) : null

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

  const thesisCount = `${theses.data.length} ${theses.data.length === 1 ? 'thesis' : 'theses'}`
  return (
    <>
      <HomeTitle allowance={allowance} admin={admin} />
      {/* The theses and the rail side by side from 1280 px, where each row keeps its statement whole beside the run strip. */}
      <div className="grid gap-x-12 gap-y-8 sm:gap-y-10 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <section aria-label="Theses" className="min-w-0 space-y-5 sm:space-y-6" data-home-theses="">
          {/*
            The counts, the price stamp at the end of their line and the legend's short line under
            them (round-3 Home). Phone (HomePhone): the legend at the end of the counts' line and the
            stamp on its own line.
          */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="order-1 font-mono text-[13px] text-content-secondary" data-home-stats="">{kept === null ? thesisCount : `${thesisCount} · ${kept.length} kept`}</p>
            <span className="order-3 basis-full sm:order-2 sm:basis-auto">
              <PriceStamp />
            </span>
            <span className="order-2 sm:order-3 sm:basis-full">
              <HomeLegend />
            </span>
          </div>
          {groups.map((g) => <JobGroupBlock key={g.job ?? 'none'} group={g} viewer={viewer} held={held} />)}
        </section>
        <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
          {aside ? <div className="order-first">{aside}</div> : null}
          <div className="order-1 xl:order-2">
            <RecentRuns read={recent} catalogue={catalogue} />
          </div>
          <div className="order-2 xl:order-1">
            {kept !== null ? (
              <KeptModels groups={keptGroups} total={kept.length} families={families} held={held} />
            ) : (
              <section aria-label="Kept models" className="space-y-2">
                <h2 className="text-section-title text-content-primary">Kept models</h2>
                {models.ok ? null : <Problem error={models.error} surface="inline" />}
                {/* The way to Models does not depend on this read. */}
                <Link href={labHref.models()} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2" data-models-link="">{LAB_NAV.models}</Link>
              </section>
            )}
          </div>
          {/* The phone board (HomePhone) has no Worth comparing; every wider width draws it. */}
          <div className="order-3 hidden sm:block">
            <WorthComparing />
          </div>
        </div>
      </div>
      {catalogue ? <StartByJob jobs={catalogue} viewer={viewer} notOnPhone /> : null}
      <PastDataNote />
    </>
  )
}

/**
 * The home's title row: the title, then the allowance, the Feature Lab and New thesis.
 * Wide, all share one row, the allowance beside the button it pays for. Narrow, they wrap
 * and the allowance takes its own line, so nothing runs past the edge at 320 px. The
 * counts and the price stamp open the theses column.
 */
function HomeTitle({ allowance, admin }: { allowance: React.ReactNode; admin: boolean }) {
  return (
    <div className="space-y-2">
      <LabEyebrow />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-lab-home-title="">
        <h1 className="mr-auto text-page-title text-content-primary">Your theses</h1>
        <div className="order-last basis-full sm:order-none sm:basis-auto">{allowance}</div>
        {/* Review has no other way in: the site header does not know the Lab role (HomeMap puts it in the account menu). */}
        {admin ? <Link href={labHref.review()} className="inline-flex min-h-11 items-center text-label-sm text-content-primary underline underline-offset-2 sm:min-h-8" data-review-link="">{LAB_NAV.review}</Link> : null}
        {/* HomeMap lists the Feature Lab among the home's destinations; the Home board draws no place for it, so it sits with the title's actions from 640 px. HomePhone draws none: on a phone the composer's Features step leads there. */}
        <Link href={labHref.features()} className="hidden min-h-8 items-center text-label-sm text-content-primary underline underline-offset-2 sm:inline-flex" data-feature-lab-link="">{LAB_NAV.features}</Link>
        <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>New thesis</Link>
      </div>
    </div>
  )
}
