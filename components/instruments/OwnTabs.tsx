'use client'

import { useLayoutEffect, type ReactNode } from 'react'
import { redirect, useSelectedLayoutSegment } from 'next/navigation'
import { setJumpState } from '@/components/arrival/jump-trail'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'

/**
 * Funds and companies share an address, and each has tabs the other does not. A tab of one asked of the other
 * ("/stocks/SPY/valuation") opens the page itself: decided in the layout, before the page begins to arrive, so that it is a
 * real redirect. What the site offers of a company's tabs (the assistant) has nothing to offer on a fund.
 *
 * Usage: through `instrumentLayout`, for a place that two kinds share.
 */
export default function OwnTabs({ kind, slug, children }: { kind: InstrumentKind; slug: string; children: ReactNode }) {
  const segment = useSelectedLayoutSegment(), ownTabs = kind !== 'company', { tabs, moved = {} } = INSTRUMENT_KINDS[kind]
  useLayoutEffect(() => {
    if (!ownTabs) return
    setJumpState({ ownTabs: true })
    return () => setJumpState({ ownTabs: false })
  }, [ownTabs])
  if (segment !== null && !tabs.some(({ key }) => key === segment) && !Object.hasOwn(moved, segment)) redirect(instrumentHref(kind, slug))
  return children
}
