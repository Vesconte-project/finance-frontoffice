import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { CapabilitiesFailure, FeatureLabTabs, GroupMark, ServedTag, groupHues } from '@/components/model-lab/features/FeatureLabParts'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { labContext, load } from '@/lib/model-lab/context'
import { catalogueView, vesconteSets } from '@/lib/model-lab/feature-lab'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'

export const metadata = { title: 'Feature sets' }
export const dynamic = 'force-dynamic'

/** Why a reader's own sets wait, whatever `choose_columns` says: there is no sets route to save one to. */
const OWN_SETS_REASON = 'Saving your own set is not in version one.'

/**
 * Feature sets (round-3 FeaturesSets, read-only in version one): the sets the composer offers
 * today. A run takes whole families, so each available family with features is one Vesconte set
 * (N-decisions §6). Sets of single features ("New set", save, share) wait, and say so.
 */
export default async function FeatureSetsPage() {
  const { source, viewer } = await labContext()
  const caps = await load(() => source.capabilities())
  if (!caps.ok) {
    return (
      <PageFrame title={LAB_NAV.features} path={{ steps: [{ label: LAB_NAV.features }] }} tabs={<FeatureLabTabs active="sets" />}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }
  const view = catalogueView(caps.data)
  const sets = vesconteSets(view)
  const held = groupHues(sets)
  const own = view.chooseColumns.state === 'available' ? { tag: 'Not yet' as const, reason: OWN_SETS_REASON } : null

  return (
    <PageFrame title={LAB_NAV.features} path={{ steps: [{ label: LAB_NAV.features }] }} tabs={<FeatureLabTabs active="sets" />}>
      <div className="space-y-5">
        {sets.length === 0 ? (
          <StatePrompt id="lab.features.sets.unpublished" actions={(c) => <Link href={labHref.features()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
        ) : (
          <section aria-labelledby="vesconte-sets" className="space-y-3">
            <h2 id="vesconte-sets" className="flex items-center justify-between gap-3 text-card-title text-content-primary">
              Vesconte sets
              <span className="font-mono text-xs tabular-nums text-content-muted">{sets.length}</span>
            </h2>
            <ul className="grid gap-3 md:grid-cols-3">
              {sets.map((s) => (
                <li key={s.id} className="flex min-w-0 flex-col gap-3 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4" data-feature-set={s.id}>
                  <div className="flex items-center justify-between gap-2 text-sm font-medium">
                    <GroupMark group={s} held={held} />
                    <span className="font-mono text-xs tabular-nums text-content-muted">{s.features.length}</span>
                  </div>
                  <ul className="flex flex-wrap gap-1.5" aria-label={`${s.id} features`}>
                    {s.features.map((f) => (
                      <li key={f.id}>
                        <Link href={labHref.feature(f.id)} className="inline-flex min-h-7 items-center rounded-md border border-[var(--line)] px-2 font-mono text-xs text-content-primary hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                          {f.id}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex items-center gap-2 text-xs text-content-muted">
                    In runs <ServedTag availability={s.availability} viewer={viewer} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-content-muted" data-sets-tags="">
          <div className="flex items-center gap-2">
            <dt>Your own sets</dt>
            <dd>{own ? <AvailTag tag={own.tag} reason={own.reason} /> : <ServedTag availability={view.chooseColumns} viewer={viewer} />}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt>Compare two sets</dt>
            <dd><AvailTag tag="Not yet" reason="Not in version one." /></dd>
          </div>
        </dl>
      </div>
    </PageFrame>
  )
}
