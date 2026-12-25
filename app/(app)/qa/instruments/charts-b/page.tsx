import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import CurveChart from '@/components/charts/CurveChart'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import EventLanes from '@/components/charts/EventLanes'
import ExpectedPath from '@/components/charts/ExpectedPath'
import FallsChart from '@/components/charts/FallsChart'
import HeatStrip from '@/components/charts/HeatStrip'
import HoldingRanges from '@/components/charts/HoldingRanges'
import RangeColumns from '@/components/charts/RangeColumns'
import ScatterPath from '@/components/charts/ScatterPath'
import SpreadColumns from '@/components/charts/SpreadColumns'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import {
  BANK_COLUMNS,
  BANK_ROWS,
  COUNTRY_DOTS,
  CURVE_HISTORY,
  ENTRY_EXIT,
  ENTRY_EXIT_LONG,
  EURO_CONE,
  EVENTS,
  FALLS,
  FORWARDS,
  FORWARD_TERMS,
  HOLDING,
  LANES,
  MONTH_COLUMNS,
  MONTH_ROWS,
  OIL_CURVES,
  OIL_TERMS,
  PAYMENT_COLUMNS,
  PAYMENT_ROWS,
  POLICY_PATH,
  SPREAD_BANDS,
  SPREAD_DAYS,
  SPREAD_LEVEL,
  WEEK_DOTS,
  YIELDS_GERMANY,
  YIELDS_NOW,
  YIELDS_YEAR_AGO,
  YIELD_TERMS,
} from '@/lib/qa/instruments/charts-b'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import styles from '../Gallery.module.css'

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

      <InstrumentPanel title="Returns by holding period" meta="Return a year, payouts reinvested">
        <EntryExitGrid ariaLabel="Return a year, by year bought and sold" data={ENTRY_EXIT} ownYear={2015} />
      </InstrumentPanel>
      <InstrumentPanel title="Returns since 1961" meta="Return a year">
        <EntryExitGrid ariaLabel="Return a year since 1961, by year bought and sold" data={ENTRY_EXIT_LONG} ownYear={1982} />
      </InstrumentPanel>

      <InstrumentPanel title="Return ranges" meta="Return a year, every start month since 2000">
        <HoldingRanges ariaLabel="Yearly return by years held" rows={HOLDING} />
      </InstrumentPanel>

      <InstrumentPanel title="US government yields" meta="Daily close">
        <CurveChart ariaLabel="US government yields by maturity" axisLabel="Years to maturity" unit={{ kind: 'percent' }} terms={YIELD_TERMS} lines={[YIELDS_NOW, YIELDS_YEAR_AGO, YIELDS_GERMANY]} history={CURVE_HISTORY} />
      </InstrumentPanel>
      <div className={styles.pair}>
        <InstrumentPanel title="Oil by delivery" meta="US$ per barrel, close">
          <CurveChart ariaLabel="Oil price by delivery month" axisLabel="Delivery month" unit={{ kind: 'money', currency: 'USD' }} terms={OIL_TERMS} lines={OIL_CURVES} />
        </InstrumentPanel>
        <InstrumentPanel title="Expected future rates" meta="1-year rate, implied">
          <CurveChart ariaLabel="Implied 1-year rate for each coming year" axisLabel="Year" unit={{ kind: 'percent' }} terms={FORWARD_TERMS} lines={FORWARDS} stepped reference={{ value: 3.55, label: 'Rate today' }} />
        </InstrumentPanel>
      </div>

      <InstrumentPanel title="Falls and recoveries" meta="Percent below the last high">
        <FallsChart ariaLabel="Distance below the last high" subject="Qa World Fund" data={FALLS} />
      </InstrumentPanel>

      <InstrumentPanel title="Growth and inflation" meta="38 countries, latest year">
        <ScatterPath
          ariaLabel="Growth and inflation by country"
          itemName="Country"
          x={{ label: 'Growth in a year', unit: { kind: 'percent' }, middle: { value: 2.1, label: 'Middle 2.1%' } }}
          y={{ label: 'Inflation in a year', unit: { kind: 'percent' }, middle: { value: 2.9, label: 'Middle 2.9%' } }}
          items={COUNTRY_DOTS}
          chosen="Portugal"
        />
      </InstrumentPanel>
      <InstrumentPanel title="Fund and dollar" meta="520 weeks">
        <ScatterPath ariaLabel="Weekly moves of the fund and the dollar" itemName="Week" x={{ label: 'Dollar in the week', unit: { kind: 'percent' }, signed: true }} y={{ label: 'Fund in the week', unit: { kind: 'percent' }, signed: true }} items={WEEK_DOTS} />
      </InstrumentPanel>

      <InstrumentPanel title="Expected rate path" meta="US policy rate, middle of the range">
        <ExpectedPath ariaLabel="US policy rate, past and expected" unit={{ kind: 'percent' }} data={POLICY_PATH} stepped defaultEdition="2021-12" />
      </InstrumentPanel>
      <InstrumentPanel title="Expected rate by year" meta="Median and ranges of one edition">
        <RangeColumns
          ariaLabel="Rate expected of each year"
          unit={{ kind: 'percent', decimals: 1, most: 3 }}
          head="Year"
          words={{ middle: 'Median', inner: 'Central range', outer: 'Lowest to highest', met: 'What followed', none: 'Not published' }}
          columns={[
            { key: '2025', label: '2025', middle: null, inner: null, outer: null, met: 3.625 },
            { key: '2026', label: '2026', middle: 3.9, inner: { low: 3.6, high: 4.1 }, outer: { low: 3.1, high: 4.6 } },
            { key: '2027', label: '2027', middle: 3.4, inner: { low: 3.1, high: 3.9 }, outer: { low: 2.6, high: 4.6 } },
            { key: 'longer', label: 'Longer run', middle: 3, inner: { low: 2.8, high: 3.5 }, outer: { low: 2.6, high: 3.9 }, apart: true },
          ]}
        />
      </InstrumentPanel>
      <InstrumentPanel title="Expected range" meta="US$ for 1 euro">
        <ExpectedPath ariaLabel="Euro rate and the range options price" unit={{ kind: 'rate', currency: 'USD' }} data={EURO_CONE} />
      </InstrumentPanel>

      <InstrumentPanel title="Monthly returns" meta="Return in the month">
        <HeatStrip ariaLabel="Return by month and year" scale={{ kind: 'signed', unit: { kind: 'percent' }, full: 8, tone: 'price' }} columns={MONTH_COLUMNS} rows={MONTH_ROWS} endLabel="Year" valueLabel="Return" />
      </InstrumentPanel>
      <InstrumentPanel title="Payout history" meta="Each quarter since 2006">
        <HeatStrip ariaLabel="Payments by quarter and year" scale={{ kind: 'states', states: [{ key: 'full', label: 'Paid', mark: 'full' }, { key: 'low', label: 'Lower than a year before', mark: 'low' }, { key: 'missed', label: 'Missed', mark: 'missed' }] }} columns={PAYMENT_COLUMNS} rows={PAYMENT_ROWS} />
      </InstrumentPanel>
      <InstrumentPanel title="Rate moves by bank" meta="Rate moves by month">
        <HeatStrip ariaLabel="Rate moves by central bank and month" scale={{ kind: 'states', states: [{ key: 'up', label: 'Raised', mark: 'up' }, { key: 'flat', label: 'Held', mark: 'flat' }, { key: 'down', label: 'Cut', mark: 'down' }] }} columns={BANK_COLUMNS} rows={BANK_ROWS} endLabel="Rate now" />
      </InstrumentPanel>
      <InstrumentPanel title="Distance from average" meta="Members by distance from their 200-day average">
        <SpreadColumns ariaLabel="Members by distance from the 200-day average" aboveLabel="Above average" bands={SPREAD_BANDS} days={SPREAD_DAYS} level={SPREAD_LEVEL} />
      </InstrumentPanel>

      <InstrumentPanel title="Events, 90 days">
        <EventLanes ariaLabel="Dated events, past and coming" lanes={LANES} events={EVENTS} from="2026-11-18" to="2027-02-16" today="2026-12-18" spans={[{ key: '90 days', from: '2026-11-18', to: '2027-02-16' }, { key: '4 weeks', from: '2026-12-18', to: '2027-01-15' }]} />
      </InstrumentPanel>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
