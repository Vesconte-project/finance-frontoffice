import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { findExample } from '@/components/instruments/examples'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import { examplePath } from '@/lib/instruments/examples/open'

/** The drawn page of a kind whose public pages are being built, on invented figures. */
export default async function ExampleLayout({ children, params }: { children: ReactNode; params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params, content = await findExample(kind, slug)
  if (!content) notFound()
  return <InstrumentFrame content={content} basePath={examplePath(kind, slug)}>{children}</InstrumentFrame>
}
