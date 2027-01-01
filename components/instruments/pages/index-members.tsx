import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import { AllBlock, ChangesBlock, ConcentrationBlock, PastBlock } from '@/components/instruments/tabs/index'
import { mapAnswer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import { fundChanges, fundMembers, fundThrough } from '@/lib/instruments/fund-source'
import type { MarketTab } from '@/lib/instruments/market-page'

async function drawn({ id, name, page }: MarketTab) {
  const changes = fundChanges(id), first = fundThrough(id), [through, members] = await Promise.all([first, fundMembers(id)]), here = await inHand(changes)
  const at = { name, page }, later = { ...at, first }
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.index.members} name={name}
      real={{
        lead: { blocks: { 'Fund holdings over time': (waiting) => <PastBlock {...at} answer={through} waiting={waiting} /> } },
        concentration: { blocks: { 'Fund concentration': (waiting) => <ConcentrationBlock {...later} answer={through} waiting={waiting} /> } },
        all: { blocks: { 'All fund holdings': (waiting) => <AllBlock {...later} alone={through.state !== 'ready' || !through.data} answer={mapAnswer(members, (came) => came && came.holdings)} waiting={waiting} /> } },
        changes: { blocks: { 'Fund holding changes': (waiting) => <ChangesBlock {...later} answer={changes} here={here} waiting={waiting} /> } },
      }}
    />
  )
}

/**
 * What a fund that follows the index holds. All of it stands on the fund's lists, so it is drawn when they are here, whole;
 * only the one that reads a second list can come after it, in the room it keeps.
 */
export default async function IndexMembers(tab: MarketTab) { return whole(drawn(tab)) }
