import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CurveChart from '@/components/charts/CurveChart'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import FallsChart from '@/components/charts/FallsChart'
import HoldingRanges from '@/components/charts/HoldingRanges'
import OverlayChart from '@/components/charts/OverlayChart'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { AFTER_RELEASE, CURVE_HISTORY, ENTRY_EXIT, ENTRY_EXIT_LONG, FALLS, FORWARDS, FORWARD_TERMS, HOLDING, OIL_CURVES, OIL_TERMS, YIELDS_GERMANY, YIELDS_NOW, YIELDS_YEAR_AGO, YIELD_TERMS } from '@/lib/qa/instruments/charts-b'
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

      <InstrumentPanel title="US government yields" meta="Daily close">
        <CurveChart ariaLabel="US government yields by maturity" axisLabel="Years to maturity" unit={{ kind: 'percent' }} terms={YIELD_TERMS} lines={[YIELDS_NOW, YIELDS_YEAR_AGO, YIELDS_GERMANY]} history={CURVE_HISTORY} />
      </InstrumentPanel>
      <div className={styles.pair}>
        <InstrumentPanel title="Oil by delivery" meta="US$ per barrel, close">
          <CurveChart ariaLabel="Oil price by delivery month" axisLabel="Delivery month" unit={{ kind: 'money', currency: 'USD' }} terms={OIL_TERMS} lines={OIL_CURVES} />
        </InstrumentPanel>
        <InstrumentPanel title="Rates further out" meta="1-year rate, implied">
          <CurveChart ariaLabel="Implied 1-year rate for each coming year" axisLabel="Year" unit={{ kind: 'percent' }} terms={FORWARD_TERMS} lines={FORWARDS} stepped reference={{ value: 3.55, label: 'Rate today' }} />
        </InstrumentPanel>
      </div>

      <InstrumentPanel title="Falls and recoveries" meta="Percent below the last high">
        <FallsChart ariaLabel="Distance below the last high" subject="Qa World Fund" data={FALLS} />
      </InstrumentPanel>
      <InstrumentPanel title="After each release" meta="Move since the close before">
        <OverlayChart ariaLabel="Closing moves after each release" unit={{ kind: 'percent' }} stepName="trading day" startLabel="release" lines={AFTER_RELEASE} groups={['Above expected', 'Below expected']} />
      </InstrumentPanel>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
