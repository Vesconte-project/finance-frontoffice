import type { City, CityId, Place, Turn } from '../../../next/cities/city'

type Cut = 'desk' | 'phone'
type Change = {
  /** Another company than the city's own, where no way led from that one to the number but outside the page's edge. */
  symbol?: string
  way?: Partial<Record<Cut, readonly Turn[]>>
  /** Names that stand elsewhere than on the city's own map. */
  names?: Partial<Record<Cut, Readonly<Record<string, Partial<Place>>>>>
}

/**
 * The ways of this page's lines from a name to the number: level and plumb only, inside the page's edge, over no name, and
 * into the number's own end. A way begins six units from the letters, or under them.
 */
const CHANGES: Readonly<Partial<Record<CityId, Change>>> = {
  tokyo: {
    way: {
      desk: [[711, 654], [830, 654], [830, 'number'], ['number', 'number']],
      phone: [[150, 349], [250, 349], [250, 'number'], ['after', 'number']],
    },
  },
  seoul: {
    way: {
      desk: [[874, 760], ['after', 760]],
      phone: [[302, 452], [302, 'number'], ['after', 'number']],
    },
    // On a wide screen the name stands level with its number. On the narrowest phone a link is still 24 pixels high.
    names: {
      desk: { '005380.KS': { x: 994, y: 760, tie: [[1000, 761], [1017.6, 761], [1017.6, 752.3]] }, '000270.KS': { x: 994, y: 728, tie: [[1000, 728], [1008.8, 754.9]] } },
      phone: { '066570.KS': { x: 57, tie: [[49, 262], [40.1, 208.4]], reach: [17, 13.5] }, '373220.KS': { x: 26, tie: [[18, 316], [32.5, 214.2]], reach: [13.5, 17] }, '138040.KS': { x: 276, tie: [[282, 306], [290.3, 305.5]] }, '005380.KS': { reach: [12.8, 17] }, '000270.KS': { reach: [17, 12.8] } },
    },
  },
  'hong-kong': {
    symbol: '0836.HK',
    way: {
      desk: [[920, 666], [920, 'number'], ['after', 'number']],
      phone: [[362, 353], [362, 'number'], ['after', 'number']],
    },
  },
  singapore: {
    way: {
      desk: [[870, 620], [918, 620], [918, 'number'], ['number', 'number']],
      phone: [[345, 309], [366, 309], [366, 'number'], ['after', 'number']],
    },
  },
  'abu-dhabi': {
    symbol: 'FAB.AE',
    way: {
      desk: [[1149, 420], [1149, 'number'], ['after', 'number']],
      phone: [[352, 394], [352, 'number'], ['after', 'number']],
    },
  },
  paris: {
    symbol: 'ACA.PA',
    way: {
      desk: [[940, 732], [940, 'number'], ['after', 'number']],
      phone: [[290, 420], [290, 'number'], ['after', 'number']],
    },
    names: {
      desk: { 'OR.PA': { x: 997, y: 404 } },
      phone: { 'OR.PA': { x: 341, y: 260, tie: [[347, 260], [332.7, 212.1]], reach: [13.9, 11] } },
    },
  },
  london: {
    way: {
      desk: [[641, 760], ['number', 'number']],
      phone: [[125, 438], [300, 438], [300, 'number'], ['after', 'number']],
    },
  },
  'new-york': {
    way: {
      desk: [[831, 220], [880, 220], [880, 'number'], ['number', 'number']],
    },
  },
}

/** A city as this page shows it. */
export function plain(city: City): City {
  const { symbol = city.number.symbol, way, names } = CHANGES[city.id] ?? {}
  const placed = (cut: Cut) => city[cut].map((place) => ({ ...place, ...names?.[cut]?.[place.symbol] }))
  return { ...city, plain: true, number: { symbol, way: { ...city.number.way, ...way } }, desk: placed('desk'), phone: placed('phone') }
}
