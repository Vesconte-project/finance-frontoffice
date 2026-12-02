'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { setPreferenceCookie } from '@/lib/model-lab/cookies'
import type { Depth } from '@/lib/model-lab/params'
import { cn } from '@/lib/utils'

const STANDARD_DEPTHS = ['guided', 'advanced'] as const
const ADMIN_DEPTHS = [...STANDARD_DEPTHS, 'lab'] as const
const DEPTH_DETAILS: Record<Depth, { label: string; title: string }> = {
  guided: { label: 'Guided', title: 'The sentence and the essentials' },
  advanced: { label: 'Advanced', title: 'Every rule and trading assumption' },
  // "Full", not "Lab": the section is the Model Lab (IA 2.4). The cookie value stays `lab`.
  lab: { label: 'Full', title: 'The full engine, for admins' },
}

/**
 * How much detail a block shows, in the header of the block it changes (FV-29): a
 * run's outcome, the composer's settings, and for admins how a panel was calculated.
 * The choice is remembered per reader in the `model_lab_depth` cookie, so every
 * block that reads it follows. Two or three short segments fit a 320 px header, so
 * phones get the same control.
 */
export default function DepthSwitch({ depth, lab, className }: { depth: Depth; lab: boolean; className?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()

  function choose(next: Depth) {
    if (next === depth) return
    setPreferenceCookie('model_lab_depth', next)
    start(() => router.refresh())
  }

  const options = lab ? ADMIN_DEPTHS : STANDARD_DEPTHS
  return (
    <div className={cn('flex items-center gap-2', className)} data-detail-switch="">
      {/* Three segments and the word do not fit a 320 px card: below 360 px the word goes; the group keeps its name. */}
      <span aria-hidden="true" className={cn('text-caption text-content-muted', lab && 'max-[359px]:hidden')}>Detail</span>
      <SegmentedControl
        options={options}
        optionDetails={DEPTH_DETAILS}
        value={depth}
        onChange={choose}
        ariaLabel="Detail"
        analyticsId="model-lab-detail"
        className={pending ? 'opacity-70' : undefined}
      />
    </div>
  )
}
