import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { findExample } from '@/components/instruments/examples'
import { InstrumentTab, tabMetadata } from '@/components/instruments/InstrumentRoute'
import { examplePath } from '@/lib/instruments/examples/open'

type Props = {
  params: Promise<{ kind: string; slug: string; tab?: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind, slug, tab } = await params
  const { title, robots } = await tabMetadata(await findExample(kind, slug), tab)
  return { title, robots }
}

export default async function ExamplePage({ params, searchParams }: Props) {
  const { kind, slug, tab = [] } = await params, content = tab.length > 1 ? null : await findExample(kind, slug)
  if (!content) notFound()
  return <InstrumentTab basePath={examplePath(kind, slug)} content={content} tab={tab[0]} searchParams={searchParams} />
}
