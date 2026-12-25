import { sun } from '../../time/light/sky'
import type { CityId } from './city'

export type Sky = 'light' | 'dark'

/** The middle of each city, in degrees north and east. */
const WHERE: Readonly<Record<CityId, readonly [lat: number, lon: number]>> = {
  tokyo: [35.68, 139.77],
  seoul: [37.55, 126.98],
  'hong-kong': [22.28, 114.17],
  singapore: [1.29, 103.85],
  'abu-dhabi': [24.47, 54.37],
  paris: [48.86, 2.35],
  london: [51.51, -0.12],
  'sao-paulo': [-23.56, -46.66],
  'new-york': [40.75, -73.98],
}

/** By day while any of the sun is above the horizon there: its edge, a quarter of a degree before its middle. */
export function skyOver(city: CityId, at: Date): Sky {
  const [lat, lon] = WHERE[city]
  return sun(at.getTime(), { lat, lon, zone: '', city }).altitude > -0.27 ? 'light' : 'dark'
}
