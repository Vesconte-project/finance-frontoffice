import type { City } from './city'

/**
 * The registered offices of the large companies around Paris. North is up, 73 units to a kilometre; on the phone 34.5.
 * `says` (city.ts): from each company's annual results of 2025. AXA gives its premiums and other revenues; TotalEnergies reports in
 * dollars, here after excise taxes. `great`: the nine largest reported profits of 2025. Offices: the LEI register and the
 * companies' own legal notices. All read on December 24, 2026.
 * TotalEnergies moves to 6 cours Michelet, Puteaux, by February 2027: then its square and its tie move too.
 */
export const PARIS: City = {
  id: 'paris',
  name: 'Paris',
  zone: 'Europe/Paris',
  title: 'Head offices around\u00A0Paris',
  profits: 'nine',
  along: 'y',
  number: {
    symbol: 'TTE',
    way: {
      desk: [[269, 104], ['beside', 300], ['beside', 'number'], ['number', 'number']],
      phone: [[35, 116], ['beside', 150], ['beside', 'number'], ['number', 'number']],
    },
  },
  words: 'left',
  desk: [
    { symbol: 'ENGI.PA', name: 'Engie', says: '€71.90B in sales, 2025', x: 384, y: 40, width: 42, tie: [[390, 40], [447.6, 27.9]], end: true },
    { symbol: 'RI.PA', name: 'Pernod Ricard', says: '€9.40B in sales, year to June 2026', x: 602.8, y: 64, width: 108, tie: [[635.8, 64], [934.4, 228.5]], end: true },
    { symbol: 'DG.PA', name: 'Vinci', says: '€74.60B in sales, 2025', x: 384, y: 70, width: 37, tie: [[390, 70], [402.1, 65.2]], end: true },
    { symbol: 'TTE', name: 'TotalEnergies', says: '$182.34B in sales, 2025', x: 384, y: 100, width: 107, tie: [[390, 100], [489.2, 101.9]], end: true, great: true },
    { symbol: 'SU.PA', name: 'Schneider', says: '€40.15B in sales, 2025', x: 120.2, y: 109.6, width: 77, tie: [[111.2, 109.6]] },
    { symbol: 'SGO.PA', name: 'Saint-Gobain', says: '€46.48B in sales, 2025', x: 384, y: 130, width: 100, tie: [[390, 130], [521.9, 128.4]], end: true },
    { symbol: 'GLE.PA', name: 'Société Générale', says: '€27.25B in revenue, 2025', x: 530, y: 154, width: 133, tie: [[558.2, 154], [965.6, 266.7]], end: true, great: true },
    { symbol: 'VIE.PA', name: 'Veolia', says: '€44.40B in sales, 2025', x: 505.8, y: 184, width: 47, tie: [[542.2, 184], [883.3, 257.5]], end: true },
    { symbol: 'SNY', name: 'Sanofi', says: '€43.63B in sales, 2025', x: 481.2, y: 214, width: 49, tie: [[519.5, 214], [729, 236.7]], end: true, great: true },
    { symbol: 'CAP.PA', name: 'Capgemini', says: '€22.46B in sales, 2025', x: 453.2, y: 244, width: 81, tie: [[499, 244], [758.2, 249.9]], end: true },
    { symbol: 'CS.PA', name: 'AXA', says: '€115.52B in premiums and other revenue, 2025', x: 424.8, y: 274, width: 33, tie: [[470.8, 274], [865.8, 279.2]], end: true, great: true },
    { symbol: 'AF.PA', name: 'Air France-KLM', says: '€33.01B in sales, 2025', x: 403, y: 304, width: 118, tie: [[426.2, 304], [868.7, 288.1]], end: true },
    { symbol: 'RMS.PA', name: 'Hermès', says: '€16.00B in sales, 2025', x: 389.5, y: 334, width: 60, tie: [[411.5, 334], [909, 299.2]], end: true },
    { symbol: 'AM.PA', name: 'Dassault Aviation', says: '€7.42B in sales, 2025', x: 374.8, y: 376.9, width: 132, tie: [[383.8, 376.9]], end: true },
    { symbol: 'MC.PA', name: 'LVMH', says: '€80.81B in sales, 2025', x: 369, y: 424, width: 45, tie: [[393, 424], [821, 319.6]], end: true, great: true },
    { symbol: 'RNO.PA', name: 'Renault', says: '€57.90B in sales, 2025', x: 369.5, y: 574, width: 59, tie: [[391.8, 574], [426.1, 608.2]], end: true },
    { symbol: 'ORA.PA', name: 'Orange', says: '€40.40B in sales, 2025', x: 593.1, y: 613.1, width: 55, tie: [[584.1, 611.1]], reach: [11.9, 18.1] },
    { symbol: 'HO.PA', name: 'Thales', says: '€22.14B in sales, 2025', x: 438.5, y: 691.3, width: 51, tie: [[447.5, 691.3]], end: true },
    { symbol: 'AI.PA', name: 'Air Liquide', says: '€26.94B in sales, 2025', x: 826.8, y: 359.4, width: 81, tie: [[817.8, 352.4]], halo: 2.4 },
    { symbol: 'OR.PA', name: 'L’Oréal', says: '€44.05B in sales, 2025', x: 977, y: 394, width: 56, tie: [[1007, 394], [917.4, 305.3]], end: true, great: true, halo: 4 },
    { symbol: 'KER.PA', name: 'Kering', says: '€14.68B in sales, 2025', x: 918.3, y: 457.9, width: 49, tie: [[909.3, 457.9]] },
    { symbol: 'BNP.PA', name: 'BNP Paribas', says: '€51.22B in revenue, 2025', x: 1118, y: 484, width: 97, tie: [[1141.8, 484], [995.6, 276.4]], end: true, great: true },
    { symbol: 'SAF.PA', name: 'Safran', says: '€31.33B in sales, 2025', x: 640.1, y: 547.8, width: 51, tie: [[631.1, 547.8]], great: true },
    { symbol: 'BN.PA', name: 'Danone', says: '€27.28B in sales, 2025', x: 1191, y: 574, width: 59, tie: [[1214.2, 574], [1024.7, 243.6]], end: true },
    { symbol: 'AC.PA', name: 'Accor', says: '€5.64B in sales, 2025', x: 634.1, y: 589.4, width: 44, tie: [[625.1, 589.4]], reach: [18.1, 11.9] },
    { symbol: 'EL.PA', name: 'EssilorLuxottica', says: '€28.49B in sales, 2025', x: 1297.2, y: 694, width: 121, tie: [[1324.8, 694], [1353.4, 644.3]], end: true },
    { symbol: 'ACA.PA', name: 'Crédit Agricole', says: '€28.08B in revenue, 2025', x: 881.8, y: 716, width: 115, tie: [[872.8, 716]], great: true },
  ],
  phone: [
    { symbol: 'BNP.PA', name: 'BNP Paribas', says: '€51.22B in revenue, 2025', x: 249.2, y: 58, width: 74, tie: [[271.2, 58], [369.7, 198.4]], end: true, great: true },
    { symbol: 'GLE.PA', name: 'Société Générale', says: '€27.25B in revenue, 2025', x: 194.9, y: 88, width: 102, tie: [[226.4, 88], [355.5, 193.9]], end: true, great: true },
    { symbol: 'TTE', name: 'TotalEnergies', says: '$182.34B in sales, 2025', x: 123.2, y: 116, width: 82, tie: [[130.4, 116]], end: true, great: true },
    { symbol: 'SNY', name: 'Sanofi', says: '€43.63B in sales, 2025', x: 140.8, y: 148, width: 38, tie: [[159.2, 148], [243.7, 179.7]], end: true, great: true },
    { symbol: 'CAP.PA', name: 'Capgemini', says: '€22.46B in sales, 2025', x: 116.8, y: 176, width: 62, tie: [[139.6, 176], [257.5, 185.9]], end: true },
    { symbol: 'CS.PA', name: 'AXA', says: '€115.52B in premiums and other revenue, 2025', x: 92.1, y: 204, width: 26, tie: [[107.8, 204], [308.4, 199.8]], end: true, great: true },
    { symbol: 'MC.PA', name: 'LVMH', says: '€80.81B in sales, 2025', x: 79, y: 232, width: 35, tie: [[92.2, 232], [287.2, 218.9]], end: true, great: true },
    { symbol: 'OR.PA', name: 'L’Oréal', says: '€44.05B in sales, 2025', x: 361.1, y: 258, width: 43, tie: [[378.8, 258], [332.7, 212.1]], end: true, great: true, reach: [13.9, 13.1] },
    { symbol: 'KER.PA', name: 'Kering', says: '€14.68B in sales, 2025', x: 321.7, y: 284.2, width: 38, tie: [[328.9, 284.2]], end: true, reach: [13.1, 13.9] },
    { symbol: 'SAF.PA', name: 'Safran', says: '€31.33B in sales, 2025', x: 204.6, y: 326.7, width: 39, tie: [[197.4, 326.7]], great: true },
    { symbol: 'RNO.PA', name: 'Renault', says: '€57.90B in sales, 2025', x: 71, y: 338, width: 45, tie: [[83.8, 338], [100.5, 355.3]], end: true },
    { symbol: 'ORA.PA', name: 'Orange', says: '€40.40B in sales, 2025', x: 182.4, y: 357.6, width: 42, tie: [[175.2, 356.6]] },
    { symbol: 'HO.PA', name: 'Thales', says: '€22.14B in sales, 2025', x: 103.5, y: 396.5, width: 39, tie: [[110.7, 394.5]], end: true },
    { symbol: 'ACA.PA', name: 'Crédit Agricole', says: '€28.08B in revenue, 2025', x: 304.5, y: 406.2, width: 88, tie: [[311.7, 406.2]], end: true, great: true },
  ],
}
