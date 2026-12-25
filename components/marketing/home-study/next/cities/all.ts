import { ABU_DHABI } from './abu-dhabi'
import type { City, CityId } from './city'
import { HONG_KONG } from './hong-kong'
import { LONDON } from './london'
import { NEW_YORK } from './new-york'
import { PARIS } from './paris'
import { SAO_PAULO } from './sao-paulo'
import { SEOUL } from './seoul'
import { SINGAPORE } from './singapore'
import { TOKYO } from './tokyo'

/** Every city, for the server. A reader's browser gets one at a time (fetch.ts). */
export const CITIES: Readonly<Record<CityId, City>> = {
  tokyo: TOKYO, seoul: SEOUL, 'hong-kong': HONG_KONG, singapore: SINGAPORE, 'abu-dhabi': ABU_DHABI, paris: PARIS, london: LONDON, 'sao-paulo': SAO_PAULO, 'new-york': NEW_YORK,
}
