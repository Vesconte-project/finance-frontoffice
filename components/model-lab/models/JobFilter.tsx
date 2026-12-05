'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { ALL_JOBS } from '@/lib/model-lab/model-groups'

/**
 * The Models page's job filter: one choice among "All jobs" and the jobs that have models.
 * It sets `?job=` and the server renders the groups; the page draws it only with two
 * choices or more (FV-29).
 */
export default function JobFilter({ choices, value }: { choices: readonly Readonly<{ value: string; label: string }>[]; value: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const details = Object.fromEntries(choices.map((c) => [c.value, { label: c.label }]))
  return (
    <SegmentedControl
      options={choices.map((c) => c.value)}
      optionDetails={details}
      value={value}
      onChange={(next) => {
        // The search stays as typed.
        const query = new URLSearchParams(params.toString())
        if (next === ALL_JOBS) query.delete('job')
        else query.set('job', next)
        const text = query.toString()
        router.replace(text ? `/lab/models?${text}` : '/lab/models', { scroll: false })
      }}
      ariaLabel="Job"
      analyticsId="model-lab-models-job"
    />
  )
}
