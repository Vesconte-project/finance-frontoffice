import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { findZones, zonesPath } from '@/components/instruments/examples/zones'
import { InstrumentTab, tabMetadata } from '@/components/instruments/InstrumentRoute'

type Props = { params: Promise<{ slug: string; tab?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, tab } = await params
  return { title: tabMetadata(findZones(slug), tab).title, robots: { index: false, follow: false } }
}

export default async function ZonesPage({ params, searchParams }: Props) {
  const { slug, tab = [] } = await params, content = tab.length > 1 ? null : findZones(slug)
  if (!content) notFound()
  return <InstrumentTab basePath={zonesPath(slug)} content={content} tab={tab[0]} searchParams={searchParams} />
}
