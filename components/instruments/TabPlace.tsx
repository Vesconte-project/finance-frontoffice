'use client'

import type { ReactNode } from 'react'
import TabFailed from '@/components/instruments/TabFailed'
import { answers, changed, heard } from '@/components/instruments/early-input'

/**
 * The place of a tab under the band: what fails in it stays in it, and what the reader does in it before its code is
 * here is not lost (`early-input.ts`). Usage: through `InstrumentFrame`.
 */
export default function TabPlace({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className} data-arrival-part="content" data-tab-place="" onClickCapture={heard} onKeyDownCapture={heard} onChangeCapture={changed} onAuxClickCapture={answers}><TabFailed>{children}</TabFailed></div>
}
