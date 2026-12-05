'use client'

import { useRouter } from 'next/navigation'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { ALL_JOBS } from '@/lib/model-lab/model-groups'

/**
 * The Models page's job filter: one choice among "All jobs" and the jobs that have models.
 * It sets `?job=` and the server renders the groups; the page draws it only with two
 * choices or more (FV-29).
 */
export default function JobFilter({ choices, value }: { choices: readonly Readonly<{ value: string; label: string }>[]; value: string }) {
  const router = useRouter()
  const details = Object.fromEntries(choices.map((c) => [c.value, { label: c.label }]))
  return (
    <SegmentedControl
      options={choices.map((c) => c.value)}
      optionDetails={details}
      value={value}
      onChange={(next) => router.replace(next === ALL_JOBS ? '/lab/models' : `/lab/models?job=${encodeURIComponent(next)}`, { scroll: false })}
      ariaLabel="Job"
      analyticsId="model-lab-models-job"
    />
  )
}
