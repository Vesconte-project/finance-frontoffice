import { cache } from 'react'
import { Regions } from '@/components/instruments/country/Regions'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import { REGIONS } from '@/lib/instruments/examples/zones'
import type { InstrumentContent } from '@/lib/instruments/page'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const zonesPath = (slug: string) => `/qa/instruments/zones/${slug}`

/** The Regions block of a country's Property tab, on published figures of Portugal. Null wherever the gallery is closed. */
export const findZones = cache((slug: string): InstrumentContent | null => (!stateGalleryEnabled() || slug !== 'portugal' ? null : {
  identity: { kind: 'country', name: REGIONS.whole, code: null, line: 'Country', value: null, change: null },
  tabs: { property: () => <InstrumentPage lead={<Regions view={REGIONS} />} /> },
}))
