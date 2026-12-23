import Link from 'next/link'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { CapabilitiesFailure, FeatureLabTabs, NewSetButton, groupHues } from '@/components/model-lab/features/FeatureLabParts'
import { ComparePanel, SetPanel, SetsTable } from '@/components/model-lab/features/SetsParts'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { labContext, load } from '@/lib/model-lab/context'
import { catalogueView, pickedSets, vesconteSets } from '@/lib/model-lab/feature-lab'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/features/sets', { title: 'Feature sets' })
}
export const dynamic = 'force-dynamic'

type Search = Record<string, string | string[] | undefined>

/**
 * Feature sets (round-3 FeaturesSets): the sets table, set A with its versions, and A compared
 * with B. Today a run takes whole families, so each available family with features is one
 * Vesconte set (N-decisions §6); members, sizes and families are served. Your own sets, versions,
 * alikeness and links are not: "New set", "Edit" and "Duplicate" stay visible and disabled, and
 * the rest is "Being built" in place.
 */
export default async function FeatureSetsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams
  const { source, viewer } = await labContext()
  const [caps, statsRead] = await Promise.all([load(() => source.capabilities()), load(() => source.featureBoard({ over: null, against: null }))])
  const frame = { title: LAB_NAV.features, path: { steps: [{ label: LAB_NAV.features }] }, actions: <NewSetButton />, tabs: <FeatureLabTabs active="sets" /> }
  if (!caps.ok) {
    return (
      <PageFrame {...frame}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }
  const stats = statsRead.ok ? statsRead.data : null
  const view = catalogueView(caps.data)
  const sets = vesconteSets(view)
  const held = groupHues(sets)
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 64) : ''
  const needle = q.toLowerCase()
  // Search sets: by name or by a member's column name.
  const shown = needle ? sets.filter((s) => s.id.toLowerCase().includes(needle) || s.features.some((f) => f.id.toLowerCase().includes(needle))) : sets
  const [a, b] = pickedSets(sets, typeof params.a === 'string' ? params.a : null, typeof params.b === 'string' ? params.b : null)

  return (
    <PageFrame {...frame}>
      {sets.length === 0 || !a ? (
        <StatePrompt id="lab.features.sets.unpublished" actions={(c) => <Link href={labHref.features()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
      ) : (
        <div className="space-y-4">
          <SetsTable sets={shown} all={sets.length} q={q} stats={stats} a={a.id} b={b?.id ?? ''} held={held} viewer={viewer} />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,420fr)_minmax(0,876fr)]">
            <SetPanel set={a} stat={stats?.sets[a.id] ?? null} cut={stats?.lookAlike.cut ?? null} held={held} />
            {b ? (
              <ComparePanel a={a} b={b} stats={stats} held={held} swapHref={`${labHref.featureSets()}?a=${encodeURIComponent(b.id)}&b=${encodeURIComponent(a.id)}`} />
            ) : null}
          </div>
        </div>
      )}
    </PageFrame>
  )
}
