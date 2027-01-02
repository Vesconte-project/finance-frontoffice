import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { AllEvents, DaysBlock, DecisionsBlock } from '@/components/instruments/tabs/country'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { decisionMoves, marketDays, type CountryTab, type MarketDaysAnswer } from '@/lib/instruments/countries'
import type { countryMarket } from '@/lib/instruments/country-source'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'

export default async function CountryCalendar({ id, name, page, known, own }: CountryTab & { /** The market in its own money. */ own: ReturnType<typeof countryMarket> }) {
  const events = instrumentEvents(id, known), here = await inHand(events), at = { name, page }, after = { ...at, first: events }
  // The market is asked for on every tab: its days cost no request more. What came out on them can fail, and they stay.
  const days = own.then((came): MarketDaysAnswer | Promise<MarketDaysAnswer> => (came.state !== 'ready' ? came : events.then((out) => marketDays(came.data, out.state === 'ready' ? out.data : null))))
  const moves = own.then((came) => (came.state === 'ready' ? decisionMoves(came.data) : came)), movesHere = await inHand(moves)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.country.calendar} name={name}
      real={{
        lead: { blocks: { Events: (waiting) => <AllEvents {...at} events={events} here={here} waiting={waiting} /> } },
        moves: { blocks: { 'Moves on rate decisions': (waiting) => <DecisionsBlock {...after} answer={moves} here={movesHere} waiting={waiting} /> } },
        days: { blocks: { 'Largest daily moves': (waiting) => <DaysBlock {...after} days={days} waiting={waiting} /> } },
      }}
      foot={<SourceLines answers={[events, moves, days]} />}
    />
  )
}
