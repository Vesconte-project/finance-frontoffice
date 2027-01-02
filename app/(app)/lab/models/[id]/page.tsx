import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import ModelCardView from '@/components/model-lab/models/ModelCardView'
import ProposeModel, { type ProposeState } from '@/components/model-lab/models/ProposeModel'
import Problem from '@/components/model-lab/Problem'
import OneModel from '@/components/model-lab/life/OneModel'
import { PastDataNote, Tag } from '@/components/model-lab/ui'
import { formatFullDay } from '@/lib/format-date'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { jobName } from '@/lib/model-lab/compare'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { MEASURE_NOT_SERVED } from '@/lib/model-lab/model-groups'
import { isModelId, proposalState, type ModelCard } from '@/lib/model-lab/models'
import { lifeContext } from '@/lib/model-lab/life/server'
import { coinsOf } from '@/lib/model-lab/question/server'
import { isUuid } from '@/lib/model-lab/validate'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/models/[id]', { title: 'Model' })
}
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
  const { source } = await labContext()
  if (isUuid(id)) return <ForecastingModel id={id} back={back} />
  if (!isModelId(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const card = await load(() => source.getModel(id))
  if (!card.ok) return <Problem error={card.error} back={back} />
  const c = card.data
  // The job's own name from the capabilities; without them the word read plainly.
  const caps = c.job ? await load(() => source.capabilities()) : null
  const jobTitle = c.job ? (caps?.ok ? caps.data.jobs.find((j) => j.id === c.job)?.name : null) ?? jobName(c.job) : 'Job not recorded'
  const propose = proposeState(c)
  const runHref = labHref.variant(c.testId, c.variantId)

  return (
    <PageFrame
      title={jobTitle}
      path={{ steps: [{ label: LAB_NAV.models, href: labHref.models() }] }}
      sentence={c.statement}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-content-muted">
          {/* The job's measure is not served (review C3): a tag, never the design data's words. */}
          {c.job ? (
            <span className="inline-flex items-center gap-2" data-job-measure="">
              Measure
              <AvailTag tag="Not yet" reason={MEASURE_NOT_SERVED} />
            </span>
          ) : (
            <span>No measure shown</span>
          )}
          <span className="font-mono tabular-nums text-content-primary">{c.variantId}</span>
          {c.standing ? <Tag>Stands for the thesis</Tag> : <span>Earlier keep</span>}
          <span>Kept <time dateTime={c.kept.keptAt} className="font-mono tabular-nums">{formatFullDay(c.kept.keptAt) ?? c.kept.keptAt}</time></span>
          {c.mine ? <Link href={labHref.thesis(c.thesisId)} className="underline underline-offset-2">Thesis</Link> : null}
        </div>
        {propose ? <ProposeModel modelId={c.id} state={propose} runHref={runHref} /> : null}
        <ModelCardView card={c} />
        <PastDataNote />
      </div>
    </PageFrame>
  )
}

/** A model that forecasts before the fact: its own id is one id, where a kept variant with money has its run and its number. */
async function ForecastingModel({ id, back }: { id: string; back: { href: string; label: string } }) {
  const { api, viewer, models } = await lifeContext()
  if (!models) return <Problem error={new ModelLabError('not-found')} back={back} />
  const [model, forecasts] = await Promise.all([load(() => api.model(id)), load(() => api.forecasts({ model: id, limit: 25 }))])
  if (!model.ok) return <Problem error={model.error} back={back} />
  return <OneModel model={model.data} forecasts={forecasts} coins={coinsOf(viewer)} />
}
