'use client'

import { useState, type ReactNode } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'

const PARTS = ['runs', 'kept'] as const
type Part = (typeof PARTS)[number]
const LABEL: Readonly<Record<Part, { label: string }>> = { runs: { label: 'Recent runs' }, kept: { label: 'Kept models' } }

/**
 * The home's two rail lists. From 640 px both show (side by side, or stacked in the rail). On a
 * phone one shows at a time, chosen with the site's segmented control, so the page keeps its
 * length (FV-35) without dropping either list: the other is one tap away, in place.
 */
export default function RailSwitch({ runs, kept }: { runs: ReactNode; kept: ReactNode }) {
  const [part, setPart] = useState<Part>('runs')
  return (
    <>
      <div className="order-1 sm:hidden" data-rail-switch="">
        <SegmentedControl options={PARTS} optionDetails={LABEL} value={part} onChange={setPart} ariaLabel="Recent runs or kept models" analyticsId="model-lab-home-rail" fill />
      </div>
      <div className={cn('order-2 xl:order-1', part !== 'kept' && 'max-sm:hidden')} data-rail-part="kept">{kept}</div>
      <div className={cn('order-1 xl:order-2', part !== 'runs' && 'max-sm:hidden')} data-rail-part="runs">{runs}</div>
    </>
  )
}
