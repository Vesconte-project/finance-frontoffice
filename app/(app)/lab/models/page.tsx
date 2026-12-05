import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import JobFilter from '@/components/model-lab/models/JobFilter'
import ModelsSearch from '@/components/model-lab/models/ModelsSearch'
import { GroupHead, ModelRow, ModelsOverview, OurRatings, PanelRow } from '@/components/model-lab/models/ModelsParts'
import Problem from '@/components/model-lab/Problem'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { capabilityTag } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { screenHues } from '@/lib/model-lab/frame'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { ALL_JOBS, applyJobFilter, groupModelsByJob, jobFilter, type JobFacts } from '@/lib/model-lab/model-groups'
import { joinModels, modelRow, panelGroup, searchRows } from '@/lib/model-lab/models-view'
import { RATINGS_NOT_SERVED } from '@/lib/model-lab/ratings'

export const metadata = { title: 'Models' }
export const dynamic = 'force-dynamic'

/*
 * Models (round-3 Models board): the live slots and how a model runs, then the kept models by
 * job, each job with its own table and its own measure, a panel row per job, and our ratings.
 * Reads, each once: models, capabilities, theses (each model's own run), who can join a panel
 * (BE-42) and the ratings. Main serves models on the internal plan only
 * (`model_lab_plan_gate.py` `models`): a 403 draws the locked page.
 */
export default async function ModelsPage({ searchParams }: { searchParams: Promise<{ job?: string | string[]; q?: string | string[] }> }) {
  const { source, viewer } = await labContext()
  const params = await searchParams
  const requested = params.job
  const query = typeof params.q === 'string' ? params.q : ''
  const [models, caps, theses, join, ratings] = await Promise.all([
    load(() => source.listModels()),
    load(() => source.capabilities()),
    load(() => source.listTheses()),
    load(() => source.panelJoin()),
    load(() => source.ratings()),
  ])
  const stamp = <BeingBuiltCell subject="Data to" width={176} height={24} element="models.data-stamp" />

  if (!models.ok && models.error.code === 'forbidden') {
    return (
      <PageFrame title={LAB_NAV.models} actions={stamp}>
        <StatePrompt id="lab.models.locked" actions={(c) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
      </PageFrame>
    )
  }

  const jobs = caps.ok ? new Map(caps.data.jobs.map((j) => [j.id, j])) : null
  const facts: Record<string, JobFacts> = {}
  if (jobs) for (const [id, j] of jobs) facts[id] = { name: j.name, question: j.question }
  const rating = jobs?.get('rating')
  const ratingTag = rating ? capabilityTag(rating.availability, viewer) : null

  let body: React.ReactNode
  if (!models.ok) body = <Problem error={models.error} surface="inline" />
  else if (models.data.length === 0) {
    body = <StatePrompt id="lab.models.empty" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
  } else {
    const byThesis = new Map((theses.ok ? theses.data : []).map((t) => [t.id, t]))
    const joined = join.ok ? join.data : null
    const joinById = joinModels(joined)
    const groups = groupModelsByJob(models.data, facts)
    const choices = jobFilter(groups)
    const value = typeof requested === 'string' && groups.some((g) => g.key === requested) ? requested : ALL_JOBS
    const shown = applyJobFilter(groups, value).map((g) => ({ group: g, rows: searchRows(g.models.map((m) => modelRow(m, byThesis.get(m.thesisId), joinById.get(m.id))), query) }))
    // At most three family hues on the screen (FV-35): the first three model families in render order.
    const held = screenHues(shown.flatMap((s) => s.rows.map((r) => r.family)))
    const firstBeat = shown.find((s) => s.group.job === 'beat')?.rows.find((r) => r.model.standing)?.model.id ?? null
    body = (
      <div className="space-y-9">
        <ModelsOverview />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <ModelsSearch value={query} />
          {choices ? <JobFilter choices={choices} value={value} /> : null}
          <span className="text-caption text-content-muted sm:ml-auto">Each job has its own measure</span>
        </div>
        {shown.map(({ group: g, rows }) => {
          const job = g.job && jobs ? jobs.get(g.job) : null
          const tag = job ? capabilityTag(job.availability, viewer) : null
          const beat = g.job === 'beat'
          const panel = panelGroup(joined, g.job)
          const member = panel?.modelIds[0] ?? rows.find((r) => r.model.standing)?.model.id ?? rows[0]?.model.id ?? null
          return (
            <section key={g.key} aria-labelledby={`job-${g.key}`} className="space-y-3" data-job-group={g.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id={`job-${g.key}`} className="flex flex-wrap items-baseline gap-x-4 text-[20px] font-medium text-content-primary">
                  {g.name}
                  {g.question ? <span className="text-caption font-normal text-content-muted">{g.question}</span> : null}
                </h2>
                <span className="flex items-center gap-3 text-caption text-content-muted">
                  <span className="tabular-nums">{g.models.length} kept</span>
                  {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
                </span>
              </div>
              {g.job === null ? <p className="text-caption text-content-muted">These models have no recorded job, so no measure is shown.</p> : null}
              <GroupHead measure={beat ? 'Points ahead, after costs' : 'Return after costs'} />
              {rows.length ? (
                <ul>{rows.map((r) => <ModelRow key={r.model.id} row={r} held={held} beat={beat} />)}</ul>
              ) : (
                <p className="py-4 text-caption text-content-muted">No model here matches the search.</p>
              )}
              {g.job ? <PanelRow group={panel} served={joined?.state === 'available'} member={member} /> : null}
            </section>
          )
        })}
        <p className="text-caption text-content-muted">Benchmark dashed. Results after costs, each from the model’s own run.</p>
        <OurRatings read={ratings.ok ? ratings.data : RATINGS_NOT_SERVED} tag={ratingTag} compareHref={labHref.ratingsVsModels(firstBeat ? { model: firstBeat } : {})} />
      </div>
    )
  }

  return (
    <PageFrame title={LAB_NAV.models} actions={stamp}>
      {body}
    </PageFrame>
  )
}
