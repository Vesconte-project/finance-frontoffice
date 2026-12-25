import Close from '../../one/close/Close'
import Places from '../atlas/Places'
import Sheet from '../atlas/Sheet'
import type { PlaceId } from '../atlas/week'
import City from '../cities'
import type { CityId } from '../cities/city'
import Into from '../joints/Into'
import Chart from '../sources/Chart'
import Page from './Page'

/**
 * A company's place with its own page here in a window, the way to the other places, a city, and the search. The place
 * changes every week and the city during the day, which is on paper while the sun is up there and on ink while it is
 * down. Nothing on the page says so: it is simply another page.
 */
export default function Week({ at, place, city }: { at: Date; place: PlaceId; city: CityId }) {
  return (
    <Page>
      <Into><Sheet place={place} window /></Into>
      <Places open={place} window />
      <City city={city} at={at} sky="sun" row />
      <Close credit={<Chart />} />
    </Page>
  )
}
