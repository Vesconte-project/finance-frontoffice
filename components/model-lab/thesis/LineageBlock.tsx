import type { Lineage } from '@/lib/model-lab/contract'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import Fold from '../results/Fold'
import { Section } from '../ui'

/**
 * How the thesis was calculated: a block at the foot of the page, for every reader, in one
 * reading (FV-38: no depth modes). The provenance and the stages stay in view; the manifest,
 * long and for experts, sits behind one fold. With no lineage served, the missing-value mark
 * takes its place with its reason.
 */
export default function LineageBlock({ lineage }: { lineage: Lineage | null }) {
  return (
    <section aria-labelledby="lineage-heading" className="space-y-3" data-lineage={lineage ? 'served' : 'missing'}>
      <h2 id="lineage-heading" className="text-section-title text-content-primary">How it was calculated</h2>
      {!lineage ? (
        <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="How it was calculated" />
      ) : (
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
            <Fold summary="Show the manifest" from="never">
              <pre className="max-h-[32rem] overflow-auto rounded-md bg-[var(--surface-soft)] p-4 font-mono text-[12px] leading-relaxed text-content-primary" data-manifest="">{JSON.stringify(lineage.manifest, null, 2)}</pre>
            </Fold>
          </Section>
        </div>
      )}
    </section>
  )
}
