import Apple from '../../one/apple/Apple'
import Close from '../../one/close/Close'
import { sun } from '../../time/light/sky'
import type { CityId } from '../cities/city'
import { citiesFrom } from '../cities/hour'
import Into from '../joints/Into'
import Signed from '../joints/Signed'
import { CHECKED } from './figures'
import Hour from './Hour'
import Page from './Page'

/** The middle of each city, in degrees north and east. */
const WHERE: Record<CityId, readonly [lat: number, lon: number]> = {
  tokyo: [35.68, 139.77],
  paris: [48.86, 2.35],
  london: [51.51, -0.12],
  'new-york': [40.75, -73.98],
}

/** By day while any of the sun is above the horizon there: its edge, a quarter of a degree before its middle. */
function skyOver(city: CityId, at: Date) {
  const [lat, lon] = WHERE[city]
  return sun(at.getTime(), { lat, lon, zone: '', city }).altitude > -0.27 ? 'light' : 'dark'
}

/**
 * The day goes round: the four cities in the order it reaches them, beginning with the one at work now, and then one
 * company. Each city is drawn on paper while the sun is up there and on ink while it is down, whatever the reader's theme:
 * that is what the page is about. With `bySun={false}` they take the reader's theme like every other section.
 * What changes: the order, the hours and the light, all day long.
 */
export default function Day({ at, bySun = true }: { at: Date; bySun?: boolean }) {
  const [first, ...rest] = citiesFrom(at).map((city, place) => (
    <Hour key={city} id={city} at={at} first={place === 0} sky={bySun ? skyOver(city, at) : undefined} />
  ))
  return (
    <Page>
      <Into>{first}</Into>
      {rest}
      <Apple linked />
      <Close />
      <Signed day={CHECKED} />
    </Page>
  )
}
