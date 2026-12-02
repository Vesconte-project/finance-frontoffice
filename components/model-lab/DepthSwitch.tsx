'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { setPreferenceCookie } from '@/lib/model-lab/cookies'
import type { Depth } from '@/lib/model-lab/params'

const STANDARD_DEPTHS = ['guided', 'advanced'] as const
const ADMIN_DEPTHS = [...STANDARD_DEPTHS, 'lab'] as const
const DEPTH_DETAILS: Record<Depth, { label: string; title: string }> = {
  guided: { label: 'Guided', title: 'The sentence and the essentials' },
  advanced: { label: 'Advanced', title: 'Every rule and trading assumption' },
  // "Full", not "Lab": the section is the Model Lab (IA 2.4). The cookie value stays `lab`.
  lab: { label: 'Full', title: 'The full engine, for admins' },
}

export default function DepthSwitch({ depth, lab }: { depth: Depth; lab: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()

  function choose(next: Depth) {
    if (next === depth) return
    setPreferenceCookie('model_lab_depth', next)
    start(() => router.refresh())
  }

  const options = lab ? ADMIN_DEPTHS : STANDARD_DEPTHS
  return (
    <>
      {/* Phones: a native select, so the Lab bar stays one row (critic F1, 2026-12-02). */}
      <label className="sm:hidden">
        <span className="sr-only">How much detail</span>
        <select
          value={depth}
          onChange={(e) => choose(e.target.value as Depth)}
          className="h-9 min-w-[7.5rem] rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 text-label-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        >
          {options.map((d) => <option key={d} value={d}>{DEPTH_DETAILS[d].label}</option>)}
        </select>
      </label>
      <div className="hidden sm:block">
        <SegmentedControl options={options} optionDetails={DEPTH_DETAILS} value={depth} onChange={choose} ariaLabel="How much detail" className={pending ? 'opacity-70' : undefined} />
      </div>
    </>
  )
}
