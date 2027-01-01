import Answered from '@/components/instruments/Answered'
import { FigureRows } from '@/components/instruments/fund/FundFacts'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import BeingBuilt from '@/components/ui/BeingBuilt'
import type { Answer } from '@/lib/instruments/answer'
import type { FundAbout } from '@/lib/instruments/fund-about'
import type { From } from '@/components/instruments/blocks/fund-chapter'

export function Returns({ code, page, about }: From & { about: Promise<Answer<FundAbout>> }) {
  return (
    <InstrumentPage
      lead={(
        <Answered answer={about} name={`${code} risk`} ticker={code} page={page} minHeight="14rem">
          {({ risk }) => <div id="risk"><InstrumentPanel title="Risk">{risk.length ? <FigureRows figures={risk} /> : <BeingBuilt>The fund’s risk figures are being added.</BeingBuilt>}</InstrumentPanel></div>}
        </Answered>
      )}
    />
  )
}
