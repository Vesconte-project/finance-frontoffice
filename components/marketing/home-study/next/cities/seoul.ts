import type { City } from './city'

/**
 * The head offices of Seoul: 29 of the largest listed companies whose office stands in this picture. They are the 24 largest by sales of
 * 2025, down to Doosan, and the five banks and insurers whose profits are among the nine largest. North is up, 56 units to a kilometre;
 * on the phone 28.5. Next by sales, for when there is room: Lotte Chemical, Hyundai Marine & Fire, SK Telecom, LX International,
 * Korea Zinc.
 * `says` (city.ts): group sales of 2025, from each company's results, audited statements or annual report; the insurers' total revenue,
 * but Meritz's insurance revenue alone, as its total is mostly gross trading gains; the banks' net interest and other income, before
 * what they set aside for bad loans. `great`: the nine largest profits of 2025 left to the owners, among these 29.
 * Not here, and why. Two whose profits are larger than some of the nine, as the page of sources says (sources/drawings.tsx): SK Square,
 * the city's second with ₩8.82T, which comes from its shares in others, on ₩1.41T of sales; and Samsung C&T, ₩2.42T, whose office in
 * Sangil-dong is east of the picture. Hana Financial: its registered office moved to Incheon on September 30, 2026. Brokers (Mirae
 * Asset, Korea Investment, NH, Samsung Securities, Kiwoom): what they report as sales is mostly gross trading gains, which does not
 * compare; none of their profits is among the nine.
 * Offices: the LEI register or the annual report, and for three of them the address on open maps. All read on December 24, 2026.
 * One building, several companies: SK Inc. and SK Innovation at 26 Jong-ro; LG Electronics, LG Chem and LG Display in the two LG
 * towers; Hyundai Motor (the east tower) and Kia (the west one) at 12 Heolleung-ro. Squares that would touch stand side by side, up to
 * 110 metres from the door.
 */
export const SEOUL: City = {
  id: 'seoul',
  name: 'Seoul',
  zone: 'Asia/Seoul',
  rule: 'some of the largest companies by sales or profit',
  along: 'y',
  number: {
    symbol: '005380.KS',
    way: {
      desk: [[880, 731], [851, 'number'], ['after', 'number']],
      phone: [[214, 438], ['beside', 466], ['beside', 'number'], ['number', 'number']],
    },
  },
  words: 'left',
  desk: [
    { symbol: 'SHG', name: 'Shinhan Financial', says: '₩15.44T in revenue, 2025', x: 230, y: 195, width: 138, tie: [[236, 195], [681.1, 148.6]], end: true, great: true, waits: true },
    { symbol: '139480.KS', name: 'E-MART', says: '₩28.97T in sales, 2025', x: 248, y: 225, width: 62, tie: [[254, 225], [668.1, 155.2]], end: true, waits: true },
    { symbol: '001040.KS', name: 'CJ', says: '₩45.02T in sales, 2025', x: 276, y: 255, width: 19, tie: [[282, 255], [686.6, 191.5]], end: true, waits: true },
    { symbol: '010950.KS', name: 'S-OIL', says: '₩34.25T in sales, 2025', x: 314, y: 285, width: 44, tie: [[320, 285], [565.4, 261.3]], end: true, waits: true },
    { symbol: 'LPL', name: 'LG Display', says: '₩25.81T in sales, 2025', x: 341, y: 315, width: 80, tie: [[347, 315], [461.3, 351.2]], end: true, waits: true },
    { symbol: '051910.KS', name: 'LG Chem', says: '₩45.93T in sales, 2025', x: 349, y: 345, width: 69, tie: [[355, 345], [455, 355.6]], end: true, waits: true },
    { symbol: '066570.KS', name: 'LG Electronics', says: '₩89.20T in sales, 2025', x: 362, y: 375, width: 109, tie: [[368, 375], [448.7, 360]], end: true },
    { symbol: '373220.KS', name: 'LG Energy Solution', says: '₩23.67T in sales, 2025', x: 385, y: 406, width: 144, tie: [[391, 406], [442.2, 365.1]], end: true },
    { symbol: 'KB', name: 'KB Financial', says: '₩17.95T in revenue, 2025', x: 425, y: 437, width: 97, tie: [[431, 437], [447.8, 400]], end: true, great: true, waits: true },
    { symbol: '088350.KS', name: 'Hanwha Life', says: '₩27.44T in revenue, 2025', x: 531, y: 478, width: 94, tie: [[523, 478], [508.6, 406.4]], waits: true },
    { symbol: '006260.KS', name: 'LS Corp.', says: '₩31.87T in sales, 2025', x: 628, y: 441, width: 63, tie: [[634, 441], [645.6, 356.6]], end: true, waits: true },
    { symbol: '000880.KS', name: 'Hanwha', says: '₩74.79T in sales, 2025', x: 764, y: 524, width: 63, tie: [[756, 524], [742.3, 109.8]], waits: true },
    { symbol: '024110.KS', name: 'Industrial Bank of Korea', says: '₩9.67T in revenue, 2025', x: 720, y: 584, width: 190, tie: [[712, 584], [738.2, 118.2]], great: true, waits: true },
    { symbol: 'WF', name: 'Woori Financial', says: '₩10.96T in revenue, 2025', x: 698, y: 614, width: 121, tie: [[690, 614], [714.5, 161.9]], great: true, waits: true },
    { symbol: '096770.KS', name: 'SK Innovation', says: '₩80.30T in sales, 2025', x: 676, y: 644, width: 107, tie: [[668, 644], [711, 94.2]], waits: true },
    { symbol: '034730.KS', name: 'SK Inc.', says: '₩122.70T in sales, 2025', x: 654, y: 674, width: 54, tie: [[646, 674], [704.8, 100.8]], waits: true },
    { symbol: '097950.KS', name: 'CJ CheilJedang', says: '₩27.34T in sales, 2025', x: 873, y: 398, width: 117, tie: [[865, 398], [822.2, 134.3]], waits: true },
    { symbol: '000150.KS', name: 'Doosan', says: '₩19.78T in sales, 2025', x: 897, y: 368, width: 57, tie: [[889, 368], [850, 104.2]], waits: true },
    { symbol: '000720.KS', name: 'Hyundai E&C', says: '₩31.06T in sales, 2025', x: 753.6, y: 46.5, width: 99, tie: [[744.6, 46.5]], inland: true, waits: true },
    { symbol: '086280.KS', name: 'Hyundai Glovis', says: '₩29.57T in sales, 2025', x: 1046, y: 384, width: 114, tie: [[1038, 384], [1024, 257.2]], waits: true },
    { symbol: '078930.KS', name: 'GS Holdings', says: '₩25.18T in sales, 2025', x: 976.2, y: 516.6, width: 93, tie: [[985.2, 516.6]], end: true, waits: true },
    { symbol: '012330.KS', name: 'Hyundai Mobis', says: '₩61.12T in sales, 2025', x: 1001.1, y: 526.3, width: 115, tie: [[992.1, 523.8]], great: true, reach: [14.2, 15.8], waits: true },
    { symbol: '138040.KS', name: 'Meritz Financial', says: '₩9.14T in insurance revenue, 2025', x: 955.5, y: 556.3, width: 123, tie: [[946.5, 550.3]], great: true, waits: true },
    { symbol: '032830.KS', name: 'Samsung Life', says: '₩37.60T in revenue, 2025', x: 962, y: 586.3, width: 104, tie: [[954, 586.3], [938.3, 550.2]], great: true, waits: true },
    { symbol: '000810.KS', name: 'Samsung Fire', says: '₩24.78T in revenue, 2025', x: 948, y: 616.3, width: 104, tie: [[940, 616.3], [931.5, 559]], waits: true },
    { symbol: '005830.KS', name: 'DB Insurance', says: '₩23.05T in revenue, 2025', x: 1090, y: 467.5, width: 104, tie: [[1082, 467.5], [1074.4, 495.7]], reach: [14.8, 15.2], waits: true },
    { symbol: '047050.KS', name: 'POSCO International', says: '₩32.37T in sales, 2025', x: 1090.7, y: 497.9, width: 159, tie: [[1081.7, 497.9]], reach: [15.2, 14.8], waits: true },
    { symbol: '005380.KS', name: 'Hyundai Motor', says: '₩186.25T in sales, 2025', x: 1000, y: 731, width: 114, tie: [[1006, 731], [1017.6, 752.3]], end: true, great: true },
    { symbol: '000270.KS', name: 'Kia', says: '₩114.14T in sales, 2025', x: 1000, y: 778, width: 25, tie: [[1006, 778], [1008.8, 754.9]], end: true, great: true },
  ],
  phone: [
    { symbol: '066570.KS', name: 'LG Electronics', says: '₩89.20T in sales, 2025', x: 66, y: 262, width: 84, tie: [[58, 262], [40.1, 208.4]] },
    { symbol: 'KB', name: 'KB Financial', says: '₩17.95T in revenue, 2025', x: 50, y: 289, width: 74, tie: [[42, 289], [36.2, 231.2]], great: true, waits: true },
    { symbol: '373220.KS', name: 'LG Energy Solution', says: '₩23.67T in sales, 2025', x: 31, y: 316, width: 110, tie: [[23, 316], [32.5, 214.2]] },
    { symbol: '024110.KS', name: 'Industrial Bank of Korea', says: '₩9.67T in revenue, 2025', x: 195, y: 250, width: 145, tie: [[187, 250], [184.7, 87.6]], great: true, waits: true },
    { symbol: 'WF', name: 'Woori Financial', says: '₩10.96T in revenue, 2025', x: 180, y: 338, width: 92, tie: [[172, 338], [172, 110]], great: true, waits: true },
    { symbol: 'SHG', name: 'Shinhan Financial', says: '₩15.44T in revenue, 2025', x: 163, y: 365, width: 106, tie: [[155, 365], [154.5, 104.2]], great: true, waits: true },
    { symbol: '086280.KS', name: 'Hyundai Glovis', says: '₩29.57T in sales, 2025', x: 290, y: 208, width: 87, tie: [[282, 208], [329.5, 158.5]], waits: true },
    { symbol: '012330.KS', name: 'Hyundai Mobis', says: '₩61.12T in sales, 2025', x: 300, y: 282, width: 88, tie: [[306, 282], [312.4, 293.5]], end: true, great: true, reach: [15, 12], waits: true },
    { symbol: '138040.KS', name: 'Meritz Financial', says: '₩9.14T in insurance revenue, 2025', x: 273, y: 306, width: 94, tie: [[279, 306], [290.3, 305.5]], end: true, great: true, reach: [12, 15], waits: true },
    { symbol: '032830.KS', name: 'Samsung Life', says: '₩37.60T in revenue, 2025', x: 299, y: 330, width: 80, tie: [[291, 330], [284.8, 310.8]], great: true, waits: true },
    { symbol: '005380.KS', name: 'Hyundai Motor', says: '₩186.25T in sales, 2025', x: 309, y: 438, width: 87, tie: [[315, 438], [326.8, 410.5]], end: true, great: true, reach: [12.8, 14.2] },
    { symbol: '000270.KS', name: 'Kia', says: '₩114.14T in sales, 2025', x: 313.3, y: 412.4, width: 19, tie: [[320.5, 412.4]], end: true, great: true, reach: [14.2, 12.8] },
    { symbol: '010950.KS', name: 'S-OIL', says: '₩34.25T in sales, 2025', x: 60, y: 150, width: 34, tie: [[66, 150], [96.1, 160.6]], end: true, waits: true },
  ],
}
