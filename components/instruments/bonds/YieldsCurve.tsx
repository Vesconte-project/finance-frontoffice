'use client'

import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { YieldsCurve as Data } from '@/lib/instruments/bonds'
import { BreakEven, Implied, Maturities, PriceChange, ShadeChoice, YieldCurve, YieldField } from './CurveBlocks'
import { GAP, RATE } from './looks'

const OF = 'US government yields'

/** The curve: its shape today and before, how much an owner can take, and the rates it already holds. */
export default function YieldsCurve({ data }: { data: Data }) {
  return (
    <InstrumentPage lead={<YieldCurve kinds={data.kinds} of={OF} />}>
      <ResearchChapter id="field" label="Yields since 1990" measure={RATE} actions={<ShadeChoice measures={data.field.measures} />}>
        <YieldField field={data.field} terms={data.kinds[0].terms} />
      </ResearchChapter>

      <ResearchChapter id="risk" label="Yield sensitivity" measure={GAP}>
        <PanelPair inside>
          <BreakEven cushion={data.cushion} />
          <PriceChange fall={data.fall} />
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="ahead" label="Implied 1-year rates" measure={RATE}>
        <Implied {...data.implied} />
      </ResearchChapter>

      <ResearchChapter id="maturities" label="All maturities" measure={RATE}>
        <Maturities rows={data.terms} of={OF} />
      </ResearchChapter>
    </InstrumentPage>
  )
}
