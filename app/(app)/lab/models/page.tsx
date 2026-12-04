import Link from 'next/link'
import Problem from '@/components/model-lab/Problem'
import { PageTitle, Tag } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { formatDay } from '@/lib/format-date'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import type { ModelSummary } from '@/lib/model-lab/models'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Models' }
export const dynamic = 'force-dynamic'

const ROW = 'grid gap-x-5 gap-y-2 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_auto_9rem] md:items-center'

/** The theses in the list's order, each with its models, newest keep first (B5.1). */
function byThesis(models: readonly ModelSummary[]): (readonly [string, readonly ModelSummary[]])[] {
  const groups = new Map<string, ModelSummary[]>()
  for (const m of models) groups.set(m.thesisId, [...(groups.get(m.thesisId) ?? []), m])
  return [...groups.entries()]
}

/**
 * Models (plan Phase 5, F5.1): every variant the viewer kept, grouped by thesis, the one
 * that stands for each thesis marked. A model stays one after its thesis keeps another
 * variant. Each row opens the card, where the owner proposes it to Vesconte.
 */
export default async function ModelsPage() {
  const { source } = await labContext()
  const models = await load(() => source.listModels())

  let body: React.ReactNode
  if (!models.ok) body = <Problem error={models.error} surface="inline" />
  else if (models.data.length === 0) body = <StatePrompt id="lab.models.empty" actions={(c) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
  else {
    body = (
      <div className="space-y-6">
        {byThesis(models.data).map(([thesisId, group]) => (
          <section key={thesisId} aria-labelledby={`thesis-${thesisId}`} className="space-y-2">
            <h2 id={`thesis-${thesisId}`} className="line-clamp-2 text-[15px] leading-snug text-content-secondary">
              <Link href={labHref.thesis(thesisId)} className="underline-offset-2 hover:underline">{group[0].statement}</Link>
            </h2>
            <ul className="space-y-2">
              {group.map((m) => (
                <li key={m.id} className={cn(ROW, m.standing ? 'border-l-2 border-l-content-primary' : null)} data-model-row={m.id}>
                  <Link href={labHref.model(m.id)} className="min-w-0 text-[15px] text-content-primary underline-offset-2 hover:underline">
                    <span className="font-mono tabular-nums">{m.variantId}</span>
                    <span className="text-content-muted"> · run {m.testId.slice(0, 8)}</span>
                  </Link>
                  <span>{m.standing ? <Tag>Stands for the thesis</Tag> : <span className="text-caption text-content-muted">Earlier keep</span>}</span>
                  <span className="text-caption text-content-muted md:justify-self-end">
                    Kept <time dateTime={m.kept.keptAt} className="font-mono tabular-nums">{formatDay(m.kept.keptAt) ?? m.kept.keptAt}</time>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-baseline gap-3">
        <PageTitle title={LAB_NAV.models} />
        {models.ok ? <span className="text-caption tabular-nums text-content-muted">{models.data.length}</span> : null}
      </div>
      {body}
    </>
  )
}
