import Treemap from '@/components/charts/Treemap'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ListNote, { HeldBy, NotOfficial, Unsaid } from '@/components/instruments/fund/ListNote'
import type { FundMap } from '@/lib/instruments/fund'

/** What a fund holds, each at the size it has in it. On the page of an index it says whose holdings they are. */
export default function HoldingsMap({ map: { list, groups, countries, owed, smaller, ariaLabel, itemName } }: { map: FundMap }) {
  return (
    <InstrumentPanel
      meta={list.through && <HeldBy list={list} />}
      note={<>{list.through && <NotOfficial {...list.through} />}<ListNote list={list} countries={countries} owed={owed} smaller={smaller} contracts />{list.through && !list.through.unsaid ? ' Tiles show weight, not return.' : null}</>}
    >
      {list.through?.unsaid ? <Unsaid date={list.date} /> : <Treemap groups={groups} date={list.date} ariaLabel={ariaLabel} memberName={itemName} />}
    </InstrumentPanel>
  )
}
