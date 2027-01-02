'use client'

import { useId } from 'react'
import { BareSelect } from '@/components/ui/Select'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { useAddedChoice } from '@/hooks/useAddedChoice'
import { cn } from '@/lib/utils'

/*
 * The Runs index's two single-choice controls, as client islands over the address: each
 * choice is a new address (`lib/model-lab/runs-view.ts`), so the page stays server-rendered
 * and the back button works. One made while another is on its way is added to it, and shows at once.
 */

export type ChoiceOption = Readonly<{ value: string; label: string; href: string }>

function useRunsChoice(name: 'job' | 'kept' | 'group', options: readonly ChoiceOption[], value: string, from: string): { shown: string; pending: boolean; choose: (next: string) => void } {
  const [wanted, add] = useAddedChoice(from)
  const asked = wanted === null ? null : new URL(wanted).searchParams.get(name)
  const shown = wanted === null ? value : options.find(({ href }) => new URL(href, wanted).searchParams.get(name) === asked)?.value ?? value
  return {
    shown,
    pending: shown !== value,
    choose: (next) => {
      const option = options.find((o) => o.value === next)
      if (option && next !== shown) add(name, option.href, 'top')
    },
  }
}

/**
 * The job switcher: a segmented control while five jobs or fewer have runs, a select for
 * more (`jobChoices`). Each option is the job's name and its served count.
 */
export function JobSwitch({ options, value, from, control }: { options: readonly ChoiceOption[]; value: string; /** The address the options were made from. */ from: string; control: 'segments' | 'select' }) {
  const { shown, pending, choose } = useRunsChoice('job', options, value, from)
  const id = useId()
  if (control === 'select') {
    return (
      <span className={cn('inline-flex items-center gap-2', pending && 'opacity-70')} data-job-switch="select">
        <label htmlFor={id} className="text-caption text-content-muted">Job</label>
        <BareSelect
          id={id}
          value={shown}
          onChange={(e) => choose(e.target.value)}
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
      <SegmentedControl options={options.map((o) => o.value)} optionDetails={details} value={shown} onChange={choose} ariaLabel="Job" analyticsId="model_lab_runs_job" />
    </span>
  )
}

/** Kept: All, Kept, Not kept. */
export function KeptSwitch({ options, value, from }: { options: readonly ChoiceOption[]; value: string; from: string }) {
  const { shown, pending, choose } = useRunsChoice('kept', options, value, from)
  const details = Object.fromEntries(options.map((o) => [o.value, { label: o.label }]))
  return (
    <span className={cn('inline-flex', pending && 'opacity-70')}>
      <SegmentedControl
        options={options.map((o) => o.value)}
        optionDetails={details}
        value={shown}
        onChange={choose}
        ariaLabel="Kept"
        analyticsId="model_lab_runs_kept"
      />
    </span>
  )
}

/** Group by: Thesis, None. */
export function GroupSwitch({ options, value, from }: { options: readonly ChoiceOption[]; value: string; from: string }) {
  const { shown, pending, choose } = useRunsChoice('group', options, value, from)
  const details = Object.fromEntries(options.map((o) => [o.value, { label: o.label }]))
  return (
    <span className={cn('inline-flex', pending && 'opacity-70')}>
      <SegmentedControl
        options={options.map((o) => o.value)}
        optionDetails={details}
        value={shown}
        onChange={choose}
        ariaLabel="Group by"
        analyticsId="model_lab_runs_group"
      />
    </span>
  )
}
