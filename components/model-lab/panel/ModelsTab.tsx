'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import type { PanelBelow, PanelRule, PanelSummary } from '@/lib/model-lab/contract'
import { labFetch } from '@/lib/model-lab/client'
import { Section } from '../ui'
import { ModelNumber, SkillHead, SkillRow, SkillScaleKey } from './PanelMarks'
import RetryDialog from './RetryDialog'
import RuleEditor from './RuleEditor'
import styles from './panel.module.css'

/** Which models the panel combines, where each is skilled, and the rule that combines them. */
export default function ModelsTab({ panel }: { panel: PanelSummary }) {
  const router = useRouter()
  const [rule, setRule] = useState<PanelRule>(panel.rule)
  const [needed, setNeeded] = useState(panel.agreementNeeded)
  const [below, setBelow] = useState<PanelBelow>(panel.below)
  const [hold, setHold] = useState(panel.holdDays)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const saveRef = useRef<HTMLButtonElement>(null)
  const n = panel.members.length
  const touch = () => setState((s) => (s === 'saving' ? s : 'idle'))

  async function save() {
    if (state === 'saving') return
    setState('saving')
    try {
      await labFetch<PanelSummary>(`panels/${panel.id}`, { method: 'PATCH', body: { rule, agreementNeeded: Math.min(needed, n), below, holdDays: hold } })
      setState('saved')
      router.refresh()
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="space-y-6">
      <Section level={3} title="Models in this panel" aside={`${n} models`}>
        <div className={cn('@container', styles.skillArea)}>
          <div className="mb-2 grid gap-x-5 gap-y-2 @3xl:grid-cols-[minmax(0,1fr)_27rem] @3xl:items-end">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
              Hit rate on days like this
              <SkillScaleKey />
            </p>
            <SkillHead />
          </div>
          <ol className="divide-y divide-[var(--line)]">
            {panel.members.map((m, i) => (
              <li key={m.id} className="grid gap-x-5 gap-y-2 py-3 @3xl:grid-cols-[minmax(0,1fr)_27rem] @3xl:items-center">
                <span className="flex min-w-0 items-start gap-3">
                  <ModelNumber n={i + 1} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-content-primary">{m.name}</span>
                    <span className="block font-mono text-[11px] text-content-muted">{m.how}</span>
                  </span>
                </span>
                <SkillRow skill={m.skill} />
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section level={3} title="The rule">
        <RuleEditor
          of={n}
          rule={rule}
          needed={Math.min(needed, n)}
          onRule={(next) => { setRule(next); touch() }}
          onNeeded={(next) => { setNeeded(next); touch() }}
          hold={{ days: hold, onChange: (next) => { setHold(next); touch() } }}
          below={{ value: below, onChange: (next) => { setBelow(next); touch() } }}
        />
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-4">
          <button ref={saveRef} type="button" onClick={save} aria-disabled={state === 'saving' || undefined} className={cn(buttonClass({ size: 'sm' }), state === 'saving' && 'opacity-60')}>
            {state === 'saving' ? 'Saving…' : 'Save rule'}
          </button>
          <span role="status" className="text-body-sm text-content-muted">{state === 'saved' ? 'Saved. The evidence now uses this rule.' : ''}</span>
          <span className="w-full text-caption text-content-muted">Saving re-runs the evidence on the same past data. Nothing is retrained.</span>
        </div>
      </Section>
      <RetryDialog open={state === 'failed'} id="lab.panels.save.failed" onClose={() => setState('idle')} onRetry={() => void save()} returnFocusRef={saveRef} />
    </div>
  )
}
