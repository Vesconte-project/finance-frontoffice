'use client'

import { permanentRedirect, usePathname, useSearchParams } from 'next/navigation'
import { instrumentHref, readInstrumentPath } from '@/lib/instruments/href'
import type { InstrumentKind } from '@/lib/instruments/kinds'

/**
 * Leads an instrument asked for at the place of another kind to its own ("/stocks/SPY/holdings" to "/funds/SPY/holdings"), with its tab,
 * where the kind has it, and its query. Drawn by the layout in the place of the page, before anything is sent, so that it is a real redirect, and by
 * the page for a reader who moves between tabs, whose layout stays.
 *
 * Usage: through `InstrumentRoute`, when the source says `elsewhere`.
 */
export default function LivesAt({ kind, slug }: { kind: InstrumentKind; slug: string }): never {
  const tab = readInstrumentPath(usePathname())?.tab ?? undefined, query = useSearchParams().toString()
  permanentRedirect(`${instrumentHref(kind, slug, tab)}${query ? `?${query}` : ''}`)
}
