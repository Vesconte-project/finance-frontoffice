import { billions, BP } from '../atlas/accounts'
import type { City } from './city'

/** The site has one number for BP's sales: the one on its sheet of the atlas. */
const [BP_YEAR, BP_SALES] = BP[BP.length - 1]

/**
 * The head offices of London, those we could check. North is up, 90 units to a kilometre; on the phone 37.
 * `says` (city.ts): from annual reports filed with the SEC or the company's own results; the banks' total income, L&G's total
 * revenue, Aviva's general insurance premiums. BAE Systems: without its share of joint ventures. `great`: the eight largest
 * profits. Offices: SEC records and the LEI register. All read on December 24, 2026.
 * HSBC is to move to 81 Newgate Street in the spring of 2027: then its square and its tie move too.
 */
export const LONDON: City = {
  id: 'london',
  name: 'London',
  zone: 'Europe/London',
  title: 'Head offices in\u00A0London',
  profits: 'eight',
  along: 'x',
  number: {
    symbol: 'SHEL',
    way: {
      desk: [[643, 730], ['number', 'number']],
      phone: [[83, 438], ['beside', 466], ['beside', 'number'], ['number', 'number']],
    },
  },
  desk: [
    { symbol: 'MKS.L', name: 'Marks & Spencer', says: '£17.27B in sales, year to March 2026', x: 254, y: 610, width: 129, tie: [[246, 610], [246, 569], [225.8, 206.2]] },
    { symbol: 'ANTO.L', name: 'Antofagasta', says: '$8.62B in sales, 2025', x: 384, y: 640, width: 92, tie: [[392, 640], [392, 537], [380.5, 295.9]], end: true },
    { symbol: 'DEO', name: 'Diageo', says: '$19.64B in sales, year to June 2026', x: 405, y: 670, width: 53, tie: [[413, 670], [413, 537], [448.3, 245.8]], end: true },
    { symbol: 'RIO', name: 'Rio Tinto', says: '$57.64B in sales, 2025', x: 442, y: 670, width: 69, tie: [[434, 670], [434, 543], [474.5, 311.9]], great: true },
    { symbol: 'BP', name: 'BP', says: `$${billions(BP_SALES, 2)}B in sales, ${BP_YEAR}`, x: 460, y: 640, width: 21, tie: [[452, 640], [452, 544], [479.4, 314.8]] },
    { symbol: 'BA.L', name: 'BAE Systems', says: '£28.34B in sales, 2025', x: 478, y: 610, width: 101, tie: [[470, 610], [470, 541], [481.7, 333.6]] },
    { symbol: 'GSK', name: 'GSK', says: '£32.67B in sales, 2025', x: 518, y: 580, width: 33, tie: [[510, 580], [510, 514], [518.4, 226.9]], great: true },
    { symbol: 'RELX', name: 'RELX', says: '£9.59B in sales, 2025', x: 536, y: 550, width: 40, tie: [[528, 550], [528, 488], [528.9, 317.7]] },
    { symbol: 'SHEL', name: 'Shell', says: '$266.89B in sales, 2025', x: 596, y: 730, width: 39, tie: [[588, 730], [588, 355.3]], great: true },
    { symbol: 'BTI', name: 'British American Tobacco', says: '£25.61B in sales, 2025', x: 618, y: 700, width: 200, tie: [[610, 700], [610, 287], [611.6, 275.7]], great: true },
    { symbol: 'RR.L', name: 'Rolls-Royce', says: '£21.21B in sales, 2025', x: 644, y: 670, width: 93, tie: [[636, 670], [636, 285], [557.5, 43.3]], great: true },
    { symbol: 'UL', name: 'Unilever', says: '€50.50B in sales, 2025', x: 672, y: 640, width: 65, tie: [[664, 640], [664, 284], [660.9, 275.7]], great: true },
    { symbol: 'SBRY.L', name: 'Sainsbury’s', says: '£33.65B in sales, year to February 2026', x: 696, y: 610, width: 88, tie: [[688, 610], [688, 284], [669.3, 199.8]] },
    { symbol: 'LSEG.L', name: 'London Stock Exchange', says: '£9.35B in revenue, 2025', x: 719, y: 580, width: 181, tie: [[711, 580], [711, 286], [698.5, 242.4]] },
    { symbol: 'STAN.L', name: 'Standard Chartered', says: '$20.94B in revenue, 2025', x: 752, y: 550, width: 150, tie: [[744, 550], [744, 297], [749.8, 226.6]] },
    { symbol: 'LGEN.L', name: 'Legal & General', says: '£10.46B in revenue, 2025', x: 774, y: 520, width: 120, tie: [[766, 520], [766, 303], [754.2, 220.3]] },
    { symbol: 'LYG', name: 'Lloyds', says: '£19.42B in revenue, 2025', x: 798, y: 490, width: 49, tie: [[790, 490], [790, 307], [795.7, 234.7]] },
    { symbol: 'WTW', name: 'WTW', says: '$9.71B in revenue, 2025', x: 819, y: 460, width: 40, tie: [[811, 460], [811, 311], [808, 264.7]] },
    { symbol: 'AV.L', name: 'Aviva', says: '£14.15B in general insurance premiums, 2025', x: 846, y: 430, width: 41, tie: [[838, 430], [838, 322], [830.6, 263.9]] },
    { symbol: 'BT-A.L', name: 'BT', says: '£19.65B in sales, year to March 2026', x: 876, y: 400, width: 21, tie: [[868, 400], [868, 342], [869.1, 250.4]] },
    { symbol: 'HSBC', name: 'HSBC', says: '$68.27B in revenue, 2025', x: 1098, y: 400, width: 44, tie: [[1106, 400], [1207.6, 338.7]], end: true, great: true },
    { symbol: 'BARC.L', name: 'Barclays', says: '£29.14B in revenue, 2025', x: 1098, y: 430, width: 67, tie: [[1106, 430], [1226.9, 341.7]], end: true, great: true },
  ],
  phone: [
    { symbol: 'RIO', name: 'Rio Tinto', says: '$57.64B in sales, 2025', x: 24, y: 384, width: 53, tie: [[18, 384], [18, 322.3], [36.4, 228.1]], great: true },
    { symbol: 'GSK', name: 'GSK', says: '£32.67B in sales, 2025', x: 50, y: 357, width: 26, tie: [[44, 357], [44, 318.6], [54.4, 193.2]], great: true },
    { symbol: 'SHEL', name: 'Shell', says: '$266.89B in sales, 2025', x: 89, y: 438, width: 30, tie: [[83, 438], [83, 246]], great: true },
    { symbol: 'BTI', name: 'British American Tobacco', says: '£25.61B in sales, 2025', x: 98, y: 411, width: 153, tie: [[92, 411], [92, 217.9], [92.7, 213.2]], great: true },
    { symbol: 'RR.L', name: 'Rolls-Royce', says: '£21.21B in sales, 2025', x: 110, y: 384, width: 71, tie: [[104, 384], [104, 217.1], [70.5, 117.7]], great: true },
    { symbol: 'UL', name: 'Unilever', says: '€50.50B in sales, 2025', x: 122, y: 357, width: 50, tie: [[116, 357], [116, 216.7], [113, 213.2]], great: true },
    { symbol: 'LSEG.L', name: 'London Stock Exchange', says: '£9.35B in revenue, 2025', x: 142, y: 330, width: 139, tie: [[136, 330], [136, 217.9], [128.5, 199.6]] },
    { symbol: 'LYG', name: 'Lloyds', says: '£19.42B in revenue, 2025', x: 173, y: 303, width: 38, tie: [[167, 303], [167, 226.1], [168.4, 196.4]] },
    { symbol: 'BT-A.L', name: 'BT', says: '£19.65B in sales, year to March 2026', x: 204, y: 276, width: 16, tie: [[198, 276], [198, 240.5], [198.6, 202.8]] },
    { symbol: 'HSBC', name: 'HSBC', says: '$68.27B in revenue, 2025', x: 287, y: 276, width: 34, tie: [[293, 276], [337.8, 239.1]], end: true, great: true },
    { symbol: 'BARC.L', name: 'Barclays', says: '£29.14B in revenue, 2025', x: 287, y: 303, width: 51, tie: [[293, 303], [345.7, 240.4]], end: true, great: true },
  ],
}
