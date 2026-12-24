/**
 * Manhattan as a sea chart, generated, not drawn by hand, with the avenues upright. One unit is one CSS pixel on a wide
 * desktop. PHONE is a drawing of its own, with fewer names. The lines are in a file for each, so that they are not sent
 * twice inside the page; the names and their ties, which move and answer, are here.
 *
 * Shore, piers, islands and the opposite shores of New Jersey, Brooklyn and Queens: US Census Bureau, TIGER/Line 2023,
 * area water (public domain); the opposite shores are simplified, and on the phone the piers are drawn closed up.
 * Names: companies this site has a page for, with their head office in Manhattan and yearly sales above $5 billion. The
 * phone keeps the twelve in gold and six more. `office` is the address; `shore` is where its tie begins. The names stand
 * in rows of one height, each on the row and the side that keep its tie short and level, on land and clear of the others.
 * `says`: sales of the last fiscal year, `great`: the twelve largest yearly profits, both from annual reports filed with
 * the SEC, read on December 24, 2026.
 */
export type ChartName = { symbol: string; name: string; says: string; x: number; y: number; width: number; shore: readonly [number, number]; office: readonly [number, number]; west?: true; great?: true }
export type ChartData = {
  /** The lines, each by its own id: `half` and `quarter` winds, `opposite` shores, `land`, `west` and `east` shore. */
  drawing: string
  width: number
  height: number
  /** How far the drawing goes on either side of `width`. */
  bleed: number
  names: readonly ChartName[]
}

export const DESK: ChartData = {
  drawing: '/home-study/one-manhattan-desk.svg',
  width: 1440,
  height: 1010,
  bleed: 1000,
  names: [
    { symbol: 'L', name: 'Loews', says: '$18.45B in sales, 2025', x: 367.3, y: 40, width: 48, shore: [381.6, 40], office: [554.4, 142], west: true },
    { symbol: 'APO', name: 'Apollo', says: '$32.05B in sales, 2025', x: 352.3, y: 70, width: 49, shore: [383, 70], office: [554.4, 142], west: true },
    { symbol: 'IFF', name: 'IFF', says: '$10.89B in sales, 2025', x: 367.5, y: 100, width: 26, shore: [381.6, 100], office: [428.7, 141.8], west: true },
    { symbol: 'AIG', name: 'AIG', says: '$26.78B in sales, 2025', x: 351.1, y: 130, width: 30, shore: [382.9, 130], office: [528.8, 192.8], west: true },
    { symbol: 'WMG', name: 'Warner Music', says: '$7.44B in sales, fiscal 2026', x: 348.2, y: 160, width: 104, shore: [383, 160], office: [496.1, 193.1], west: true },
    { symbol: 'SIRI', name: 'Sirius XM', says: '$8.56B in sales, 2025', x: 348.7, y: 190, width: 71, shore: [392.4, 190], office: [525.5, 207.7], west: true },
    { symbol: 'MS', name: 'Morgan Stanley', says: '$70.65B in sales, 2025', x: 347.9, y: 220, width: 120, shore: [391.7, 220], office: [502.6, 214.5], west: true, great: true },
    { symbol: 'SKYD', name: 'Skydance', says: '$12.27B in sales, August 7 to December 31, 2025', x: 350.3, y: 250, width: 74, shore: [384.2, 250], office: [506.7, 236], west: true },
    { symbol: 'NDAQ', name: 'Nasdaq', says: '$8.26B in sales, 2025', x: 364.7, y: 280, width: 58, shore: [382.8, 280], office: [520.8, 250], west: true },
    { symbol: 'PFE', name: 'Pfizer', says: '$62.58B in sales, 2025', x: 348.3, y: 310, width: 45, shore: [384, 310], office: [432.4, 307.9], west: true, great: true },
    { symbol: 'BLK', name: 'BlackRock', says: '$24.22B in sales, 2025', x: 370.3, y: 340, width: 82, shore: [384.4, 340], office: [432.3, 316], west: true, great: true },
    { symbol: 'KKR', name: 'KKR', says: '$19.46B in sales, 2025', x: 360.6, y: 370, width: 32, shore: [389.1, 370], office: [432.1, 327.8], west: true },
    { symbol: 'TPR', name: 'Tapestry', says: '$8.00B in sales, fiscal 2026', x: 371.3, y: 400, width: 66, shore: [402.1, 400], office: [431.9, 337.3], west: true },
    { symbol: 'M', name: 'Macy’s', says: '$22.62B in sales, fiscal 2025', x: 379, y: 430, width: 53, shore: [413.9, 430], office: [523.6, 307.9], west: true },
    { symbol: 'OSCR', name: 'Oscar Health', says: '$11.70B in sales, 2025', x: 452.9, y: 610, width: 99, shore: [494.9, 610], office: [537.8, 612.5], west: true },
    { symbol: 'C', name: 'Citigroup', says: '$85.23B in sales, 2025', x: 488.2, y: 640, width: 71, shore: [506, 640], office: [523, 652.8], west: true, great: true },
    { symbol: 'BNY', name: 'BNY', says: '$20.08B in sales, 2025', x: 471.2, y: 670, width: 34, shore: [516.8, 670], office: [546.4, 710.5], west: true, great: true },
    { symbol: 'GS', name: 'Goldman Sachs', says: '$58.28B in sales, 2025', x: 481.7, y: 700, width: 121, shore: [499.4, 700], office: [529.8, 716.6], west: true, great: true },
    { symbol: 'AXP', name: 'American Express', says: '$72.23B in sales, 2025', x: 493, y: 730, width: 140, shore: [511, 730], office: [532.6, 728.3], west: true, great: true },
    { symbol: 'MCO', name: 'Moody’s', says: '$7.72B in sales, 2025', x: 504.6, y: 760, width: 64, shore: [522.3, 760], office: [552.1, 719.5], west: true },
    { symbol: 'RL', name: 'Ralph Lauren', says: '$8.11B in sales, fiscal 2026', x: 717.2, y: 40, width: 100, shore: [702.2, 40], office: [574.6, 128.5] },
    { symbol: 'EL', name: 'Estée Lauder', says: '$15.05B in sales, fiscal 2026', x: 714.5, y: 70, width: 99, shore: [699.4, 70], office: [573.6, 134.7] },
    { symbol: 'NWSA', name: 'News Corp', says: '$9.03B in sales, fiscal 2026', x: 710.5, y: 100, width: 83, shore: [694.8, 100], office: [530.1, 214.4] },
    { symbol: 'BX', name: 'Blackstone', says: '$14.45B in sales, 2025', x: 704.8, y: 130, width: 85, shore: [688.8, 130], office: [601.9, 185.2] },
    { symbol: 'CL', name: 'Colgate-Palmolive', says: '$20.38B in sales, 2025', x: 701.7, y: 160, width: 140, shore: [687.2, 160], office: [588.4, 200.7] },
    { symbol: 'OMC', name: 'Omnicom', says: '$17.27B in sales, 2025', x: 697.8, y: 190, width: 74, shore: [682.9, 190], office: [589.2, 207.3] },
    { symbol: 'JPM', name: 'JPMorgan Chase', says: '$182.45B in sales, 2025', x: 695, y: 220, width: 129, shore: [680.7, 220], office: [585.4, 214.6], great: true },
    { symbol: 'TRV', name: 'Travelers', says: '$48.83B in sales, 2025', x: 694.2, y: 250, width: 72, shore: [680, 250], office: [611, 221.7], great: true },
    { symbol: 'MET', name: 'MetLife', says: '$77.08B in sales, 2025', x: 693.5, y: 280, width: 57, shore: [678.5, 280], office: [588.8, 239.2] },
    { symbol: 'FOXA', name: 'Fox', says: '$17.13B in sales, fiscal 2026', x: 692.7, y: 310, width: 27, shore: [677.6, 310], office: [530.1, 214.4] },
    { symbol: 'MRSH', name: 'Marsh', says: '$26.98B in sales, 2025', x: 703.5, y: 340, width: 48, shore: [686, 340], office: [541.1, 228.8], great: true },
    { symbol: 'TTWO', name: 'Take-Two', says: '$6.66B in sales, fiscal 2026', x: 720.4, y: 370, width: 73, shore: [701.3, 370], office: [533.5, 243.4] },
    { symbol: 'VZ', name: 'Verizon', says: '$138.19B in sales, 2025', x: 727.1, y: 400, width: 58, shore: [704.6, 400], office: [533.3, 258.4], great: true },
    { symbol: 'FLUT', name: 'Flutter', says: '$16.38B in sales, 2025', x: 765.4, y: 430, width: 51, shore: [744.7, 430], office: [587.3, 386.5] },
    { symbol: 'ED', name: 'Con Edison', says: '$16.92B in sales, 2025', x: 777.5, y: 460, width: 85, shore: [760, 460], office: [612.5, 449.8] },
    { symbol: 'SPGI', name: 'S&P Global', says: '$15.34B in sales, 2025', x: 665.1, y: 790, width: 87, shore: [633.9, 790], office: [621.4, 797.4], great: true },
  ],
}

export const PHONE: ChartData = {
  drawing: '/home-study/one-manhattan-phone.svg',
  width: 390,
  height: 640,
  bleed: 420,
  names: [
    { symbol: 'APO', name: 'Apollo', says: '$32.05B in sales, 2025', x: 77.4, y: 54, width: 37, shore: [95.3, 54], office: [190.5, 62.7], west: true },
    { symbol: 'MRSH', name: 'Marsh', says: '$26.98B in sales, 2025', x: 75.6, y: 108, width: 37, shore: [100.1, 108], office: [183.2, 110.9], west: true, great: true },
    { symbol: 'PFE', name: 'Pfizer', says: '$62.58B in sales, 2025', x: 76.8, y: 135, width: 34, shore: [93.8, 135], office: [122.8, 154.9], west: true, great: true },
    { symbol: 'BLK', name: 'BlackRock', says: '$24.22B in sales, 2025', x: 87.9, y: 162, width: 63, shore: [96, 162], office: [122.7, 159.3], west: true, great: true },
    { symbol: 'KKR', name: 'KKR', says: '$19.46B in sales, 2025', x: 82.7, y: 189, width: 25, shore: [98.7, 189], office: [122.6, 165.9], west: true },
    { symbol: 'C', name: 'Citigroup', says: '$85.23B in sales, 2025', x: 134, y: 324, width: 54, shore: [158, 324], office: [173.1, 346.4], west: true, great: true },
    { symbol: 'BNY', name: 'BNY', says: '$20.08B in sales, 2025', x: 144.1, y: 351, width: 26, shore: [167.9, 351], office: [186.1, 378.5], west: true, great: true },
    { symbol: 'GS', name: 'Goldman Sachs', says: '$58.28B in sales, 2025', x: 151.1, y: 378, width: 93, shore: [162.1, 378], office: [176.9, 381.9], west: true, great: true },
    { symbol: 'AXP', name: 'American Express', says: '$72.23B in sales, 2025', x: 162.7, y: 405, width: 107, shore: [172.2, 405], office: [178.5, 388.4], west: true, great: true },
    { symbol: 'EL', name: 'Estée Lauder', says: '$15.05B in sales, fiscal 2026', x: 279.5, y: 27, width: 76, shore: [270.5, 27], office: [201.2, 58.6] },
    { symbol: 'MS', name: 'Morgan Stanley', says: '$70.65B in sales, 2025', x: 275.2, y: 54, width: 92, shore: [265.6, 54], office: [161.8, 103], great: true },
    { symbol: 'OMC', name: 'Omnicom', says: '$17.27B in sales, 2025', x: 272.3, y: 81, width: 56, shore: [262.7, 81], office: [209.9, 99] },
    { symbol: 'TRV', name: 'Travelers', says: '$48.83B in sales, 2025', x: 268.9, y: 108, width: 55, shore: [260.7, 108], office: [222, 106.9], great: true },
    { symbol: 'JPM', name: 'JPMorgan Chase', says: '$182.45B in sales, 2025', x: 268.2, y: 135, width: 99, shore: [260, 135], office: [207.8, 103], great: true },
    { symbol: 'VZ', name: 'Verizon', says: '$138.19B in sales, 2025', x: 271.2, y: 162, width: 44, shore: [259.7, 162], office: [178.8, 127.4], great: true },
    { symbol: 'FLUT', name: 'Flutter', says: '$16.38B in sales, 2025', x: 283, y: 189, width: 39, shore: [272.1, 189], office: [208.8, 198.5] },
    { symbol: 'ED', name: 'Con Edison', says: '$16.92B in sales, 2025', x: 305.4, y: 216, width: 65, shore: [282.3, 216], office: [222.8, 233.7] },
    { symbol: 'SPGI', name: 'S&P Global', says: '$15.34B in sales, 2025', x: 246.9, y: 432, width: 67, shore: [231.7, 432], office: [227.8, 426.8], great: true },
  ],
}
