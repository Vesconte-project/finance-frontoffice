import type { City, CityId } from './city'
import { LONDON } from './london'
import { NEW_YORK } from './new-york'
import { PARIS } from './paris'
import { TOKYO } from './tokyo'

export const CITIES: Readonly<Record<CityId, City>> = { 'new-york': NEW_YORK, paris: PARIS, london: LONDON, tokyo: TOKYO }
