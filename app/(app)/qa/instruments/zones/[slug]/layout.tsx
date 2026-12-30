import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { findZones, zonesPath } from '@/components/instruments/examples/zones'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'

/** What a country costs, by region and against others, drawn before its figures are in the store. */
export default async function ZonesLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params, content = findZones(slug)
  if (!content) notFound()
  return <InstrumentFrame content={content} basePath={zonesPath(slug)}>{children}</InstrumentFrame>
}
