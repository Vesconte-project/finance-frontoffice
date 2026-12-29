import type { City } from './city'

/**
 * The head offices of central Singapore. North is up, 90 units to a kilometre; on the phone 37.
 * `says` (city.ts): from the companies’ own results for the year, as they give them: total income for DBS, OCBC and UOB, insurance
 * revenue for Great Eastern, net revenue for Trip.com, continuing operations for Olam. `great`: the three largest profits left to the
 * owners (DBS, OCBC, Trip.com), compared in dollars. Offices: the LEI register, the companies’ results and, for Trip.com and Sea, SEC
 * records. Melco Resorts is not here: its SEC record gives its business address in Central, Hong Kong, although its yearly report
 * also lists an office at 71 Robinson Road; there its sales, $5.16B, are under that picture’s cut. All read on December 24, 2026.
 */
export const SINGAPORE: City = {
  id: 'singapore',
  name: 'Singapore',
  zone: 'Asia/Singapore',
  along: 'x',
  number: {
    symbol: 'D05.SI',
    way: {
      desk: [[870, 620], ['beside', 620], ['beside', 'number'], ['number', 'number']],
      phone: [[345, 309], [380, 309], [380, 'number'], ['after', 'number']],
    },
  },
  desk: [
    { symbol: 'SE', name: 'Sea', says: '$22.94B in sales, 2025', x: 146, y: 791, width: 28, tie: [[137.7, 791], [137.7, 228.4]] },
    { symbol: 'F34.SI', name: 'Wilmar', says: '$70.42B in sales, 2025', x: 175, y: 761, width: 54, tie: [[166.8, 761], [166.8, 217.5]], waits: true },
    { symbol: 'E5H.SI', name: 'Golden Agri-Resources', says: '$12.95B in sales, 2025', x: 209, y: 731, width: 176, tie: [[200.1, 731], [200.1, 458.2]], waits: true },
    { symbol: 'C07.SI', name: 'Jardine Cycle & Carriage', says: '$21.36B in sales, 2025', x: 222, y: 701, width: 186, tie: [[214, 701], [214, 536], [387.9, 314.6]], waits: true },
    { symbol: 'G07.SI', name: 'Great Eastern', says: 'S$7.03B in insurance revenue, 2025', x: 787, y: 710, width: 105, tie: [[779, 710], [779, 530], [732.7, 377.4]], waits: true },
    { symbol: 'O39.SI', name: 'OCBC', says: 'S$14.61B in revenue, 2025', x: 801, y: 680, width: 45, tie: [[793, 680], [793, 520], [745.7, 374.8]], great: true, waits: true },
    { symbol: 'VC2.SI', name: 'Olam Group', says: 'S$29.60B in sales, 2025', x: 815, y: 650, width: 92, tie: [[807, 650], [807, 530], [779.8, 450]], waits: true },
    { symbol: 'D05.SI', name: 'DBS', says: 'S$22.90B in revenue, 2025', x: 831, y: 620, width: 33, tie: [[823, 620], [823, 530], [799.5, 435.2]], great: true, waits: true },
    { symbol: 'TCOM', name: 'Trip.com', says: 'CN¥62.41B in sales, 2025', x: 1044, y: 450, width: 69, tie: [[1036, 450], [774.6, 383.5]], great: true },
    { symbol: 'U11.SI', name: 'UOB', says: 'S$13.81B in revenue, 2025', x: 1084, y: 420, width: 35, tie: [[1076, 420], [757, 370.3]], waits: true },
    { symbol: 'G92.SI', name: 'China Aviation Oil', says: '$16.44B in sales, 2025', x: 1124, y: 390, width: 134, tie: [[1116, 390], [851.1, 273.3]], waits: true },
    { symbol: 'Z74.SI', name: 'Singtel', says: 'S$14.26B in sales, year to March 2026', x: 1212, y: 345, width: 53, tie: [[1203.8, 345], [1203.8, 36.9]], waits: true },
  ],
  phone: [
    { symbol: 'G92.SI', name: 'China Aviation Oil', says: '$16.44B in sales, 2025', x: 233, y: 70, width: 103, tie: [[240, 70], [317.3, 148]], end: true, inland: true, waits: true },
    { symbol: 'SE', name: 'Sea', says: '$22.94B in sales, 2025', x: 30, y: 439, width: 22, tie: [[24, 439], [24, 129.5]] },
    { symbol: 'F34.SI', name: 'Wilmar', says: '$70.42B in sales, 2025', x: 42, y: 412, width: 41, tie: [[36, 412], [36, 125]], waits: true },
    { symbol: 'E5H.SI', name: 'Golden Agri-Resources', says: '$12.95B in sales, 2025', x: 56, y: 385, width: 135, tie: [[49.7, 385], [49.7, 224]], waits: true },
    { symbol: 'O39.SI', name: 'OCBC', says: 'S$14.61B in revenue, 2025', x: 292, y: 363, width: 34, tie: [[286, 363], [286, 250], [274, 189.7]], great: true, waits: true },
    { symbol: 'TCOM', name: 'Trip.com', says: 'CN¥62.41B in sales, 2025', x: 304, y: 336, width: 53, tie: [[298, 336], [298, 250], [285.8, 193.3]], great: true },
    { symbol: 'D05.SI', name: 'DBS', says: 'S$22.90B in revenue, 2025', x: 314, y: 309, width: 25, tie: [[308, 309], [308, 250], [296.1, 214.5]], great: true, waits: true },
  ],
}
