'use client'

import { useSyncExternalStore } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { amountText } from '@/lib/model-lab/composer-view'
import { PREVIEW_QUOTA, PREVIEW_QUOTE } from '@/lib/model-lab/run-preview'
import { cn } from '@/lib/utils'
import { AllowanceBar, FindingList, FindingStatus, PriceBars, WhatRuns } from './TestQuote'

const subscribe = () => () => {}

/** False in the server's HTML and while hydrating, true once in the browser. */
function useInBrowser() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

const noFix = () => {}

/**
 * The picture behind the composer's Pro prompt on Free: the run block as a Pro reader sees it,
 * drawn from the fixed made-up quote in `lib/model-lab/run-preview.ts`. It exists only once the
 * browser has hydrated, nothing is fetched for it, and the `overlay` surface draws it blurred,
 * hidden from assistive technology and inert; the prompt over it is what a reader reads.
 */
export default function RunPreview() {
  const inBrowser = useInBrowser()
  if (!inBrowser) return null

  return (
    <div className="space-y-5 border-t border-[var(--line)] pt-4 text-left" data-run-preview="">
      <WhatRuns quote={PREVIEW_QUOTE} reuse={false} />
      <PriceBars quote={PREVIEW_QUOTE} canAsk={false} />
      <div className="space-y-3 border-t border-[var(--line)] pt-4">
        <FindingStatus findings={PREVIEW_QUOTE.findings} />
        <FindingList findings={PREVIEW_QUOTE.findings} onFix={noFix} />
      </div>
      <div className="space-y-4 border-t border-[var(--line)] pt-4">
        <AllowanceBar quota={PREVIEW_QUOTA} total={PREVIEW_QUOTE.total} />
        <span className={cn(buttonClass({ size: 'md' }), 'w-full')}>Start run · {amountText(PREVIEW_QUOTE.total, PREVIEW_QUOTE.unit)}</span>
      </div>
    </div>
  )
}
