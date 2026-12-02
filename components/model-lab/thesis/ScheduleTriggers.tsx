'use client'

import { useRef, useState } from 'react'
import { labFetch } from '@/lib/model-lab/client'
import type { WatchSettings } from '@/lib/model-lab/contract'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { Section } from '../ui'
import RetryDialog from './RetryDialog'

const RETEST: readonly WatchSettings['retest'][] = ['weekly', 'monthly', 'quarterly', 'off']
const RETEST_LABELS = { weekly: { label: 'Weekly' }, monthly: { label: 'Monthly' }, quarterly: { label: 'Quarterly' }, off: { label: 'Off' } } as const

type Toggle = keyof Pick<WatchSettings, 'alertOnWeaker' | 'alertOnBetter' | 'email' | 'inApp'>
const WHEN: readonly (readonly [Toggle, string])[] = [['alertOnWeaker', 'Fewer checks hold'], ['alertOnBetter', 'More checks hold']]
const WHERE: readonly (readonly [Toggle, string])[] = [['email', 'Email'], ['inApp', 'In Alerts']]

/**
 * How often the thesis is re-tested and what raises an alert (IA 2.5). Shown only when
 * the platform serves the settings: today `watch` is null and `PATCH /watch` is not
 * served, so the thesis page leaves this block out. The history of re-tests comes back
 * as one row per named check once the check contract exists.
 */
export default function ScheduleTriggers({ thesisId, initial }: { thesisId: string; initial: WatchSettings }) {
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
    <div id="schedule" className="scroll-mt-24">
      <Section title="Schedule and triggers">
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
