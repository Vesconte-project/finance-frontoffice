'use client'

import { useId, useState } from 'react'
import { TEXT_BUTTON } from '@/components/model-lab/composer/ReviewFold'
import { FindingList } from '@/components/model-lab/composer/TestQuote'
import type { PreflightFinding } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'

/** Review of a prepared test: what the platform says is worth a look, above Run at every width. On a phone Details opens each reason. */
export default function ReviewWarnings({ findings, onFix }: { findings: readonly PreflightFinding[]; onFix: (key: string) => void }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  if (findings.length === 0) return null
  return (
    <div className="space-y-2" data-review-warnings="">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-label-sm font-medium text-content-primary">Worth a look</h3>
        <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((was) => !was)} className={cn(TEXT_BUTTON, 'md:hidden')}>{open ? 'Hide details' : 'Details'}</button>
      </div>
      <div id={listId}>
        <FindingList findings={findings} onFix={onFix} fold={open ? undefined : 'max-md:hidden'} label="Worth a look" />
      </div>
    </div>
  )
}
