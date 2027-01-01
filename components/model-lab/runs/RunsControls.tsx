'use client'

import { useRouter } from 'next/navigation'
import { useId, useTransition } from 'react'
import { BareSelect } from '@/components/ui/Select'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'

/*
 * The Runs index's two single-choice controls, as client islands over the address: each
 * choice is a new address (`lib/model-lab/runs-view.ts`), so the page stays server-rendered
 * and the back button works.
 */

export type ChoiceOption = Readonly<{ value: string; label: string; href: string }>

/**
 * The job switcher: a segmented control while five jobs or fewer have runs, a select for
 * more (`jobChoices`). Each option is the job's name and its served count.
 */
export function JobSwitch({ options, value, control }: { options: readonly ChoiceOption[]; value: string; control: 'segments' | 'select' }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const id = useId()
  const go = (next: string) => {
    const option = options.find((o) => o.value === next)
    if (option && next !== value) start(() => router.push(option.href))
  }
  if (control === 'select') {
    return (
      <span className={cn('inline-flex items-center gap-2', pending && 'opacity-70')} data-job-switch="select">
        <label htmlFor={id} className="text-caption text-content-muted">Job</label>
        <BareSelect
          id={id}
          value={value}
          onChange={(e) => go(e.target.value)}
          className="h-9 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 text-body-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        >
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </BareSelect>
      </span>
    )
  }
  const details = Object.fromEntries(options.map((o) => [o.value, { label: o.label }]))
  return (
    <span className={cn('-mx-1 inline-flex min-w-0 max-w-full overflow-x-auto px-1 py-1 [scrollbar-width:none]', pending && 'opacity-70')} data-job-switch="segments">
      <SegmentedControl options={options.map((o) => o.value)} optionDetails={details} value={value} onChange={go} ariaLabel="Job" analyticsId="model_lab_runs_job" />
    </span>
  )
}

/** Kept: All, Kept, Not kept. */
export function KeptSwitch({ options, value }: { options: readonly ChoiceOption[]; value: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const details = Object.fromEntries(options.map((o) => [o.value, { label: o.label }]))
  return (
    <span className={cn('inline-flex', pending && 'opacity-70')}>
      <SegmentedControl
        options={options.map((o) => o.value)}
        optionDetails={details}
        value={value}
        onChange={(next) => {
          const option = options.find((o) => o.value === next)
          if (option && next !== value) start(() => router.push(option.href))
        }}
        ariaLabel="Kept"
        analyticsId="model_lab_runs_kept"
      />
    </span>
  )
}

/** A segmented choice over the address (Group by: Thesis, None). */
export function LinkSwitch({ options, value, label, analyticsId }: { options: readonly ChoiceOption[]; value: string; label: string; analyticsId: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const details = Object.fromEntries(options.map((o) => [o.value, { label: o.label }]))
  return (
    <span className={cn('inline-flex', pending && 'opacity-70')}>
      <SegmentedControl
        options={options.map((o) => o.value)}
        optionDetails={details}
        value={value}
        onChange={(next) => {
          const option = options.find((o) => o.value === next)
          if (option && next !== value) start(() => router.push(option.href))
        }}
        ariaLabel={label}
        analyticsId={analyticsId}
      />
    </span>
  )
}
