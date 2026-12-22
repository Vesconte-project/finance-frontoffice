import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { findBoard } from '@/app/(app)/qa/instruments/boards'
import { instrumentTabs } from '@/lib/instruments/kinds'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import { VIEW_PARAMS } from '@/lib/view-params'

export const dynamic = 'force-dynamic'

type Params = Promise<{ kind: string; slug: string; tab?: string[] }>

async function boardTab(params: Params) {
  const { kind, slug, tab } = await params
  const board = stateGalleryEnabled() ? findBoard(kind, slug) : null
  if (!board || (tab && tab.length > 1)) return null
  const tabs = instrumentTabs(board.identity.kind, board.identity.without)
  const item = tabs.find((candidate) => candidate.key === (tab?.[0] ?? tabs[0]?.key))
  const draw = item ? board.tabs[item.key] : undefined
  return item && draw ? { name: board.identity.name, label: item.label, draw } : null
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await boardTab(params)
  return { title: found ? `${found.name} ${found.label}` : 'Boards', robots: { index: false, follow: false } }
}

export default async function InstrumentBoardPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [found, asked] = await Promise.all([boardTab(params), searchParams])
  if (!found) notFound()
  const view = Object.fromEntries(VIEW_PARAMS.flatMap((param) => (typeof asked[param] === 'string' ? [[param, asked[param]]] : [])))
  return <>{found.draw(view)}</>
}
