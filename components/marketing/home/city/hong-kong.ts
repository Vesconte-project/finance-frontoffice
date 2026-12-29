import type { City } from './city'

/**
 * The head offices of Hong Kong. North is up, 80 units to a kilometre; on the phone 38.
 * The picture holds every head office inside its frame with sales above $8 billion, 30 of them. The office is the one the company
 * itself calls its head office, headquarters, principal office or principal place of business in its latest report or SEC record; where
 * a report names two, or a registered office only, the LEI register's headquarters decides (BOC Hong Kong, China Gas), unless
 * the company's own papers put its main office elsewhere. Jardine Matheson's is from its list of group offices, as a search extract gives it.
 * Left out by that rule: China Mobile (its Shanghai report gives its office in Beijing, 29 Jinrong Avenue), CNOOC (its report calls Hong
 * Kong its overseas office), Alibaba (Hangzhou), CITIC and China Unicom (Beijing in the register), Lenovo (its report gives a
 * registered office only; its site names Beijing and North Carolina), Sinotruk (Ji'nan), Mengniu (Helin), Yuexiu Property
 * (Guangzhou) and Fosun, whose papers do not settle it. Outside the frame: Techtronic, Kwai Chung; TCL Electronics, Sha Tin.
 * `says` (city.ts): from the annual reports, in the currency each one reports in; insurance revenue for AIA, China Taiping and
 * Prudential; BOC Hong Kong's operating income before impairment. `great`: the nine largest profits left to the owners, in dollars at
 * 7.80 Hong Kong dollars and 7.19 renminbi. The four China Resources companies share one tower: their squares stand in a row
 * beside it, 80 to 155 metres off (on the phone two, 115 and 170), so that each can be seen.
 * `rule`: $8 billion here, not 5, because that is where this list stops.
 * All read on December 24, 2026.
 */
export const HONG_KONG: City = {
  id: 'hong-kong',
  name: 'Hong Kong',
  zone: 'Asia/Hong_Kong',
  rule: 'companies with sales above $8\u00A0billion',
  along: 'y',
  number: {
    symbol: '1299.HK',
    way: {
      desk: [[357, 166], [290, 166], ['beside', 446], ['beside', 'number'], ['number', 'number']],
      phone: [[87, 98], [26, 98], ['beside', 116], ['beside', 'number'], ['number', 'number']],
    },
  },
  words: 'left',
  desk: [
    { symbol: '0688.HK', name: 'China Overseas Land', says: 'CN¥168.09B in sales, 2025', x: 332, y: 106, width: 159, tie: [[346, 106], [724.3, 376], [724.3, 500.2]], end: true, waits: true },
    { symbol: '0019.HK', name: 'Swire Pacific', says: 'HK$90.47B in sales, 2025', x: 364, y: 136, width: 97, tie: [[378, 136], [702.9, 381], [702.9, 493.4]], end: true, waits: true },
    { symbol: '1299.HK', name: 'AIA', says: '$21.62B in insurance revenue, 2025', x: 396, y: 166, width: 30, tie: [[410, 166], [673.4, 385], [673.4, 462.1]], end: true, great: true },
    { symbol: '0001.HK', name: 'CK Hutchison', says: 'HK$280.04B in sales, 2025', x: 420, y: 196, width: 103, tie: [[434, 196], [662.8, 392], [662.7, 477.6]], end: true, waits: true },
    { symbol: 'J36.SI', name: 'Jardine Matheson', says: '$34.22B in sales, 2025', x: 428, y: 226, width: 136, tie: [[442, 226], [651.4, 398], [651.4, 446.9]], end: true, waits: true },
    { symbol: '0142.HK', name: 'First Pacific', says: '$10.23B in sales, 2025', x: 428, y: 256, width: 89, tie: [[442, 256], [643.7, 402], [643.8, 439]], end: true, waits: true },
    { symbol: 'PRU.L', name: 'Prudential plc', says: '$11.08B in insurance revenue, 2025', x: 428, y: 286, width: 109, tie: [[442, 286], [633.2, 404], [633.2, 428.2]], end: true, great: true },
    { symbol: '0856.HK', name: 'VSTECS', says: 'HK$97.63B in sales, 2025', x: 428, y: 316, width: 60, tie: [[442, 316], [597.4, 404.7]], end: true, waits: true },
    { symbol: '0135.HK', name: 'Kunlun Energy', says: 'CN¥193.98B in sales, 2025', x: 414, y: 346, width: 111, tie: [[428, 346], [531, 400.2]], end: true, waits: true },
    { symbol: '1929.HK', name: 'Chow Tai Fook', says: 'HK$94.40B in sales, year to March 2026', x: 396, y: 381, width: 111, tie: [[410, 381], [634.2, 469.1]], end: true, waits: true },
    { symbol: '0288.HK', name: 'WH Group', says: '$28.03B in sales, 2025', x: 640, y: 200, width: 78, tie: [[647, 207], [660.2, 266.4]], end: true, waits: true },
    { symbol: '0002.HK', name: 'CLP', says: 'HK$88.02B in sales, 2025', x: 945, y: 160, width: 29, tie: [[951.5, 149], [950.5, 96.6]], waits: true },
    { symbol: '0551.HK', name: 'Yue Yuen', says: '$8.03B in sales, 2025', x: 1111, y: 288, width: 72, tie: [[1128, 288], [1128.5, 177.7]], end: true, waits: true },
    { symbol: 'NTES', name: 'NetEase', says: 'CN¥112.63B in sales, 2025', x: 960, y: 198, width: 65, tie: [[946, 198], [881.4, 289.1]], great: true },
    { symbol: '0817.HK', name: 'China Jinmao', says: 'CN¥59.37B in sales, 2025', x: 962, y: 228, width: 103, tie: [[948, 228], [771.9, 414], [771.9, 464.9]], waits: true },
    { symbol: '0175.HK', name: 'Geely Auto', says: 'CN¥345.23B in sales, 2025', x: 945, y: 258, width: 85, tie: [[931, 258], [780.4, 416], [780.4, 464.2]], great: true },
    { symbol: '0316.HK', name: 'OOIL', says: '$9.72B in sales, 2025', x: 931, y: 288, width: 39, tie: [[917, 288], [787.4, 418], [787.4, 464]], waits: true },
    { symbol: '0016.HK', name: 'Sun Hung Kai Properties', says: 'HK$94.19B in sales, year to June 2026', x: 913, y: 318, width: 189, tie: [[899, 318], [798, 420], [797.9, 470.6]], great: true, waits: true },
    { symbol: '0966.HK', name: 'China Taiping', says: 'HK$112.27B in insurance revenue, 2025', x: 935, y: 440, width: 106, tie: [[921, 440], [917, 396.3]], great: true, inland: true, waits: true },
    { symbol: 'D01.SI', name: 'DFI Retail', says: '$8.87B in sales, 2025', x: 1112, y: 502, width: 76, tie: [[1098, 502], [1079.2, 409.5]], inland: true, waits: true },
    { symbol: '0751.HK', name: 'Skyworth', says: 'CN¥70.32B in sales, 2025', x: 1127, y: 472, width: 72, tie: [[1113, 472], [1098.6, 414]], inland: true, waits: true },
    { symbol: '2689.HK', name: 'Nine Dragons Paper', says: 'CN¥75.00B in sales, year to June 2026', x: 1094, y: 350, width: 151, tie: [[1157.8, 339], [1157.8, 212.4]], waits: true },
    { symbol: '2388.HK', name: 'BOC Hong Kong', says: 'HK$77.02B in revenue, 2025', x: 640, y: 560, width: 123, tie: [[654, 560], [671.4, 479.5]], end: true, great: true, inland: true, waits: true },
    { symbol: '3311.HK', name: 'China State Construction International', says: 'CN¥100.45B in sales, 2025', x: 742, y: 590, width: 293, tie: [[756, 590], [763.7, 493]], end: true, inland: true, waits: true },
    { symbol: '0392.HK', name: 'Beijing Enterprises', says: 'CN¥87.23B in sales, 2025', x: 756, y: 620, width: 143, tie: [[770, 620], [770, 473.2]], end: true, inland: true, waits: true },
    { symbol: '0384.HK', name: 'China Gas', says: 'HK$73.60B in sales, year to March 2026', x: 828, y: 530, width: 76, tie: [[814, 530], [801.2, 478.2]], inland: true, waits: true },
    { symbol: '1109.HK', name: 'China Resources Land', says: 'CN¥281.44B in sales, 2025', x: 828, y: 560, width: 172, tie: [[814, 560], [794.4, 480]], great: true, inland: true, waits: true },
    { symbol: '3320.HK', name: 'China Resources Pharmaceutical', says: 'CN¥269.57B in sales, 2025', x: 828, y: 590, width: 250, tie: [[814, 590], [788, 480]], inland: true, waits: true },
    { symbol: '1193.HK', name: 'China Resources Gas', says: 'HK$97.73B in sales, 2025', x: 828, y: 620, width: 160, tie: [[814, 620], [781.6, 480]], inland: true, waits: true },
    { symbol: '0836.HK', name: 'China Resources Power', says: 'HK$102.01B in sales, 2025', x: 828, y: 650, width: 184, tie: [[814, 650], [775.2, 480]], great: true, inland: true, waits: true },
  ],
  phone: [
    { symbol: '0288.HK', name: 'WH Group', says: '$28.03B in sales, 2025', x: 124, y: 71, width: 60, tie: [[133, 71], [144.4, 139.1]], end: true, inland: true, waits: true },
    { symbol: '1299.HK', name: 'AIA', says: '$21.62B in insurance revenue, 2025', x: 118, y: 98, width: 23, tie: [[127, 98], [150.6, 190], [150.6, 232.1]], end: true, great: true },
    { symbol: 'J36.SI', name: 'Jardine Matheson', says: '$34.22B in sales, 2025', x: 120, y: 125, width: 104, tie: [[129, 125], [140.2, 190], [140.2, 224.9]], end: true, waits: true },
    { symbol: 'PRU.L', name: 'Prudential plc', says: '$11.08B in insurance revenue, 2025', x: 118, y: 152, width: 83, tie: [[127, 152], [131.6, 192], [131.6, 216]], end: true, great: true },
    { symbol: '0002.HK', name: 'CLP', says: 'HK$88.02B in sales, 2025', x: 277, y: 104, width: 22, tie: [[282.5, 94], [282.3, 58.5]], waits: true },
    { symbol: 'NTES', name: 'NetEase', says: 'CN¥112.63B in sales, 2025', x: 279, y: 131, width: 50, tie: [[270, 131], [249.4, 149.9]], great: true },
    { symbol: '0966.HK', name: 'China Taiping', says: 'HK$112.27B in insurance revenue, 2025', x: 283, y: 229, width: 81, tie: [[274, 229], [266.4, 200.9]], great: true, inland: true, waits: true },
    { symbol: '0175.HK', name: 'Geely Auto', says: 'CN¥345.23B in sales, 2025', x: 279, y: 158, width: 65, tie: [[270, 158], [201.5, 192], [201.5, 232]], great: true },
    { symbol: '1929.HK', name: 'Chow Tai Fook', says: 'HK$94.40B in sales, year to March 2026', x: 118, y: 285, width: 85, tie: [[127, 285], [132, 235.4]], end: true, inland: true, waits: true },
    { symbol: '2388.HK', name: 'BOC Hong Kong', says: 'HK$77.02B in revenue, 2025', x: 135, y: 312, width: 94, tie: [[144, 312], [149.7, 240.4]], end: true, great: true, inland: true, waits: true },
    { symbol: '0688.HK', name: 'China Overseas Land', says: 'CN¥168.09B in sales, 2025', x: 163, y: 339, width: 122, tie: [[172, 339], [174.9, 250.2]], end: true, inland: true, waits: true },
    { symbol: '0016.HK', name: 'Sun Hung Kai Properties', says: 'HK$94.19B in sales, year to June 2026', x: 229, y: 285, width: 145, tie: [[220, 285], [209.8, 236.2]], great: true, inland: true, waits: true },
    { symbol: '1109.HK', name: 'China Resources Land', says: 'CN¥281.44B in sales, 2025', x: 229, y: 312, width: 131, tie: [[220, 312], [204.9, 242]], great: true, inland: true, waits: true },
    { symbol: '0836.HK', name: 'China Resources Power', says: 'HK$102.01B in sales, 2025', x: 229, y: 339, width: 140, tie: [[220, 339], [199.2, 242]], great: true, inland: true, waits: true },
  ],
}
