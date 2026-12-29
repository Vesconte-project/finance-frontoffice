import type { City } from './city'

/**
 * The head offices of Abu Dhabi. Up is 13 degrees east of north, 58 units to a kilometre, so that the island lies whole across the
 * picture; on the phone up is northwest, 21.4 units, and it hangs down it.
 * `says` (city.ts): from each company's results of 2025, as it gives them; for the two banks, their operating income. ADNOC Gas
 * without its share of joint ventures. `great`: the five largest profits of 2025 left to the owners, what belongs to others in the
 * companies they control taken off: IHC, First Abu Dhabi Bank, ADNOC Gas, e&, ADCB; Alpha Dhabi and TAQA come after them. Offices:
 * the companies' own reports and pages, and the LEI register. All read on December 24, 2026; ADCB's and ADNOC L&S's amounts as the
 * press repeats their releases.
 * One building, several companies: ADNOC Gas and ADNOC Distribution; TAQA and Agility Global; ADNOC L&S and Borouge.
 */
export const ABU_DHABI: City = {
  id: 'abu-dhabi',
  name: 'Abu Dhabi',
  zone: 'Asia/Dubai',
  along: 'y',
  number: {
    symbol: 'ADNOCGAS.AE',
    way: {
      desk: [[424, 225], ['beside', 430], ['beside', 'number'], ['number', 'number']],
      phone: [[109, 20], ['beside', 20], ['beside', 'number'], ['number', 'number']],
    },
  },
  words: 'left',
  desk: [
    { symbol: 'ADPORTS.AE', name: 'AD Ports Group', says: 'AED 20.77B in sales, 2025', x: 474, y: 111, width: 118, tie: [[482, 111], [645.9, 110.6]], end: true, waits: true },
    { symbol: 'ADNOCDIST.AE', name: 'ADNOC Distribution', says: 'AED 35.90B in sales, 2025', x: 544, y: 195, width: 150, tie: [[552, 195], [582.7, 234.6]], end: true, waits: true },
    { symbol: 'ADNOCGAS.AE', name: 'ADNOC Gas', says: '$18.51B in sales, 2025', x: 522, y: 225, width: 92, tie: [[530, 225], [576.3, 241.8]], end: true, great: true, waits: true },
    { symbol: 'ADCB.AE', name: 'ADCB', says: 'AED 22.18B in revenue, 2025', x: 500, y: 255, width: 45, tie: [[508, 255], [630.9, 254.7]], end: true, great: true, waits: true },
    { symbol: 'EAND.AE', name: 'e&', says: 'AED 72.86B in sales, 2025', x: 478, y: 285, width: 21, tie: [[486, 285], [557.5, 334.2]], end: true, great: true, waits: true },
    { symbol: 'ALPHADHABI.AE', name: 'Alpha Dhabi', says: 'AED 78.78B in sales, 2025', x: 452, y: 315, width: 92, tie: [[460, 315], [507.3, 340.5]], end: true, waits: true },
    { symbol: 'ADNOCLS.AE', name: 'ADNOC L&S', says: '$5.02B in sales, 2025', x: 886, y: 92, width: 91, tie: [[878, 92], [700.4, 178.5]], waits: true },
    { symbol: 'BOROUGE.AE', name: 'Borouge', says: '$5.85B in sales, 2025', x: 916, y: 122, width: 64, tie: [[908, 122], [700.4, 185.2]], waits: true },
    { symbol: 'TAQA.AE', name: 'TAQA', says: 'AED 54.80B in sales, 2025', x: 946, y: 152, width: 44, tie: [[938, 152], [702.9, 192.1]], waits: true },
    { symbol: 'AGILITY.AE', name: 'Agility Global', says: '$5.07B in sales, 2025', x: 960, y: 182, width: 101, tie: [[952, 182], [709.9, 192.1]], waits: true },
    { symbol: 'ORAS.AE', name: 'Orascom Construction', says: '$5.05B in sales, 2025', x: 964, y: 212, width: 170, tie: [[956, 212], [756.8, 261.2]], waits: true },
    { symbol: 'LULU.AE', name: 'Lulu Retail', says: '$7.93B in sales, 2025', x: 908, y: 392, width: 81, tie: [[900, 392], [741.2, 414.2]], waits: true },
    { symbol: 'FAB.AE', name: 'First Abu Dhabi Bank', says: 'AED 36.68B in revenue, 2025', x: 1231, y: 404, width: 164, tie: [[1239, 404], [1243.4, 541.1]], end: true, great: true, waits: true },
    { symbol: 'IHC.AE', name: 'IHC', says: 'AED 111.40B in sales, 2025', x: 1214, y: 434, width: 30, tie: [[1222, 434], [1232.4, 535]], end: true, great: true, waits: true },
  ],
  phone: [
    { symbol: 'ADNOCGAS.AE', name: 'ADNOC Gas', says: '$18.51B in sales, 2025', x: 180.8, y: 20, width: 70, tie: [[187.8, 20], [187.8, 108.9]], end: true, great: true, waits: true },
    { symbol: 'ADCB.AE', name: 'ADCB', says: 'AED 22.18B in revenue, 2025', x: 205.5, y: 20, width: 34, tie: [[198.5, 20], [193.9, 128.2]], great: true, waits: true },
    { symbol: 'ALPHADHABI.AE', name: 'Alpha Dhabi', says: 'AED 78.78B in sales, 2025', x: 135.3, y: 47, width: 71, tie: [[142.3, 47], [142.3, 106.4]], end: true, waits: true },
    { symbol: 'EAND.AE', name: 'e&', says: 'AED 72.86B in sales, 2025', x: 161.1, y: 74, width: 16, tie: [[154.1, 74], [154.1, 120.8]], great: true, waits: true },
    { symbol: 'ADPORTS.AE', name: 'AD Ports Group', says: 'AED 20.77B in sales, 2025', x: 291, y: 86, width: 90, tie: [[284, 86], [241.4, 104.8]], waits: true },
    { symbol: 'ADNOCLS.AE', name: 'ADNOC L&S', says: '$5.02B in sales, 2025', x: 302, y: 114, width: 70, tie: [[295, 114], [229.7, 134.4]], waits: true },
    { symbol: 'TAQA.AE', name: 'TAQA', says: 'AED 54.80B in sales, 2025', x: 306, y: 142, width: 33, tie: [[299, 142], [228, 140.8]], waits: true },
    { symbol: 'LULU.AE', name: 'Lulu Retail', says: '$7.93B in sales, 2025', x: 212, y: 264, width: 62, tie: [[205, 264], [165, 194]], waits: true },
    { symbol: 'IHC.AE', name: 'IHC', says: 'AED 111.40B in sales, 2025', x: 255, y: 352, width: 23, tie: [[248, 352], [223.3, 370.4]], great: true, waits: true },
    { symbol: 'FAB.AE', name: 'First Abu Dhabi Bank', says: 'AED 36.68B in revenue, 2025', x: 250, y: 380, width: 125, tie: [[243, 380], [223.5, 376.8]], great: true, waits: true },
  ],
}
