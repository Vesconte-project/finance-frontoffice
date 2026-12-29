import MissingValue from '@/components/ui/MissingValue'
import { listingWords, type ListingMark } from '@/lib/listing-lifecycle'

/** In a narrow place it breaks once, before the day: "Paused since" over "Sep 23". */
const beforeTheDay = (words: string) => words.replace(/ (?![A-Z][a-z]{2} \d)/g, '\u00a0')

/** In the price's place, for a listing that is paused or not tracked any more: what the header of its page says there. */
export default function StoppedPrice({ mark, className }: { mark: ListingMark; className?: string }) {
  const { state, lastSession } = listingWords(mark)
  return (
    <>
      <MissingValue variant="label" subject="Price" reason={beforeTheDay(state)} className={className} />
      {lastSession ? <small>{beforeTheDay(lastSession)}</small> : null}
    </>
  )
}
