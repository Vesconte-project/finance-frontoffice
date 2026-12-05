'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { ALL_JOBS } from '@/lib/model-lab/model-groups'

/**
 * The Models page's job filter: one choice among "All jobs" and the jobs that have models.
 * It sets `?job=` and the server renders the groups; the page draws it only with two
 * choices or more (FV-29).
 */
/** A phone's narrower words for the same choices (the full name stays each option's title). */
const SHORT: Readonly<Record<string, string>> = { [ALL_JOBS]: 'All', beat: 'Beat', rise: 'Go up', barrier: 'Gain first' }

export default function JobFilter({ choices, value }: { choices: readonly Readonly<{ value: string; label: string }>[]; value: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const onChange = (next: string) => {
    // The search stays as typed.
    const query = new URLSearchParams(params.toString())
    if (next === ALL_JOBS) query.delete('job')
    else query.set('job', next)
    const text = query.toString()
    router.replace(text ? `/lab/models?${text}` : '/lab/models', { scroll: false })
  }
  const control = (short: boolean) => (
    <SegmentedControl
      options={choices.map((c) => c.value)}
      optionDetails={Object.fromEntries(choices.map((c) => [c.value, short ? { label: SHORT[c.value] ?? c.label, title: c.label } : { label: c.label }]))}
      value={value}
      onChange={onChange}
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
