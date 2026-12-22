import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { findBoard } from '@/app/(app)/qa/instruments/boards'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import styles from '../../Boards.module.css'

export const dynamic = 'force-dynamic'

export default async function InstrumentBoardLayout({ children, params }: { children: ReactNode; params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params
  const board = stateGalleryEnabled() ? findBoard(kind, slug) : null
  if (!board) notFound()
  return (
    <>
      <InstrumentFrame identity={board.identity} basePath={`/qa/instruments/${kind}/${slug}`} control={board.control}>{children}</InstrumentFrame>
      <p className={styles.example}>Example data</p>
    </>
  )
}
