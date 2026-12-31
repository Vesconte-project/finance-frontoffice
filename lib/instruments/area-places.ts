import { COUNTRY_PLACES } from './country-places'

/** Where an area that makes or trades something stands on a map, by its code of two letters: a country that has a page is where its page puts it, any other by longitude and latitude in whole degrees. */
const AREAS: Readonly<Record<string, string | readonly [longitude: number, latitude: number]>> = {
  AE: 'united-arab-emirates', AF: [66, 34], AO: [18, -12], AR: 'argentina', AU: 'australia', AZ: [48, 40], BD: [90, 24], BF: [-2, 12], BH: [51, 26], BI: [30, -3], BJ: [2, 10], BO: [-65, -17], BR: 'brazil', BY: [28, 53],
  CA: 'canada', CD: [23, -3], CH: 'switzerland', CI: [-6, 8], CL: 'chile', CM: [12, 5], CN: 'china', CO: 'colombia', CR: [-84, 10], CU: [-79, 22], DO: [-70, 19], DZ: [3, 28], EC: [-78, -1], EG: 'egypt', ET: [40, 9], EU: [10, 50],
  GB: 'united-kingdom', GH: [-1, 8], GN: [-10, 11], GR: 'greece', GT: [-90, 15], HK: 'hong-kong', HN: [-87, 15], ID: 'indonesia', IL: 'israel', IN: 'india', IQ: [44, 33], IR: [54, 32], IS: [-19, 65], JO: [36, 31], JP: 'japan',
  KE: [38, 1], KG: [75, 41], KH: [105, 13], KP: [127, 40], KR: 'south-korea', KZ: 'kazakhstan', LA: [103, 18], LK: [81, 7], LY: [17, 27], MA: [-6, 32], MD: [29, 47], MG: [47, -20], ML: [-4, 17], MM: [96, 21], MR: [-10, 20], MW: [34, -13], MX: 'mexico', MY: 'malaysia', MZ: [36, -17],
  NG: 'nigeria', NI: [-85, 13], NO: 'norway', NP: [84, 28], NZ: 'new-zealand', PE: 'peru', PG: [145, -6], PH: 'philippines', PK: [69, 30], PL: 'poland', PY: [-58, -23], RS: [21, 44], RU: 'russia', RW: [30, -2],
  SA: 'saudi-arabia', SD: [30, 15], SE: 'sweden', SN: [-14, 14], SV: [-89, 14], SY: [38, 35], TD: [19, 15], TG: [1, 8], TH: 'thailand', TJ: [71, 39], TM: [59, 39], TN: [9, 34], TR: 'turkey', TW: 'taiwan', TZ: [35, -6], UA: [32, 49], UG: [32, 1], US: 'united-states', UY: 'uruguay', UZ: [64, 41],
  VE: [-66, 7], VN: 'vietnam', YE: [48, 15], ZA: 'south-africa', ZM: [28, -14], ZW: [30, -19],
}

/** Null for one without a place here: a list still has it, and the words under the map name it. */
export function areaPlace(code: string): { longitude: number; latitude: number } | null {
  const at = Object.hasOwn(AREAS, code) ? AREAS[code] : null
  if (at === null) return null
  const { longitude, latitude } = typeof at === 'string' ? COUNTRY_PLACES[at] : { longitude: at[0], latitude: at[1] }
  return { longitude, latitude }
}
