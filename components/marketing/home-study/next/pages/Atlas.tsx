import Close from '../../one/close/Close'
import Places from '../atlas/Places'
import Sheet from '../atlas/Sheet'
import { placeOfTheWeek, type PlaceId } from '../atlas/week'
import City from '../cities'
import { cityOfTheHour } from '../cities/hour'
import Into from '../joints/Into'
import Signed from '../joints/Signed'
import { CHECKED } from './figures'
import Page from './Page'

/** An atlas open at the place of the week, with the others under it as small drawings. What changes: the place every Monday, the city during the day. */
export default function Atlas({ at, place }: { at: Date; place: PlaceId | null }) {
  const open = place ?? placeOfTheWeek(at)
  return (
    <Page>
      <Into><Sheet place={open} /></Into>
      <Places open={open} at={at} />
      <City city={cityOfTheHour(at)} at={at} />
      <Close />
      <Signed day={CHECKED} />
    </Page>
  )
}
