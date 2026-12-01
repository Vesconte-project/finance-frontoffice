import type { PipelineView } from '@/lib/model-lab/contract'
import { Note, Tag } from './ui'
import styles from './panel/panel.module.css'

/** The stages a run goes through, who owns each and what ids it left behind, on a numbered rail. */
export default function PipelineSteps({ view }: { view: PipelineView }) {
  const reused = view.steps.filter((s) => s.reused).length
  return (
    <section aria-labelledby="pipeline-title" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="pipeline-title" className="text-section-title text-content-primary">{view.title}</h2>
        <p className="text-caption text-content-muted"><span className="font-mono tabular-nums text-content-primary">{view.steps.length}</span> stages · <span className="font-mono tabular-nums text-content-primary">{reused}</span> reused</p>
      </div>
      <ol className={styles.rail}>
        {view.steps.map((s, i) => (
          // Numbered by the order served: `index` has no stated base, and the panel's starts at 1.
          <li key={s.index} className={styles.step} data-reused={s.reused ? '' : undefined}>
            <span className={styles.stepIndex} aria-hidden="true">{i + 1}</span>
            <div className="min-w-0 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-card-title text-content-primary"><span className="sr-only">Stage {i + 1}: </span>{s.title}</h3>
                <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-content-muted">
                  <span>{s.owner}</span>
                  {s.reused ? <Tag className="h-5 font-sans">Reused</Tag> : null}
                  {s.cost !== null ? <span className="text-content-primary">Cost {s.cost.toFixed(1)}</span> : null}
                </p>
              </div>
              {s.lines.length ? <ul className="mt-1.5 space-y-1">{s.lines.map((l) => <li key={l} className="text-body-sm text-content-muted">{l}</li>)}</ul> : null}
              {s.members ? (
                <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                  {s.members.map((m) => (
                    <li key={m.id} className="text-caption text-content-muted">
                      <span className="text-content-primary">{m.name}</span> · {m.how}{m.note ? ` · ${m.note}` : ''} · <span className="font-mono">{m.id}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-2 break-all font-mono text-[11px] text-content-muted">{s.ids}</p>
            </div>
          </li>
        ))}
      </ol>
      {view.note ? <Note>{view.note}</Note> : null}
    </section>
  )
}
