import type { ReactNode } from 'react'
import { CITIES } from './all'
import Cities from './Cities'
import type { City as Drawn, CityId } from './city'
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
 * `caption`: another caption than its own.
 * `as`: the city as another page has it, for a section without the row.
 * `walks`: the names are one stop of the Tab key, and the arrows go from one to the next.
 */
export default function City({ city, at, row = false, sky, hour, caption, as, walks }: { city: CityId; at: Date; row?: boolean; sky?: 'sun' | Sky; hour?: boolean; caption?: (city: CityId) => ReactNode; as?: (city: Drawn) => Drawn; walks?: boolean }) {
  const stops = (row ? DAY : [city]).map((id) => ({
    id,
    name: CITIES[id].name,
    sky: sky === 'sun' ? skyOver(id, at) : sky,
    source: caption ? caption(id) : <Sources city={id} />,
  }))
  return <Cities first={as ? as(CITIES[city]) : CITIES[city]} stops={stops} at={at.getTime()} hour={hour} walks={walks} />
}
