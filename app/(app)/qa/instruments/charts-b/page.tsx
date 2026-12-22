import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import HoldingRanges from '@/components/charts/HoldingRanges'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { ENTRY_EXIT, ENTRY_EXIT_LONG, HOLDING } from '@/lib/qa/instruments/charts-b'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import styles from '../Boards.module.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Charts of time',
  robots: { index: false, follow: false },
}

/** The shared charts of time, ranges and distributions, each in its fullest and its awkward state. */
export default function ChartsOfTime() {
  if (!stateGalleryEnabled()) notFound()
  return (
    <div className={styles.gallery} style={{ '--chapter-measure': 'var(--accent)' } as CSSProperties}>
      <h1 className="text-section-title">Charts of time</h1>

      <InstrumentPanel title="Bought then, sold when" meta="Return a year, payouts reinvested">
        <EntryExitGrid ariaLabel="Return a year, by year bought and sold" data={ENTRY_EXIT} ownYear={2015} />
      </InstrumentPanel>
      <InstrumentPanel title="Sixty-six years" meta="Return a year">
        <EntryExitGrid ariaLabel="Return a year since 1961, by year bought and sold" data={ENTRY_EXIT_LONG} ownYear={1982} />
      </InstrumentPanel>

      <InstrumentPanel title="How long you held" meta="Return a year, every start month since 2000">
        <HoldingRanges ariaLabel="Yearly return by years held" rows={HOLDING} />
      </InstrumentPanel>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
