'use client'

import { useLayoutEffect, type ReactNode } from 'react'
import { redirect, useSelectedLayoutSegment } from 'next/navigation'
import { setJumpState } from '@/components/arrival/jump-trail'
import type { PageKind } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'

/**
 * Funds and companies share an address, and each has tabs the other does not. A company's tab asked
 * of a fund ("/stocks/SPY/valuation") opens the fund's own page, and what the site offers of a
 * company's tabs (the assistant) has nothing to offer here.
 *
 * Usage, in the ticker layout: `<OwnTabs kind="fund" page={page}>{children}</OwnTabs>`
 */
export default function OwnTabs({ kind, page, children }: { kind: PageKind; page: string; children: ReactNode }) {
  const segment = useSelectedLayoutSegment()
  useLayoutEffect(() => {
    setJumpState({ ownTabs: true })
    return () => setJumpState({ ownTabs: false })
  }, [])
  if (segment !== null && !INSTRUMENT_KINDS[kind].tabs.some(({ key }) => key === segment)) redirect(page)
  return children
}
