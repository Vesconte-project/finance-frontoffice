import Apple from '../../one/apple/Apple'
import Close from '../../one/close/Close'
import City from '../cities'
import { citiesFrom } from '../cities/hour'
import Into from '../joints/Into'
import Chart from '../sources/Chart'
import Page from './Page'

/**
 * The day goes round: the four cities of the day in the order it reaches them, beginning with the city of the hour, and
 * then one company. Each city is drawn on paper while the sun is up there and on ink while it is down, whatever the
 * reader's theme: that is what the page is about. With `bySun={false}` they take the reader's theme like every other section.
 * What changes: the order, the hours and the light, all day long, and every day the cities.
 */
export default function Day({ at, bySun = true }: { at: Date; bySun?: boolean }) {
  const [first, ...rest] = citiesFrom(at).map((city) => <City key={city} city={city} at={at} sky={bySun ? 'sun' : undefined} hour />)
  return (
    <Page>
      <Into>{first}</Into>
      {rest}
      <Apple linked />
      <Close credit={<Chart />} />
    </Page>
  )
}
