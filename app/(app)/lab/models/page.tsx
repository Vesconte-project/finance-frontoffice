import Link from 'next/link'
import { Suspense } from 'react'
import ChoiceLink from '@/components/ui/ChoiceLink'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import JobFilter from '@/components/model-lab/models/JobFilter'
import ModelsSearch from '@/components/model-lab/models/ModelsSearch'
import { GroupHead, ModelRow, ModelsOverview, OurRatings, PanelRow } from '@/components/model-lab/models/ModelsParts'
import ModelRows from '@/components/model-lab/life/ModelRows'
import Problem from '@/components/model-lab/Problem'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { capabilityTag } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { lifeContext } from '@/lib/model-lab/life/server'
import { LIFE } from '@/lib/model-lab/life/words'
import { screenHues } from '@/lib/model-lab/frame'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { ALL_JOBS, applyJobFilter, groupModelsByJob, jobFilter, type JobFacts } from '@/lib/model-lab/model-groups'
import { cn } from '@/lib/utils'
import { joinModels, modelRow, panelGroup, searchRows } from '@/lib/model-lab/models-view'
import { RATINGS_NOT_SERVED } from '@/lib/model-lab/ratings'
import { DAILY_NOT_SERVED } from '@/lib/model-lab/daily'
import { onPhone, phonePart } from '@/lib/model-lab/phone'
import PhoneParts from '@/components/model-lab/phone/PhoneParts'
import { formatFullDay } from '@/lib/format-date'
import { surfaceMetadata } from '@/lib/surface-access'

/** The page's parts on a phone, one at a time (FV-35). */
const PARTS = ['models', 'plan', 'ratings'] as const
const PART_NAME = { models: 'Models', plan: 'Slots', ratings: 'Our ratings' } as const

/**
 * Rows each job shows before "Show all N" (FV-35: a phone page within 1700 px, a wider page
 * within 1800): one below the lg width, where a row stacks into several lines, and two from lg
 * up. A search, or `?all=<job>`, shows them all.
 */
const NARROW_ROWS = 1
const WIDE_ROWS = 2

export async function generateMetadata() {
  return surfaceMetadata('/lab/models', { title: 'Models' })
}
export const dynamic = 'force-dynamic'

/*
 * Models (round-3 Models board): the live slots and how a model runs, then the kept models by
 * job, each job with its own table and its own measure, a panel row per job, and our ratings.
 * Reads, each once: models, capabilities, theses (each model's own run), who can join a panel
 * (BE-42) and the ratings. Main serves models on the internal plan only
 * (`model_lab_plan_gate.py` `models`): a 403 draws the locked page.
 */
export default async function ModelsPage({ searchParams }: { searchParams: Promise<{ job?: string | string[]; q?: string | string[]; part?: string | string[]; all?: string | string[] }> }) {
  const { source, viewer } = await labContext()
  const params = await searchParams
  const requested = params.job
  const query = typeof params.q === 'string' ? params.q : ''
  const part = phonePart(PARTS, params.part)
  const [models, caps, theses, join, ratings, dailyRead] = await Promise.all([
    load(() => source.listModels()),
    load(() => source.capabilities()),
    load(() => source.listTheses()),
    load(() => source.panelJoin()),
    load(() => source.ratings()),
    load(() => source.modelDaily()),
  ])
  const daily = dailyRead.ok ? dailyRead.data : DAILY_NOT_SERVED
  const stamp = daily.dataTo ? (
    <span className="inline-flex h-6 items-center font-mono text-[13px] text-content-secondary" data-board-element="models.data-stamp">● Data to {formatFullDay(daily.dataTo)}</span>
  ) : (
    <BeingBuiltCell subject="Data to" width={176} height={24} element="models.data-stamp" />
  )

  if (!models.ok && models.error.code === 'forbidden') {
    return (
      <PageFrame title={LAB_NAV.models} actions={stamp}>
        <Suspense fallback={null}><Forecasting /></Suspense>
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
    const statements = new Map(models.data.map((m) => [m.id, m.statement]))
    // The address with one job's rows all shown (`all`), or capped again (null); the other choices kept.
    const allHref = (key: string | null) => {
      const next = new URLSearchParams()
      for (const [k, v] of Object.entries(params)) if (typeof v === 'string' && k !== 'all') next.set(k, v)
      if (key) next.set('all', key)
      const q = next.toString()
      return `${labHref.models()}${q ? `?${q}` : ''}`
    }
    body = (
      <div className="space-y-6 md:space-y-9">
        <PhoneParts parts={PARTS} labels={PART_NAME} value={part} ariaLabel="Part of the page" />
        <ModelsOverview slots={daily.slots} statements={statements} className={onPhone(part === 'plan')} />
        <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-3', onPhone(part === 'models'))}>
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
          const expanded = query !== '' || params.all === g.key
          const listed = expanded ? rows : rows.slice(0, WIDE_ROWS)
          return (
            <section key={g.key} aria-labelledby={`job-${g.key}`} className={cn('space-y-3', onPhone(part === 'models'))} data-job-group={g.key}>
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
              <GroupHead measure={beat ? `Points ahead of ${rows[0]?.result?.benchmark ?? 'the benchmark'}, after costs` : 'Return after costs'} today={daily.today !== null} />
              {rows.length ? (
                <ul>{listed.map((r, i) => <ModelRow key={r.model.id} row={r} held={held} beat={beat} calls={daily.today?.[r.model.id] ?? null} outcomes={daily.outcomes?.[r.model.id] ?? null} className={!expanded && i >= NARROW_ROWS ? 'max-lg:hidden!' : undefined} />)}</ul>
              ) : (
                <p className="py-4 text-caption text-content-muted">No model here matches the search.</p>
              )}
              {!expanded && rows.length > NARROW_ROWS ? (
                <ChoiceLink chooses="all" href={allHref(g.key)} scroll={false} className={cn('inline-flex min-h-10 items-center text-caption text-content-primary underline underline-offset-2', rows.length <= WIDE_ROWS && 'lg:hidden')} data-show-all={g.key}>
                  Show all {rows.length}
                </ChoiceLink>
              ) : null}
              {params.all === g.key && query === '' && rows.length > NARROW_ROWS ? (
                <ChoiceLink chooses="all" href={allHref(null)} scroll={false} className="inline-flex min-h-10 items-center text-caption text-content-primary underline underline-offset-2" data-show-fewer={g.key}>
                  Show fewer
                </ChoiceLink>
              ) : null}
              {g.job ? <PanelRow group={panel} served={joined?.state === 'available'} member={member} /> : null}
            </section>
          )
        })}
        <p className={cn('text-caption text-content-muted', onPhone(part === 'models'))}>Benchmark dashed. Results after costs, each from the model’s own run.</p>
        <OurRatings className={onPhone(part === 'ratings')} read={ratings.ok ? ratings.data : RATINGS_NOT_SERVED} tag={ratingTag} compareHref={labHref.ratingsVsModels(firstBeat ? { model: firstBeat } : {})} />
      </div>
    )
  }

  return (
    <PageFrame title={LAB_NAV.models} actions={stamp}>
      <Suspense fallback={null}><Forecasting /></Suspense>
      {body}
    </PageFrame>
  )
}

/** The models that forecast before the fact, over the ones with money, where they are open. Nothing is drawn for a reader with none: the home says how to make one. */
async function Forecasting() {
  const { api, models } = await lifeContext()
  const read = models ? await load(() => api.models({ limit: 100 })) : null
  if (!read || (read.ok && read.data.items.length === 0)) return null
  return (
    <section aria-labelledby="forecasting" className="mb-8 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="forecasting" className="text-section-title text-content-primary">{LIFE.yourModels}</h2>
        <Link href={labHref.forecasts()} className="inline-flex min-h-6 items-center text-caption text-content-primary underline underline-offset-2 max-sm:min-h-11">{LIFE.all}</Link>
      </div>
      {read.ok ? <ModelRows models={read.data.items} near={read.data.data.to} /> : <Problem error={read.error} surface="inline" />}
    </section>
  )
}
