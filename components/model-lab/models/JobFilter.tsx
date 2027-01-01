'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import { useAskedParams } from '@/hooks/useAskedParams'
import { ALL_JOBS } from '@/lib/model-lab/model-groups'

/**
 * The Models page's job filter: one choice among "All jobs" and the jobs that have models.
 * It sets `?job=` and the server renders the groups; the page draws it only with two
 * choices or more (FV-29).
 */
/** A phone's narrower words for the same choices (the full name stays each option's title). */
const SHORT: Readonly<Record<string, string>> = { [ALL_JOBS]: 'All', beat: 'Beat', rise: 'Go up', barrier: 'Gain first' }

export default function JobFilter({ choices, value }: { choices: readonly Readonly<{ value: string; label: string }>[]; value: string }) {
  const [chosen, ask] = useAskedParams(), asked = chosen('job')
  const control = (short: boolean) => (
    <SegmentedControl
      options={choices.map((c) => c.value)}
      optionDetails={Object.fromEntries(choices.map((c) => [c.value, short ? { label: SHORT[c.value] ?? c.label, title: c.label } : { label: c.label }]))}
      value={asked === undefined ? value : asked ?? ALL_JOBS}
      onChange={(next) => ask({ job: next === ALL_JOBS ? null : next })}
      ariaLabel="Job"
      analyticsId="model-lab-models-job"
    />
  )
  // Below the sm width the full names do not fit beside each other at 320 px: the short words do.
  return (
    <>
      <span className="max-sm:hidden">{control(false)}</span>
      <span className="sm:hidden">{control(true)}</span>
    </>
  )
}
