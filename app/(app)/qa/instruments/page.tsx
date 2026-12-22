import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BOARDS } from '@/app/(app)/qa/instruments/boards'
import SeriesChart from '@/components/charts/SeriesChart'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import FactStrip, { RangeMark } from '@/components/instruments/FactStrip'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import RankedBars from '@/components/instruments/RankedBars'
import { boardHref } from '@/lib/qa/instruments/board'
import { CONNECTIONS, EURO, FUND, HOLDINGS, INFLATION, MINI_WITH_GAP, NOT_PUBLISHED_GAP, OIL, ONE_LINE_GAP, PAIRS, PORTUGAL, RANGE_MARKS } from '@/lib/qa/instruments/shell'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import styles from './Boards.module.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Instruments',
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

/** Every shared piece of the instrument pages in its states, and a link to each board. */
export default function InstrumentGallery() {
  if (!stateGalleryEnabled()) notFound()
  const boards = (Object.keys(BOARDS) as (keyof typeof BOARDS)[]).flatMap((kind) =>
    Object.entries(BOARDS[kind]).map(([slug, board]) => ({ href: boardHref(kind, slug)!, name: board.identity.name })))
  const oneYear = INFLATION.ranges.slice(0, 1)
  return (
    <div className={styles.gallery}>
      <header>
        <h1 className="text-section-title">Instruments</h1>
        <ul className={styles.links}>
          {boards.map((board) => <li key={board.href}><Link prefetch={false} href={board.href}>{board.name}</Link></li>)}
        </ul>
      </header>

      <Piece title="Facts: six, five, four with one missing">
        <FactStrip facts={FUND.facts} />
        <FactStrip facts={EURO.facts} />
        <FactStrip facts={PORTUGAL.facts} />
      </Piece>

      <Piece title="Chart: one line, below zero for a day">
        <InstrumentPanel title="Price" meta="US$ per barrel" note="Close, Dec 18, 2026">
          <SeriesChart ariaLabel="Crude oil price" headline="return" unit={{ kind: 'money', currency: 'USD' }} series={OIL.series} ranges={OIL.ranges} />
        </InstrumentPanel>
      </Piece>

      <Piece title="Chart: two lines, a gap and a level">
        <InstrumentPanel title="Change over 12 months" meta="Monthly">
          <SeriesChart ariaLabel="US inflation" headline="level" unit={{ kind: 'percent' }} series={INFLATION.series} ranges={INFLATION.ranges} defaultRange="5Y" gaps={INFLATION.gaps} reference={INFLATION.reference} />
        </InstrumentPanel>
      </Piece>

      <div className={styles.pair}>
        <Piece title="Chart: a gap in one line">
          <InstrumentPanel title="Change over 12 months" meta="Monthly">
            <SeriesChart ariaLabel="US inflation, a gap in one line" headline="level" unit={{ kind: 'percent' }} series={ONE_LINE_GAP.series} ranges={INFLATION.ranges} defaultRange="5Y" gaps={ONE_LINE_GAP.gaps} reference={INFLATION.reference} />
          </InstrumentPanel>
        </Piece>
        <Piece title="Chart: a common start">
          <InstrumentPanel title="Price and payouts" meta="Change in US$">
            <SeriesChart ariaLabel="Price and payouts" headline="return" unit={{ kind: 'percent' }} series={FUND.series} ranges={FUND.ranges} defaultRange="1Y" />
          </InstrumentPanel>
        </Piece>
      </div>

      <div className={styles.pair}>
        <Piece title="Chart: one range, no control">
          <InstrumentPanel title="Last 12 months" measure="var(--up)">
            <SeriesChart ariaLabel="US inflation, last 12 months" headline="level" unit={{ kind: 'percent' }} series={INFLATION.series.slice(0, 1)} ranges={oneYear.map((range) => ({ ...range, changes: range.changes.slice(0, 1) }))} gaps={[NOT_PUBLISHED_GAP]} height="14rem" />
          </InstrumentPanel>
        </Piece>
        <Piece title="Small lines and range marks">
          <InstrumentPanel title="Marks">
            <div className={styles.marks}>
              <MiniLine values={MINI_WITH_GAP} ariaLabel="Euro, last 12 months" />
              {RANGE_MARKS.map((mark) => <RangeMark key={mark.label} {...mark} />)}
            </div>
          </InstrumentPanel>
        </Piece>
      </div>

      <div className={styles.pair}>
        <Piece title="Bars: long name, the rest">
          <InstrumentPanel title="Largest holdings" meta="Share of the fund">
            <RankedBars ariaLabel="Largest holdings" unit={{ kind: 'percent' }} rows={HOLDINGS} />
          </InstrumentPanel>
        </Piece>
        <Piece title="Bars: around zero, one missing">
          <InstrumentPanel title="Against others" meta="Change in 1 year">
            <RankedBars ariaLabel="Euro against other currencies" unit={{ kind: 'percent' }} rows={PAIRS} signed="price" />
          </InstrumentPanel>
        </Piece>
      </div>

      <div className={styles.pair}>
        <Piece title="Connected to: full">
          <ConnectedTo connections={CONNECTIONS} miniPeriod="12 months" />
        </Piece>
        <Piece title="Connected to: one">
          <ConnectedTo connections={CONNECTIONS.slice(0, 1)} />
        </Piece>
      </div>

      <div className={styles.pair}>
        <Piece title="Loading">
          <InstrumentPanel title="Rate" state="loading" />
        </Piece>
        <Piece title="Failed">
          <InstrumentPanel title="Rate" state="failed" />
        </Piece>
      </div>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
