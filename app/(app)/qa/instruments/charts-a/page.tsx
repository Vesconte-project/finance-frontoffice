import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import styles from '@/app/(app)/qa/instruments/Boards.module.css'
import AgesExample from '@/app/(app)/qa/instruments/charts-a/AgesExample'
import DatedBars from '@/components/charts/DatedBars'
import MirrorBars from '@/components/charts/MirrorBars'
import River from '@/components/charts/River'
import ShareStream from '@/components/charts/ShareStream'
import SplitBar from '@/components/charts/SplitBar'
import Treemap from '@/components/charts/Treemap'
import ViewControls from '@/components/charts/ViewControls'
import Waterfall from '@/components/charts/Waterfall'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { CONTRIBUTIONS, COUNTRY_VIEWS, CREDIT_VIEW, FUND_DATE, FUND_GROUPS, HOLDING_FRAMES, INFLATION_STEPS, LEDGER, RETURN_SPLIT, RIVER, STREAM_PARTS, STREAM_POINTS, TRADE, YIELD_SPLIT } from '@/lib/qa/instruments/charts-a'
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
      <Piece title="Split: signed parts">
        <InstrumentPanel title="Where it came from" meta="Points a year, Dec 2016 to Dec 2026">
          <SplitBar ariaLabel="Yearly return by source" unit={{ kind: 'percent' }} {...RETURN_SPLIT} />
        </InstrumentPanel>
      </Piece>
      <Piece title="Split: parts that fall short of the total">
        <InstrumentPanel title="What it holds" meta="Percent, Dec 18, 2026">
          <SplitBar ariaLabel="10-year yield by part" unit={{ kind: 'percent' }} signed={false} {...YIELD_SPLIT} />
        </InstrumentPanel>
      </Piece>
      <div className={styles.pair}>
        <Piece title="Waterfall: contributors to a return">
          <InstrumentPanel title="What moved it" meta="Points, Sep 18 to Dec 18, 2026">
            <Waterfall ariaLabel="Contribution to the fund's return" unit={{ kind: 'percent' }} stepUnit={{ kind: 'points' }} tone="price" {...CONTRIBUTIONS} />
          </InstrumentPanel>
        </Piece>
        <Piece title="Waterfall: from one level to another">
          <InstrumentPanel title="What changed" meta="Inflation over 12 months">
            <Waterfall ariaLabel="Change in inflation by part" unit={{ kind: 'percent' }} stepUnit={{ kind: 'points' }} {...INFLATION_STEPS} />
          </InstrumentPanel>
        </Piece>
      </div>
      <Piece title="River: five stages">
        <InstrumentPanel title="Where each $100 goes" meta="By where the companies earn, 2025">
          <River ariaLabel="Where each $100 in the fund goes" unit={{ kind: 'money', currency: 'USD' }} {...RIVER} />
        </InstrumentPanel>
      </Piece>
      <Piece title="Shares over time">
        <InstrumentPanel title="What the market was" meta="Share of its value, by sector">
          <ShareStream ariaLabel="Sector shares of the market" parts={STREAM_PARTS} points={STREAM_POINTS} dateLabel="Shares on" defaultDate="2000-12-31" />
        </InstrumentPanel>
      </Piece>
      <Piece title="Mirror: company names, two measures on one side">
        <InstrumentPanel title="Who depends on it" meta="Share in euros, percent">
          <MirrorBars ariaLabel="Share of costs, debt and revenue in euros" unit={{ kind: 'percent' }} {...LEDGER} />
        </InstrumentPanel>
      </Piece>
      <div className={styles.pair}>
        <Piece title="Mirror: ages, moved by a date">
          <InstrumentPanel title="Who lives here" meta="Share of the population">
            <AgesExample />
          </InstrumentPanel>
        </Piece>
        <Piece title="Mirror: trade">
          <InstrumentPanel title="Bought and sold" meta="Share of output, 2025">
            <MirrorBars ariaLabel="Goods bought and sold abroad" unit={{ kind: 'percent' }} {...TRADE} />
          </InstrumentPanel>
        </Piece>
      </div>
      <Piece title="Page-wide choices: three, and one alone">
        <InstrumentPanel title="Choices">
          <ViewControls views={COUNTRY_VIEWS} />
          <ViewControls views={[CREDIT_VIEW]} />
        </InstrumentPanel>
      </Piece>
      <p className={styles.example}>Example data</p>
    </div>
  )
}
