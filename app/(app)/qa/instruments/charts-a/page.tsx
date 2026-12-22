import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import styles from '@/app/(app)/qa/instruments/Boards.module.css'
import DatedBars from '@/components/charts/DatedBars'
import Treemap from '@/components/charts/Treemap'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { FUND_DATE, FUND_GROUPS, HOLDING_FRAMES } from '@/lib/qa/instruments/charts-a'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Charts: parts',
  robots: { index: false, follow: false },
}

function Piece({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.piece}>
      <h2 className={styles.pieceTitle}>{title}</h2>
      {children}
    </section>
  )
}

/** Each chart of parts and wholes, on invented data, in the states a page can meet. */
export default function PartsGallery() {
  if (!stateGalleryEnabled()) notFound()
  return (
    <div className={styles.gallery}>
      <h1 className="text-section-title">Parts of a whole</h1>

      <Piece title="Treemap: shaded by return">
        <InstrumentPanel title="What moved" meta="Size: share of the fund">
          <Treemap ariaLabel="Fund by sector and company" groups={FUND_GROUPS} date={FUND_DATE} period="in 1 year" />
        </InstrumentPanel>
      </Piece>
      <Piece title="Treemap: weights only">
        <InstrumentPanel title="What it holds" meta="Share of the fund">
          <Treemap ariaLabel="Fund weights by sector and company" groups={FUND_GROUPS} date={FUND_DATE} />
        </InstrumentPanel>
      </Piece>
      <Piece title="Bars by date: on an earlier date, and the latest">
        <InstrumentPanel title="Largest holdings" meta="Share of the fund" note="Reported each quarter">
          <DatedBars ariaLabel="Largest holdings" unit={{ kind: 'percent' }} frames={HOLDING_FRAMES} dateLabel="Holdings on" defaultDate={HOLDING_FRAMES[10].date} />
        </InstrumentPanel>
      </Piece>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
