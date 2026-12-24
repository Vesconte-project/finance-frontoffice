'use client'

import type { ReactNode } from 'react'
import { redirect, useSelectedLayoutSegment } from 'next/navigation'
import type { PageKind } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'

/**
 * Funds and companies share an address, and each has tabs the other does not. A company's tab asked
 * of a fund ("/stocks/QAWLD/valuation") opens the fund's own page.
 *
 * Usage, in the ticker layout: `<OwnTabs kind="fund" page={page}>{children}</OwnTabs>`
 */
export default function OwnTabs({ kind, page, children }: { kind: PageKind; page: string; children: ReactNode }) {
  const segment = useSelectedLayoutSegment()
  if (segment !== null && !INSTRUMENT_KINDS[kind].tabs.some(({ key }) => key === segment)) redirect(page)
  return children
}
