'use client'

import { useRef, useState } from 'react'
import { labFetch } from '@/lib/model-lab/client'
import type { HistoryPoint, WatchSettings } from '@/lib/model-lab/contract'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { Section } from '../ui'
import RetryDialog from './RetryDialog'

/**
 * Checks that held at each re-test: one column per re-test, one dot per check,
 * filled from the bottom for each check that held. Counts by position, like the
 * alerts' count dots, so a fall or a rise reads without a line or a colour.
 */
function HistoryDots({ history, total }: { history: readonly HistoryPoint[]; total: number }) {
  const last = history.length - 1
  return (
    <figure>
      <div
        role="img"
        className="grid items-end gap-x-1"
        style={{ gridTemplateColumns: `repeat(${Math.max(history.length, 1)}, minmax(1.75rem, 4.5rem))` }}
        aria-label={`Checks that held at each re-test, out of ${total}: ${history.map((h) => `${h.label} ${h.holding}`).join(', ')}`}
      >
        {history.map((h, i) => {
          const was = i > 0 ? history[i - 1].holding : null
          return (
            <div key={`${h.label}-${i}`} className="flex flex-col items-center gap-1.5" aria-hidden="true" data-retest="">
              <span className="font-mono text-[12px] tabular-nums text-content-primary">
                {h.holding}
                {was !== null && was !== h.holding ? <span className="sr-only">, was {was}</span> : null}
              </span>
              <span className="flex flex-col-reverse gap-1">
                {Array.from({ length: total }, (_, k) => (
                  <i
                    key={k}
                    className={k < h.holding ? 'block h-3.5 w-3.5 rounded-full bg-[var(--text)]' : 'block h-3.5 w-3.5 rounded-full border border-[var(--line-strong)]'}
                  />
                ))}
              </span>
              <span className={i === last ? 'text-caption font-medium text-content-primary' : 'text-caption text-content-muted'}>{h.label}</span>
            </div>
          )
        })}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-2.5 w-2.5 rounded-full bg-[var(--text)]" />Held</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-2.5 w-2.5 rounded-full border border-[var(--line-strong)]" />Did not hold</span>
        <span>{history.length} {history.length === 1 ? 're-test' : 're-tests'}</span>
      </figcaption>
    </figure>
  )
}

const RETEST: readonly WatchSettings['retest'][] = ['weekly', 'monthly', 'quarterly', 'off']
const RETEST_LABELS = { weekly: { label: 'Weekly' }, monthly: { label: 'Monthly' }, quarterly: { label: 'Quarterly' }, off: { label: 'Off' } } as const

type Toggle = keyof Pick<WatchSettings, 'alertOnWeaker' | 'alertOnBetter' | 'email' | 'inApp'>
const WHEN: readonly (readonly [Toggle, string])[] = [['alertOnWeaker', 'Fewer checks hold'], ['alertOnBetter', 'More checks hold']]
const WHERE: readonly (readonly [Toggle, string])[] = [['email', 'Email'], ['inApp', 'Model Lab alerts']]

export default function WatchingTab({ thesisId, history, total, initial }: { thesisId: string; history: readonly HistoryPoint[]; total: number; initial: WatchSettings }) {
  const [watch, setWatch] = useState(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [failed, setFailed] = useState<WatchSettings | null>(null)
  const actedRef = useRef<HTMLElement | null>(null)

  async function save(next: WatchSettings) {
    // The control the reader used; a retry from the dialog keeps the first one.
    const active = document.activeElement
    if (active instanceof HTMLElement && !active.closest('dialog')) actedRef.current = active
    const previous = watch
    setWatch(next)
    setState('saving')
    try {
      setWatch(await labFetch<WatchSettings>(`theses/${thesisId}/watch`, { method: 'PATCH', body: next }))
      setState('saved')
    } catch {
      setWatch(previous)
      setState('idle')
      setFailed(next)
    }
  }

  const box = (key: Toggle, label: string) => (
    <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" checked={watch[key]} onChange={(e) => void save({ ...watch, [key]: e.target.checked })} className="h-4 w-4 cursor-pointer accent-[var(--accent)]" />
      <span className="text-body-sm text-content-primary">{label}</span>
    </label>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <Section title="Checks held at each re-test" aside={`Out of ${total}`}>
        <div className="overflow-x-auto pb-1">
          <HistoryDots history={history} total={total} />
        </div>
      </Section>
      <Section title="Watching">
        <div className="space-y-5">
          <div className="space-y-2">
            <p id="retest-label" className="text-body-sm font-medium text-content-primary">Re-test</p>
            <SegmentedControl options={RETEST} optionDetails={RETEST_LABELS} value={watch.retest} onChange={(next) => void save({ ...watch, retest: next })} ariaLabel="Re-test" analyticsId="model-lab-watch-retest" fill />
          </div>
          <fieldset className="space-y-0.5">
            <legend className="mb-1 text-body-sm font-medium text-content-primary">Alert me when</legend>
            {WHEN.map(([key, label]) => box(key, label))}
          </fieldset>
          <fieldset className="space-y-0.5">
            <legend className="mb-1 text-body-sm font-medium text-content-primary">Send to</legend>
            {WHERE.map(([key, label]) => box(key, label))}
          </fieldset>
          <p className="min-h-5 text-caption text-content-muted" role="status" aria-live="polite">{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : ''}</p>
        </div>
      </Section>
      <RetryDialog
        open={failed !== null}
        state="lab.thesis.watch-failed"
        onClose={() => setFailed(null)}
        onRetry={() => { if (failed) void save(failed) }}
        returnFocusRef={actedRef}
      />
    </div>
  )
}
