import Link from 'next/link'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { CapabilitiesFailure, GroupMark, LensBand, OWN_SETS_REASON, ServedTag, groupHues } from '@/components/model-lab/features/FeatureLabParts'
import { DOSSIER_TABS, FactStrip, MoreSections, SignalBlock, UsedByBlock, type DossierTab } from '@/components/model-lab/features/DossierParts'
import Problem from '@/components/model-lab/Problem'
import { PhoneLine } from '@/components/model-lab/PhoneFold'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import { boardElement } from '@/lib/model-lab/board-elements'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { ALWAYS_IN, OUTSIDE_FAMILIES, catalogueView, findFeature, isFeatureId, sourceWord } from '@/lib/model-lab/feature-lab'
import { readFeatureUse } from '@/lib/model-lab/feature-use'
import { inputWords } from '@/lib/model-lab/input-words'
import { LAB_NAV, LAB_TITLE, labHref } from '@/lib/model-lab/ia'
import { cn } from '@/lib/utils'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/features/[id]', { title: 'Feature' })
}
export const dynamic = 'force-dynamic'

type Search = Record<string, string | string[] | undefined>
const num = (v: string | string[] | undefined): number | null => (typeof v === 'string' && /^\d{1,3}$/.test(v) ? Number(v) : null)

/**
 * One feature's dossier (round-3 FeaturesDossier): its family and source, what it measures and
 * when it is known (BE-40 catalogue), the lens, five headline facts, the Signal block, the kept
 * models that use it (BE-40 "Used by") and the sections that wait on a decision. What is not
 * served stays in place as "Being built".
 */
export default async function FeaturePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params
  const query = await searchParams
  const back = { href: labHref.features(), label: LAB_NAV.features }
  const path = { root: { label: LAB_TITLE, href: labHref.home() }, steps: [{ label: LAB_NAV.features, href: labHref.features() }, { label: id }] }
  const { source, viewer } = await labContext()
  if (!isFeatureId(id)) return <Problem error={new ModelLabError('not-found')} back={back} />

  const ask = { over: num(query.over), against: typeof query.against === 'string' ? query.against : null }
  const [caps, use, statsRead] = await Promise.all([
    load(() => source.capabilities()),
    readFeatureUse(() => source.featureUse(id)),
    load(() => source.featureBoard(ask)),
  ])
  if (!caps.ok) {
    return (
      <PageFrame title={LAB_NAV.features} path={path}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }
  const view = catalogueView(caps.data)
  const feature = findFeature(view, id)
  if (!feature) return <Problem error={new ModelLabError('not-found')} back={back} />

  const stats = statsRead.ok ? statsRead.data : null
  const stat = stats?.features[id] ?? null
  const rank = stat && stats ? Object.values(stats.features).filter((s) => Math.abs(s.link) > Math.abs(stat.link)).length + 1 : null
  const held = groupHues(view.groups)
  const group = feature.base
    ? { id: ALWAYS_IN, kind: 'always' as const, availability: feature.availability }
    : feature.family
      ? { id: feature.family, kind: 'family' as const, availability: caps.data.features.families.find((f) => f.id === feature.family)?.availability ?? feature.availability }
      : { id: OUTSIDE_FAMILIES, kind: 'outside' as const, availability: feature.availability }
  const tabParam = typeof query.tab === 'string' ? query.tab : null
  const tab: DossierTab = DOSSIER_TABS.some((t) => t.key === tabParam) ? (tabParam as DossierTab) : 'signal'
  const tabHref = (t: DossierTab) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) if (typeof v === 'string' && k !== 'tab') next.set(k, v)
    if (t !== 'signal') next.set('tab', t)
    const s = next.toString()
    return `${labHref.feature(id)}${s ? `?${s}` : ''}`
  }
  const words = inputWords(id)
  const definition = feature.entry?.description ?? null
  const sourceName = sourceWord(feature.entry?.source ?? null)

  return (
    <PageFrame
      title={id}
      path={path}
      actions={
        <>
          <button type="button" disabled title={OWN_SETS_REASON} aria-describedby="add-to-set-reason" className={cn(buttonClass({ variant: 'secondary' }), 'opacity-60')}>
            Add to set
            <span id="add-to-set-reason" className="sr-only">{OWN_SETS_REASON}</span>
          </button>
          <Link href={labHref.newThesis()} className={buttonClass()}>Use in thesis</Link>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2" {...boardElement('dossier.head')}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" data-dossier-facts="">
            <span className="inline-flex items-center gap-1.5">
              <GroupMark group={group} held={held}>{group.id}</GroupMark>
              {sourceName ? <span className="text-content-secondary">· {sourceName}</span> : null}
            </span>
            <span className="inline-flex items-center gap-2 text-xs text-content-muted">In runs <ServedTag availability={feature.availability} viewer={viewer} /></span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {words ? <p className="text-sm text-content-primary" data-input-words="">{words}</p> : null}
            {definition ? (
              words ? null : <p className="text-sm text-content-secondary">{definition}</p>
            ) : (
              // A visible subject beside each cell, so the reader sees what will be there (review N2).
              <span className="inline-flex items-center gap-2 text-xs text-content-muted"><span aria-hidden="true">Definition</span><BeingBuiltCell subject={`${id} definition`} width={300} height={22} /></span>
            )}
            <span className="inline-flex items-center gap-2 text-xs text-content-muted"><span aria-hidden="true">Formula</span><BeingBuiltCell subject={`${id} formula`} width={225} height={22} /></span>
          </div>
          {/* The technical definition, as served: under the plain words, one tap away on a phone. */}
          {words && definition ? (
            <PhoneLine label="Definition" summary="Show" data="definition">
              <p className="max-w-5xl text-sm text-content-secondary">{definition}</p>
            </PhoneLine>
          ) : null}
        </div>
        <LensBand lens={stats?.lens ?? null} element="dossier.lens" />
        <FactStrip feature={feature} stat={stat} stats={stats} rank={rank} use={use} />
        <SignalBlock feature={feature} tab={tab} stat={stat} stats={stats} held={held} href={tabHref} />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,738fr)_minmax(0,558fr)]">
          <UsedByBlock feature={id} use={use} />
          <MoreSections />
        </div>
      </div>
    </PageFrame>
  )
}
