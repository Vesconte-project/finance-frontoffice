import Link from 'next/link'
import LabPath from '@/components/model-lab/LabPath'
import ModelCardView from '@/components/model-lab/models/ModelCardView'
import ProposeModel, { type ProposeState } from '@/components/model-lab/models/ProposeModel'
import Problem from '@/components/model-lab/Problem'
import { PastDataNote, Tag } from '@/components/model-lab/ui'
import { formatFullDay } from '@/lib/format-date'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { isModelId, proposalState, type ModelCard } from '@/lib/model-lab/models'

export const metadata = { title: 'Model' }
export const dynamic = 'force-dynamic'

function proposeState(card: ModelCard): ProposeState | null {
  const state = proposalState(card)
  const candidate = card.lines.candidate.value
  if (state === 'not-owner') return null
  if (state === 'proposed' && candidate) return { kind: 'proposed', at: candidate.putForwardAt, review: candidate.review }
  if (state === 'withdrawn' && candidate?.withdrawn) return { kind: 'withdrawn', at: candidate.withdrawn.withdrawnAt }
  return { kind: state === 'propose' ? 'propose' : 'not-ready' }
}

/**
 * One model's card (plan Phase 5, F5.1): the kept variant's durable record, line by line,
 * and for its owner the proposal to Vesconte with consent (B5.2). Admins read a card once
 * its thesis is shared or its owner proposed it; they never see Propose or Withdraw.
 */
export default async function ModelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const back = { href: labHref.models(), label: LAB_NAV.models }
  if (!isModelId(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const { source } = await labContext()
  const card = await load(() => source.getModel(id))
  if (!card.ok) return <Problem error={card.error} back={back} />
  const c = card.data
  const propose = proposeState(c)
  const runHref = labHref.variant(c.testId, c.variantId)

  return (
    <div className="space-y-5">
      <LabPath root={{ label: LAB_NAV.models, href: labHref.models() }} steps={[]} />
      <header className="space-y-3">
        <h1 className="max-w-4xl font-[var(--font-display)] text-[1.5rem] font-medium leading-tight tracking-[-0.01em] text-content-primary sm:text-[1.875rem]">{c.statement}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-content-muted">
          <span className="font-mono tabular-nums text-content-primary">{c.variantId}</span>
          {c.standing ? <Tag>Stands for the thesis</Tag> : <span>Earlier keep</span>}
          <span>Kept <time dateTime={c.kept.keptAt} className="font-mono tabular-nums">{formatFullDay(c.kept.keptAt) ?? c.kept.keptAt}</time></span>
          {c.mine ? <Link href={labHref.thesis(c.thesisId)} className="underline underline-offset-2">Thesis</Link> : null}
        </div>
        {propose ? <ProposeModel modelId={c.id} state={propose} runHref={runHref} /> : null}
      </header>
      <ModelCardView card={c} />
      <PastDataNote />
    </div>
  )
}
