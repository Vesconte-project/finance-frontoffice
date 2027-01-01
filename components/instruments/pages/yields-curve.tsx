import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import { GAP, RATE } from '@/components/instruments/bonds/looks'
import SourceLines from '@/components/instruments/SourceLines'
import { BreakEvenBlock, CurveBlock, FieldActions, FieldBlock, ImpliedBlock, MaturitiesBlock, PriceBlock } from '@/components/instruments/tabs/yields'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import type { YieldTab } from '@/lib/instruments/rates'
import { curveHistory, curveNow } from '@/lib/instruments/rates-source'

/** What the answer about the whole curve has for the overview alone. */
const PAY = ['Interest']

export default async function YieldsCurve({ id, name, page }: YieldTab) {
  const now = curveNow(id), here = { name, page }, at = { ...here, first: now }, history = curveHistory(id, 'yield'), real = curveHistory(id, 'real_yield')
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.yields.curve} name={name}
      real={{
        lead: { blocks: { 'Yield curve': () => <CurveBlock {...here} now={now} history={history} real={real} /> } },
        field: { measure: RATE, actions: <FieldActions {...at} history={history} />, blocks: { 'Yield history': (waiting) => <FieldBlock {...at} history={history} waiting={waiting} /> } },
        risk: { measure: GAP, blocks: {
          'Break-even yield rise': (waiting) => <BreakEvenBlock {...at} now={now} waiting={waiting} />,
          'Bond price change': (waiting) => <PriceBlock {...at} now={now} waiting={waiting} />,
        } },
        ahead: { measure: RATE, blocks: { 'Implied 1-year rates': (waiting) => <ImpliedBlock {...at} now={now} waiting={waiting} /> } },
        maturities: { measure: RATE, blocks: { 'All maturities': () => <MaturitiesBlock {...at} now={now} /> } },
      }}
      foot={<SourceLines answers={[now]} elsewhere={PAY}>Changes and gaps to the 10-year are worked out from the published yields.</SourceLines>}
    />
  )
}
