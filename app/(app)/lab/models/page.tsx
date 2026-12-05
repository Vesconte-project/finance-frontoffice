import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import { screenHues, type FamilyHue } from '@/lib/model-lab/frame'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import JobFilter from '@/components/model-lab/models/JobFilter'
import Problem from '@/components/model-lab/Problem'
import { Tag } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { formatDay } from '@/lib/format-date'
import { capabilityTag } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { ALL_JOBS, MEASURE_NOT_SERVED, applyJobFilter, groupModelsByJob, jobFilter, type JobFacts, type ModelGroup } from '@/lib/model-lab/model-groups'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Models' }
export const dynamic = 'force-dynamic'

const ROW = 'grid gap-x-5 gap-y-2 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_auto_9rem] md:items-center'

/** Combine models has no backend yet (decision 4: panels later); the row says so and offers nothing. */
const COMBINE_REASON = 'Panels are not built yet.'

export default async function ModelsPage({ searchParams }: { searchParams: Promise<{ job?: string | string[] }> }) {
  const { source, viewer } = await labContext()
  const requested = (await searchParams).job
  const [models, caps] = await Promise.all([load(() => source.listModels()), load(() => source.capabilities())])

  // Partial: without the capabilities the groups keep the models and name their jobs plainly, with no tag.
  const jobs = caps.ok ? new Map(caps.data.jobs.map((j) => [j.id, j])) : null
  const facts: Record<string, JobFacts> = {}
  if (jobs) for (const [id, j] of jobs) facts[id] = { name: j.name, question: j.question }

  let body: React.ReactNode
  if (!models.ok) body = <Problem error={models.error} surface="inline" />
  else if (models.data.length === 0) {
    body = <StatePrompt id="lab.models.empty" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
  } else {
    const groups = groupModelsByJob(models.data, facts)
    const choices = jobFilter(groups)
    const value = typeof requested === 'string' && groups.some((g) => g.key === requested) ? requested : ALL_JOBS
    const shown = applyJobFilter(groups, value)
    // At most three family hues on the screen (FV-35); job names carry none today, so this draws ink.
    const held = screenHues(shown.map((g) => g.name))
    body = (
      <div className="space-y-8">
        {choices ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <JobFilter choices={choices} value={value} />
            <span className="text-caption text-content-muted">Each job has its own measure.</span>
          </div>
        ) : null}
        {shown.map((g) => {
          const job = g.job && jobs ? jobs.get(g.job) : null
          return <Group key={g.key} group={g} tag={job ? capabilityTag(job.availability, viewer) : null} held={held} />
        })}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-dashed border-[var(--line-strong)] px-4 py-3" data-combine-models="">
          <span className="text-[15px] text-content-primary">Combine models</span>
          <AvailTag tag="Not yet" reason={COMBINE_REASON} />
          <span className="text-caption text-content-muted">{COMBINE_REASON}</span>
        </div>
      </div>
    )
  }

  return (
    <PageFrame title={LAB_NAV.models} actions={models.ok && models.data.length > 0 ? <span className="text-caption tabular-nums text-content-muted">{models.data.length}</span> : undefined}>
      {body}
    </PageFrame>
  )
}

function Group({ group, tag, held }: { group: ModelGroup; tag: ReturnType<typeof capabilityTag> | null; held: ReadonlySet<FamilyHue> }) {
  const id = `job-${group.key}`
  return (
    <section aria-labelledby={id} className="space-y-3" data-job-group={group.key}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="text-[17px] font-medium text-content-primary">
          <FamilyMark family={group.name} held={held}>{group.name}</FamilyMark>
        </h2>
        <span className="flex items-center gap-3 text-caption text-content-muted">
          <span className="tabular-nums">{group.models.length} kept</span>
          {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
        </span>
      </div>
      {group.job === null ? (
        <p className="text-caption text-content-muted">These models have no recorded job, so no measure is shown.</p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
          {group.question ? <span>{group.question}</span> : null}
          {/* The measure is not served (review C3): its tag, never the design data's words. */}
          <span className="inline-flex items-center gap-2" data-job-measure="">
            Measure
            <AvailTag tag="Not yet" reason={MEASURE_NOT_SERVED} />
          </span>
        </p>
      )}
      <ul className="space-y-2">
        {group.models.map((m) => (
          <li key={m.id} className={cn(ROW, m.standing ? 'border-l-2 border-l-content-primary' : null)} data-model-row={m.id}>
            <span className="min-w-0">
              <Link href={labHref.model(m.id)} className="text-[15px] text-content-primary underline-offset-2 hover:underline">
                <span className="font-mono tabular-nums">{m.variantId}</span>
                <span className="text-content-muted"> · run {m.testId.slice(0, 8)}</span>
              </Link>
              <span className="mt-1 line-clamp-2 block text-caption text-content-muted">{m.statement}</span>
            </span>
            <span>{m.standing ? <Tag>Stands for the thesis</Tag> : <span className="text-caption text-content-muted">Earlier keep</span>}</span>
            <span className="text-caption text-content-muted md:justify-self-end">
              Kept <time dateTime={m.kept.keptAt} className="font-mono tabular-nums">{formatDay(m.kept.keptAt) ?? m.kept.keptAt}</time>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
