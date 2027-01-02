import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { BankDecisions } from '@/components/instruments/tabs/central-bank'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'

export default async function CentralBankRateChanges({ id, name, page, known }: { id: string; name: string; page: string; /** The past day it is read on. */ known: string | null }) {
  const events = instrumentEvents(id, known), here = await inHand(events)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT['central-bank']['rate-changes']} name={name}
      real={{ lead: { blocks: { 'Rate changes': (waiting) => <BankDecisions name={name} page={page} events={events} here={here} waiting={waiting} /> } } }}
      foot={<SourceLines answers={[events]} />}
    />
  )
}
