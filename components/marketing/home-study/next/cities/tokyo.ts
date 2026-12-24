import type { City } from './city'

/**
 * The head offices of central Tokyo. North is up, 118 units to a kilometre; on the phone 88, turned 55 degrees.
 * `says` (city.ts): from each company's results for the year to March 2026, or for 2025; the banks' ordinary income; Sony:
 * continuing operations. `great`: the five largest profits. Offices: the LEI register and SEC records. All read on December 24, 2026.
 * `number`: SoftBank Group, one of the five in gold. Honda, which sold the most, had a loss that year.
 */
export const TOKYO: City = {
  id: 'tokyo',
  name: 'Tokyo',
  zone: 'Asia/Tokyo',
  title: 'Head offices in\u00A0central Tokyo',
  profits: 'five',
  along: 'y',
  number: {
    symbol: '9984.T',
    way: {
      desk: [[713, 654], ['number', 'number']],
      phone: [[41, 349], ['beside', 380], ['beside', 'number'], ['number', 'number']],
    },
  },
  desk: [
    { symbol: '9432.T', name: 'NTT', says: '¥14.41T in sales, year to March 2026', x: 511, y: 54, width: 32, tie: [[525, 54], [579.1, 113.2]], end: true, great: true, inland: true },
    { symbol: 'SMFG', name: 'Sumitomo Mitsui', says: '¥10.79T in revenue, year to March 2026', x: 511, y: 84, width: 131, tie: [[525, 84], [558.9, 124.4]], end: true, great: true, inland: true },
    { symbol: 'MUFG', name: 'Mitsubishi UFJ', says: '¥14.62T in revenue, year to March 2026', x: 511, y: 114, width: 115, tie: [[525, 114], [583.3, 142.5]], end: true, great: true, inland: true },
    { symbol: '8058.T', name: 'Mitsubishi', says: '¥18.92T in sales, year to March 2026', x: 511, y: 144, width: 78, tie: [[525, 144], [560.9, 175.9]], end: true, inland: true },
    { symbol: '7011.T', name: 'Mitsubishi Heavy', says: '¥4.97T in sales, year to March 2026', x: 511, y: 174, width: 130, tie: [[525, 174], [548.9, 218.8]], end: true, inland: true },
    { symbol: 'TAK', name: 'Takeda', says: '¥4.51T in sales, year to March 2026', x: 886, y: 54, width: 56, tie: [[872, 54], [688.7, 89.8]] },
    { symbol: 'MFG', name: 'Mizuho', says: '¥9.09T in revenue, year to March 2026', x: 906, y: 84, width: 56, tie: [[892, 84], [591.3, 117.6]], great: true },
    { symbol: '6857.T', name: 'Advantest', says: '¥1.13T in sales, year to March 2026', x: 912, y: 114, width: 77, tie: [[898, 114], [601.8, 135.6]] },
    { symbol: '6501.T', name: 'Hitachi', says: '¥10.59T in sales, year to March 2026', x: 908, y: 144, width: 54, tie: [[894, 144], [595.3, 148]] },
    { symbol: 'NMR', name: 'Nomura', says: '¥4.76T in revenue, year to March 2026', x: 890, y: 174, width: 61, tie: [[876, 174], [699.5, 161]] },
    { symbol: '5108.T', name: 'Bridgestone', says: '¥4.43T in sales, 2025', x: 858, y: 234, width: 93, tie: [[844, 234], [627, 241.7]] },
    { symbol: '8035.T', name: 'Tokyo Electron', says: '¥2.44T in sales, year to March 2026', x: 226, y: 232, width: 114, tie: [[240, 232], [279.6, 279.5]], end: true, inland: true },
    { symbol: 'HMC', name: 'Honda', says: '¥21.80T in sales, year to March 2026', x: 190, y: 366, width: 50, tie: [[204, 366], [384.8, 333.6]], end: true, inland: true },
    { symbol: '2914.T', name: 'Japan Tobacco', says: '¥3.47T in sales, 2025', x: 190, y: 396, width: 115, tie: [[204, 396], [376.5, 384.8]], end: true, inland: true },
    { symbol: '9984.T', name: 'SoftBank Group', says: '¥7.80T in sales, year to March 2026', x: 582, y: 654, width: 123, tie: [[568, 654], [543.2, 516.3]], great: true },
    { symbol: '7832.T', name: 'Bandai Namco', says: '¥1.35T in sales, year to March 2026', x: 582, y: 699, width: 111, tie: [[568, 699], [367.8, 654.4]] },
    { symbol: 'SONY', name: 'Sony', says: '¥12.48T in sales, year to March 2026', x: 582, y: 744, width: 38, tie: [[568, 744], [359.8, 829.4]] },
  ],
  phone: [
    { symbol: '9432.T', name: 'NTT', says: '¥14.41T in sales, year to March 2026', x: 238, y: 18, width: 24, tie: [[247, 18], [294.3, 164.1]], end: true, great: true, inland: true },
    { symbol: 'SMFG', name: 'Sumitomo Mitsui', says: '¥10.79T in revenue, year to March 2026', x: 238, y: 56, width: 100, tie: [[247, 56], [278.8, 156.6]], end: true, great: true, inland: true, reach: [14.5, 12.5] },
    { symbol: 'MUFG', name: 'Mitsubishi UFJ', says: '¥14.62T in revenue, year to March 2026', x: 238, y: 81, width: 88, tie: [[247, 81], [278.2, 179.3]], end: true, great: true, inland: true, reach: [12.5, 14.5] },
    { symbol: '8058.T', name: 'Mitsubishi', says: '¥18.92T in sales, year to March 2026', x: 238, y: 120, width: 60, tie: [[247, 120], [248.2, 179.9]], end: true, inland: true },
    { symbol: 'MFG', name: 'Mizuho', says: '¥9.09T in revenue, year to March 2026', x: 332, y: 48, width: 43, tie: [[323, 48], [296.8, 173.5]], great: true, inland: true },
    { symbol: 'HMC', name: 'Honda', says: '¥21.80T in sales, year to March 2026', x: 106, y: 114, width: 38, tie: [[97, 114], [76.6, 139.8]], inland: true },
    { symbol: '9984.T', name: 'SoftBank Group', says: '¥7.80T in sales, year to March 2026', x: 50, y: 349, width: 94, tie: [[41, 349], [32.7, 314.6]], great: true },
    { symbol: 'TAK', name: 'Takeda', says: '¥4.51T in sales, year to March 2026', x: 326, y: 391, width: 43, tie: [[317, 391], [355.5, 221.1]], reach: [14, 13] },
    { symbol: 'NMR', name: 'Nomura', says: '¥4.76T in revenue, year to March 2026', x: 318, y: 417, width: 47, tie: [[309, 417], [316.6, 258.2]], reach: [14, 13] },
    { symbol: '5108.T', name: 'Bridgestone', says: '¥4.43T in sales, 2025', x: 300, y: 443, width: 71, tie: [[291, 443], [236.3, 248.4]], reach: [13, 14] },
  ],
}
