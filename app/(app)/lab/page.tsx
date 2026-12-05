import Link from 'next/link'
import { Suspense } from 'react'
import AlertsFeed from '@/components/model-lab/AlertsFeed'
import Allowance from '@/components/model-lab/Allowance'
import { buttonClass } from '@/components/ui/Button'
import { labHref } from '@/lib/model-lab/ia'
import FirstUse from '@/components/model-lab/FirstUse'
import Problem from '@/components/model-lab/Problem'
import { JobGroupBlock, KeptModels, RecentRuns, StartByJob, type RecentRunsRead } from '@/components/model-lab/home/LabHome'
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

  if (theses.data.length === 0) {
    return (
      <>
        <HomeTitle allowance={allowance} />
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
      <HomeTitle allowance={allowance} stats={kept === null ? thesisCount : `${thesisCount} · ${kept.length} kept`} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <section aria-label="Theses" className="min-w-0 space-y-6" data-home-theses="">
          {groups.map((g) => <JobGroupBlock key={g.job ?? 'none'} group={g} viewer={viewer} held={held} />)}
        </section>
        <div className="flex min-w-0 flex-col gap-8">
          {aside ? <div className="order-first">{aside}</div> : null}
          <div className="order-1 lg:order-2">
            <RecentRuns read={recent} catalogue={catalogue} />
          </div>
          <div className="order-2 lg:order-1">
            {kept !== null ? (
              <KeptModels groups={keptGroups} total={kept.length} families={families} held={held} />
            ) : (
              <section aria-label="Kept models" className="space-y-2">
                <h2 className="text-section-title text-content-primary">Kept models</h2>
                {models.ok ? null : <Problem error={models.error} surface="inline" />}
              </section>
            )}
          </div>
        </div>
      </div>
      <PastDataNote />
    </>
  )
}

/**
 * The home's title row: the title, then New thesis, then the allowance. Wide, all
 * three share one row, the allowance beside the button it pays for. Narrow, New
 * thesis stays beside the title and the allowance takes its own line under them, so
 * nothing runs past the edge at 320 px. The counts sit under the title.
 */
function HomeTitle({ allowance, stats }: { allowance: React.ReactNode; stats?: string }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-lab-home-title="">
        <h1 className="mr-auto text-page-title text-content-primary">Your theses</h1>
        <div className="order-last basis-full sm:order-none sm:basis-auto">{allowance}</div>
        <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>New thesis</Link>
      </div>
      {stats ? <p className="font-mono text-[13px] text-content-secondary" data-home-stats="">{stats}</p> : null}
    </div>
  )
}
