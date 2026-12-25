import type { City, CityId } from './city'

/** The names of each city, a file of their own: they come when the reader reaches for the city, and not with the page. */
const FILES: Readonly<Record<CityId, () => Promise<City>>> = {
  tokyo: () => import('./tokyo').then(({ TOKYO }) => TOKYO),
  seoul: () => import('./seoul').then(({ SEOUL }) => SEOUL),
  'hong-kong': () => import('./hong-kong').then(({ HONG_KONG }) => HONG_KONG),
  singapore: () => import('./singapore').then(({ SINGAPORE }) => SINGAPORE),
  'abu-dhabi': () => import('./abu-dhabi').then(({ ABU_DHABI }) => ABU_DHABI),
  paris: () => import('./paris').then(({ PARIS }) => PARIS),
  london: () => import('./london').then(({ LONDON }) => LONDON),
  'sao-paulo': () => import('./sao-paulo').then(({ SAO_PAULO }) => SAO_PAULO),
  'new-york': () => import('./new-york').then(({ NEW_YORK }) => NEW_YORK),
}

export const namesOf = (city: CityId) => FILES[city]()
