import AvailTag from '@/components/model-lab/frame/AvailTag'
import BlockFrame from '@/components/model-lab/frame/BlockFrame'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { CapabilitiesFailure, Definition, GroupMark, ServedTag, Timing } from '@/components/model-lab/features/FeatureLabParts'
import Problem from '@/components/model-lab/Problem'
import { capabilityTag } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { ALWAYS_IN, OUTSIDE_FAMILIES, catalogueView, findFeature, isFeatureId, jobsUsing } from '@/lib/model-lab/feature-lab'
import { LAB_NAV, LAB_TITLE, labHref } from '@/lib/model-lab/ia'

export const metadata = { title: 'Feature' }
export const dynamic = 'force-dynamic'

/**
 * The statistic blocks of the round-3 FeaturesDossier board. None has a served source, so each
 * is drawn "Not evaluated" with its tag and reason, never with a number (N-decisions §6:
 * signal, decay and substitutes are "Not yet"; the signal test is built and off).
 */
const STAT_BLOCKS = [
  { title: 'Link to target', tag: 'Not yet', reason: 'The signal test is built and turned off.' },
  { title: 'Decay', tag: 'Not yet', reason: 'Needs the signal test over time.' },
  { title: 'Look-alikes', tag: 'Not yet', reason: 'Built in research, not in the Lab yet.' },
  { title: 'Used by', tag: 'Needs data', reason: 'Runs record families, not single features.' },
] as const

/** The board's "More sections", each waiting on a decision. */
const MORE_SECTIONS = ['Hit vs miss', 'Regime role', 'Economic impact', 'Crises', 'Context', 'Adds to it'] as const

/**
 * One feature's dossier (round-3 FeaturesDossier, read-only): its family, when it is known,
 * whether runs use it today and which jobs may, all from the capabilities payload. The board's
 * statistics are tagged blocks.
 */
export default async function FeaturePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const back = { href: labHref.features(), label: LAB_NAV.features }
  const path = { root: { label: LAB_TITLE, href: labHref.home() }, steps: [{ label: LAB_NAV.features, href: labHref.features() }, { label: id }] }
  if (!isFeatureId(id)) return <Problem error={new ModelLabError('not-found')} back={back} />

  const { source, viewer } = await labContext()
  const caps = await load(() => source.capabilities())
  if (!caps.ok) {
    return (
      <PageFrame title={LAB_NAV.features} path={path}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }
  const feature = findFeature(catalogueView(caps.data), id)
  if (!feature) return <Problem error={new ModelLabError('not-found')} back={back} />

  const tag = capabilityTag(feature.availability, viewer)
  const jobs = jobsUsing(caps.data, feature)
  const group = feature.base
    ? { id: ALWAYS_IN, kind: 'always' as const, availability: feature.availability }
    : feature.family
      ? { id: feature.family, kind: 'family' as const, availability: caps.data.features.families.find((f) => f.id === feature.family)?.availability ?? feature.availability }
      : { id: OUTSIDE_FAMILIES, kind: 'outside' as const, availability: feature.availability }
  const runs = feature.base ? 'Every run' : feature.inRuns && feature.family ? `With ${feature.family}` : feature.inRuns ? 'Yes' : 'Not yet'

  return (
    <PageFrame title={id} path={path} tag={{ tag: tag.tag, reason: tag.reason }}>
      <div className="space-y-4">
        <section aria-label="What it is" className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" data-dossier-facts="">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0 space-y-1">
              <dt className="text-xs text-content-muted">Family</dt>
              <dd className="text-sm"><GroupMark group={group} /></dd>
            </div>
            <div className="min-w-0 space-y-1">
              <dt className="text-xs text-content-muted">In runs today</dt>
              <dd className="flex flex-wrap items-center gap-2 text-sm text-content-primary">{runs}</dd>
            </div>
            <div className="min-w-0 space-y-1">
              <dt className="text-xs text-content-muted">Known</dt>
              <dd><Timing feature={feature} variant="label" /></dd>
            </div>
            <div className="min-w-0 space-y-1">
              <dt className="text-xs text-content-muted">Status</dt>
              <dd className="flex flex-col items-start gap-1">
                <ServedTag availability={feature.availability} viewer={viewer} />
                {tag.reason ? <span className="text-xs text-content-muted">{tag.reason}</span> : null}
              </dd>
            </div>
            <div className="min-w-0 space-y-1 sm:col-span-2 lg:col-span-4">
              <dt className="text-xs text-content-muted">Definition</dt>
              <dd><Definition feature={feature} variant="label" /></dd>
            </div>
          </dl>
        </section>

        {jobs === null ? (
          <BlockFrame title="Jobs that can use it" state="not_evaluated" reason="The Features step has conditions this page cannot read yet." />
        ) : jobs.usable.length === 0 ? (
          <BlockFrame title="Jobs that can use it" state="not_applicable" reason={tag.reason ?? 'Not in runs today.'} />
        ) : (
          <BlockFrame title="Jobs that can use it" aside={<span className="font-mono text-xs tabular-nums">{jobs.usable.length}</span>}>
            <ul className="flex flex-wrap gap-2" data-dossier-jobs="">
              {jobs.usable.map((j) => (
                <li key={j.id} className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm text-content-primary" title={j.question}>{j.name}</li>
              ))}
            </ul>
            {jobs.waiting.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--line-soft)] pt-3" aria-label="Other jobs" data-dossier-jobs-waiting="">
                {jobs.waiting.map((j) => (
                  <li key={j.id} className="flex items-center gap-2 text-xs text-content-muted">
                    {j.name}
                    <ServedTag availability={j.availability} viewer={viewer} />
                  </li>
                ))}
              </ul>
            ) : null}
          </BlockFrame>
        )}

        <div className="grid gap-4 md:grid-cols-2" data-dossier-stats="">
          {STAT_BLOCKS.map((b) => <BlockFrame key={b.title} title={b.title} level={2} state="not_evaluated" reason={b.reason} tag={{ tag: b.tag, reason: b.reason }} />)}
        </div>

        <BlockFrame title="More sections" aside={<span className="font-mono text-xs tabular-nums">{MORE_SECTIONS.length}</span>}>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {MORE_SECTIONS.map((name) => (
              <li key={name} className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] py-2 text-sm text-content-primary">
                {name}
                <AvailTag tag="Needs a decision" reason="Waits on a founder decision." />
              </li>
            ))}
          </ul>
        </BlockFrame>
      </div>
    </PageFrame>
  )
}
