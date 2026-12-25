import { CITIES } from './all'
import Cities from './Cities'
import type { CityId } from './city'
import { DAY } from './hour'
import { skyOver, type Sky } from './sky'
import Sources from './Sources'

/**
 * The head offices of one city on its ground, each name tied to its office. The title is the city, and one company's line
 * goes on from its name to its amount.
 * `row`: the names of all the cities stand under the picture, and each brings its own in this place: title, amount, names,
 * caption and light.
 * `sky`: the light of the picture and its words, whatever the reader's theme is. By the `sun` it is that of the place: on
 * paper while it is up there, on ink while it is down. Without it the section has the reader's theme, like any other.
 * `hour`: the title begins with the hour there, by the server's moment `at`.
 */
export default function City({ city, at, row = false, sky, hour }: { city: CityId; at: Date; row?: boolean; sky?: 'sun' | Sky; hour?: boolean }) {
  const stops = (row ? DAY : [city]).map((id) => ({
    id,
    name: CITIES[id].name,
    sky: sky === 'sun' ? skyOver(id, at) : sky,
    source: <Sources city={id} />,
  }))
  return <Cities first={CITIES[city]} stops={stops} at={at.getTime()} hour={hour} />
}
