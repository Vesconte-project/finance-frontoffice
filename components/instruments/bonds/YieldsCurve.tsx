'use client'

import { useState } from 'react'
import CurveChart from '@/components/charts/CurveChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { YieldsCurve as Data } from '@/lib/instruments/bonds'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { BreakEven, Maturities, PriceChange, ShadeChoice, YieldCurve, YieldField } from './CurveBlocks'
import { GAP, RATE, YIELD } from './looks'

const OF = 'US government yields'

/** The curve: its shape today and before, how much an owner can take, and the rates it already holds. */
export default function YieldsCurve({ data }: { data: Data }) {
  const [forwardPast, setForwardPast] = useState(data.forwards.past[1].key)
  const compared = data.forwards.past.find((item) => item.key === forwardPast)!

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

      <ResearchChapter id="ahead" label="Expected future rates" measure={RATE} actions={<ChoiceControl analyticsId="yields_forward_past" label="Compare" listed value={forwardPast} onChange={setForwardPast} options={data.forwards.past} />}>
        <InstrumentPanel title="1-year rate by year" meta="Percent">
          <CurveChart ariaLabel="One-year rate implied for each coming year" unit={YIELD} axisLabel="Years from now" stepped terms={data.forwards.terms} lines={[data.forwards.now, compared]} reference={{ value: data.forwards.today, label: `1-year today, ${formatInstrumentValue(data.forwards.today, YIELD)}` }} />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="maturities" label="All maturities" measure={RATE}>
        <Maturities rows={data.terms} of={OF} />
      </ResearchChapter>
    </InstrumentPage>
  )
}
