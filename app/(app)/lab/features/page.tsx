import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import {
  CapabilitiesFailure,
  FamilyStrip,
  groupHues,
  FeatureGroupList,
  FeatureLabTabs,
  NotInVersionOne,
  ServedTag,
} from '@/components/model-lab/features/FeatureLabParts'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { labContext, load } from '@/lib/model-lab/context'
import { DEFINITIONS_REASON, catalogueView } from '@/lib/model-lab/feature-lab'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'

export const metadata = { title: 'Feature Lab' }
export const dynamic = 'force-dynamic'

/** Rows per group on the all-families view; a longer group links to its own view (one screen plus a fold). */
const GROUP_LIMIT = 6

/** Why statistics are tagged: the boards' link to target, look-alikes and verdicts have no served source. */
const STATISTICS_REASON = 'Link to target, look-alikes and verdicts need the signal test, which is off.'

/**
 * The Feature Lab catalogue (round-3 FeaturesCatalogue, read-only in version one, N-decisions
 * §6): every feature the capabilities payload lists, grouped by family, each with its served
 * availability. A family card filters the list (`?family=`). Definitions, timing and lag show
 * once the catalogue is served; statistics are one tagged line. The FeaturesLater board's parts
 * close the page as one tagged list.
 */
export default async function FeaturesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { source, viewer } = await labContext()
  const caps = await load(() => source.capabilities())
  if (!caps.ok) {
    return (
      <PageFrame title={LAB_NAV.features} path={{ steps: [{ label: LAB_NAV.features }] }}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }

  const view = catalogueView(caps.data)
  // At most three family hues on the screen (FV-35): the first three the strip draws.
  const held = groupHues(view.groups)
  const raw = (await searchParams).family
  const asked = typeof raw === 'string' ? raw : null
  const selected = asked !== null && view.groups.some((g) => g.id === asked) ? asked : null
  const shown = selected ? view.groups.filter((g) => g.id === selected) : view.groups.filter((g) => g.features.length > 0)

  return (
    <PageFrame
      title={LAB_NAV.features}
      path={{ steps: [{ label: LAB_NAV.features }] }}
      actions={<span className="font-mono text-sm tabular-nums text-content-secondary" data-in-runs={view.inRuns}>{view.inRuns} in runs today</span>}
      tabs={<FeatureLabTabs active="catalogue" />}
    >
      <div className="space-y-5">
        <FamilyStrip groups={view.groups} selected={selected} viewer={viewer} held={held} />

        <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-content-muted" data-catalogue-tags="">
          {view.definitionsServed ? null : (
            <div className="flex items-center gap-2">
              <dt>Definitions, timing</dt>
              <dd><AvailTag tag="Needs data" reason={DEFINITIONS_REASON} /></dd>
            </div>
          )}
          <div className="flex items-center gap-2">
            <dt>Single features in a run</dt>
            <dd><ServedTag availability={view.chooseColumns} viewer={viewer} /></dd>
          </div>
          <div className="flex items-center gap-2">
            <dt>Statistics</dt>
            <dd><AvailTag tag="Not yet" reason={STATISTICS_REASON} /></dd>
          </div>
        </dl>

        {shown.every((g) => g.features.length === 0) ? (
          <StatePrompt id="lab.features.family.empty" actions={(c) => <Link href={labHref.features()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            {shown.map((g) => <FeatureGroupList key={g.id} group={g} viewer={viewer} limit={selected ? undefined : GROUP_LIMIT} held={held} />)}
          </div>
        )}

        <NotInVersionOne />
      </div>
    </PageFrame>
  )
}
