'use client'

import { Minus, Plus } from 'lucide-react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { PanelBelow, PanelRule } from '@/lib/model-lab/contract'
import { RULE_HINT, RULE_NAME } from '@/lib/model-lab/conditions'
import { cn } from '@/lib/utils'
import { NeededMark } from '../alerts/marks'

const RULES: readonly PanelRule[] = ['agree', 'spec', 'blend']
const RULE_OPTIONS = { agree: { label: RULE_NAME.agree }, spec: { label: RULE_NAME.spec }, blend: { label: RULE_NAME.blend } } as const
const BELOW: readonly PanelBelow[] = ['flat', 'half']
const BELOW_OPTIONS = { flat: { label: 'No position' }, half: { label: 'Half position' } } as const

/** A whole number between bounds, changed one step at a time with 44 px buttons. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  unit,
  children,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (next: number) => void
  /** Words after the number, singular and plural: ['day', 'days']. */
  unit?: readonly [string, string]
  /** Drawn between the buttons in place of the number (the rule's slots). */
  children?: React.ReactNode
}) {
  const button = 'inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[var(--line)] bg-[var(--surface)] text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="min-w-[9rem] text-body-sm text-content-primary">{label}</span>
      <span className="inline-flex items-center gap-2">
        <button type="button" className={button} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label}: one fewer`}>
          <Minus aria-hidden="true" className="h-4 w-4" />
        </button>
        <output aria-live="polite" className="inline-flex min-w-[4.5rem] items-center justify-center gap-1 font-mono text-sm tabular-nums text-content-primary">
          {children ?? (
            <>
              {value}
              {unit ? <span className="font-sans text-content-muted">{value === 1 ? unit[0] : unit[1]}</span> : null}
            </>
          )}
        </output>
        <button type="button" className={button} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label}: one more`}>
          <Plus aria-hidden="true" className="h-4 w-4" />
        </button>
      </span>
    </div>
  )
}

type RuleEditorProps = {
  /** How many models the panel combines. */
  of: number
  rule: PanelRule
  needed: number
  onRule: (rule: PanelRule) => void
  onNeeded: (needed: number) => void
  /** The Models and rule tab also sets the hold and what happens below the line. */
  hold?: { days: number; onChange: (days: number) => void }
  below?: { value: PanelBelow; onChange: (value: PanelBelow) => void }
  className?: string
}

/** How the panel's models combine: the rule, the agreement it needs, and on the tab its hold and below-the-line. */
export default function RuleEditor({ of, rule, needed, onRule, onNeeded, hold, below, className }: RuleEditorProps) {
  const max = Math.max(1, of)
  const shown = Math.min(Math.max(1, needed), max)
  return (
    <div className={cn('space-y-4', className)}>
      <div className="space-y-2">
        <SegmentedControl options={RULES} optionDetails={RULE_OPTIONS} value={rule} onChange={onRule} ariaLabel="How the models combine" analyticsId="model-lab-panel-rule" />
        <p className="text-body-sm text-content-muted">{RULE_HINT[rule]}</p>
      </div>
      {rule === 'agree' ? (
        <Stepper label="Agreement needed" value={shown} min={1} max={max} onChange={onNeeded}>
          {of > 0 ? <NeededMark needed={shown} of={of} /> : <span className="text-content-muted">{shown}</span>}
        </Stepper>
      ) : null}
      {hold ? <Stepper label="Hold a flag at least" value={hold.days} min={1} max={20} onChange={hold.onChange} unit={['day', 'days']} /> : null}
      {below ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="min-w-[9rem] text-body-sm text-content-primary">Below the line</span>
          <SegmentedControl options={BELOW} optionDetails={BELOW_OPTIONS} value={below.value} onChange={below.onChange} ariaLabel="Below the line" analyticsId="model-lab-panel-below" />
        </div>
      ) : null}
    </div>
  )
}
