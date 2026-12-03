import type { Lineage } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import DepthSwitch from '../DepthSwitch'
import { Section } from '../ui'

/**
 * How the thesis was calculated (admins): a block at the foot of the page, no longer a
 * tab. The page has one detail switch: the latest run's when it has one, and then this
 * block shows only at Full; otherwise the switch sits in this block's header (FV-29).
 * At Full with no lineage served, the missing-value mark takes its place.
 */
export default function LineageBlock({ lineage, depth, ownSwitch }: { lineage: Lineage | null; depth: Depth; /** False when the page already shows the detail switch: one switch per page. */ ownSwitch: boolean }) {
  // With the switch elsewhere on the page, the block appears only at Full, where it has something to show.
  if (!ownSwitch && depth !== 'lab') return null
  return (
    <section aria-labelledby="lineage-heading" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 id="lineage-heading" className="text-section-title text-content-primary">How it was calculated</h2>
      {ownSwitch ? <DepthSwitch depth={depth} lab /> : null}
    </div>
    {depth !== 'lab' ? <p className="text-caption text-content-muted" data-full-only="">Details show at Full.</p> : !lineage ? <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="How it was calculated" /> : (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Provenance">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-body-sm">
          <dt className="text-content-muted">Config hash</dt><dd className="font-mono break-all">{lineage.configHash}</dd>
          <dt className="text-content-muted">Execution hash</dt><dd className="font-mono break-all">{lineage.executionHash}</dd>
          <dt className="text-content-muted">Code</dt><dd className="font-mono break-all">{lineage.codeSha}</dd>
          <dt className="text-content-muted">Data snapshot</dt><dd className="font-mono break-all">{lineage.dataSnapshot}</dd>
        </dl>
        <ol className="mt-5 space-y-3 border-t border-[var(--line)] pt-4">
          {lineage.stages.map((s, i) => (
            <li key={s.stage} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-[var(--line-strong)] font-mono text-caption">{i + 1}</span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body-sm font-medium text-content-primary">{s.stage}</span>
                  <span className="rounded border border-[var(--line)] px-1.5 text-caption text-content-muted">{s.owner}</span>
                  {s.reused ? <span className="text-caption text-content-muted">Reused</span> : null}
                </div>
                <div className="break-all font-mono text-caption text-content-muted">{s.id}</div>
                <div className="text-body-sm text-content-muted">{s.detail}</div>
              </div>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Manifest" aside="As sent to the engine">
        <pre className="max-h-[32rem] overflow-auto rounded-md bg-[var(--surface-soft)] p-4 font-mono text-[12px] leading-relaxed text-content-primary">{JSON.stringify(lineage.manifest, null, 2)}</pre>
      </Section>
    </div>
    )}
    </section>
  )
}
