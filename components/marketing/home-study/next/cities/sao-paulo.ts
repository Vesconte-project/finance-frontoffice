import type { City } from './city'

/**
 * The head offices of São Paulo and of Osasco beside it. East is up (88 degrees), 58 units to a kilometre; on the phone 30: so the
 * river Pinheiros crosses the picture as a wave, with the Faria Lima offices on its crest.
 * `says` (city.ts): from each company's yearly accounts of 2025 in the regulator's open file (CVM, DFP); the banks' and Porto's
 * revenue: Itaú's operating revenues, Bradesco's total revenue, Santander's total income, by their own reports; Nu reports in
 * dollars. `great`: the six largest reported profits of 2025. Offices: the regulator's register (CVM, FCA 2026) and SEC records,
 * placed by the city's register of lots. All read on December 24, 2026.
 * Not here, and why. By seat: Suzano (Salvador), JBS N.V. (Amstelveen), BTG Pactual and Raízen (Rio), Magazine Luiza (Franca). Suzano
 * Holding and Metalúrgica Gerdau hold only a company that is counted elsewhere. Outside the picture: Assaí, Rede D'Or.
 * Ambev and Simpar have one building: Ambev's square stands on it, Simpar's beside it.
 */
export const SAO_PAULO: City = {
  id: 'sao-paulo',
  name: 'São Paulo',
  zone: 'America/Sao_Paulo',
  along: 'x',
  number: {
    symbol: 'ITUB',
    way: {
      desk: [[846.7, 41], [846.7, 'number'], ['number', 'number']],
      phone: [[357.3, 31], [357.3, 'number'], ['after', 'number']],
    },
  },
  desk: [
    { symbol: 'VIV', name: 'Vivo', says: 'R$59.60B in sales, 2025', x: 688, y: 410, width: 32, tie: [[680, 410], [680, 377], [668, 356.1]], waits: true },
    { symbol: 'BHIA3.SA', name: 'Casas Bahia', says: 'R$29.20B in sales, 2025', x: 664, y: 440, width: 92, tie: [[656, 440], [656, 374], [654.8, 357.4]], waits: true },
    { symbol: 'CSAN3.SA', name: 'Cosan', says: 'R$40.42B in sales, 2025', x: 628, y: 470, width: 47, tie: [[620, 470], [620, 360], [565.9, 268.3]], waits: true },
    { symbol: 'BSBR', name: 'Santander Brasil', says: 'R$75.00B in revenue, 2025', x: 597, y: 500, width: 130, tie: [[589, 500], [589, 347], [565.5, 317.9]], great: true, waits: true },
    { symbol: 'SIMH3.SA', name: 'Simpar', says: 'R$43.53B in sales, 2025', x: 560, y: 530, width: 54, tie: [[552, 530], [552, 333], [546.6, 211.8]], waits: true },
    { symbol: 'ABEV', name: 'Ambev', says: 'R$88.24B in sales, 2025', x: 544, y: 560, width: 54, tie: [[536, 560], [536, 331], [538.6, 211.8]], great: true },
    { symbol: 'SID', name: 'CSN', says: 'R$44.80B in sales, 2025', x: 528, y: 590, width: 32, tie: [[520, 590], [520, 333], [527.6, 278.3]] },
    { symbol: 'GGB', name: 'Gerdau', says: 'R$69.86B in sales, 2025', x: 436, y: 590, width: 56, tie: [[444, 590], [444, 385], [441.1, 352.2]], end: true },
    { symbol: 'BAK', name: 'Braskem', says: 'R$70.72B in sales, 2025', x: 421.6, y: 560, width: 68, tie: [[429.6, 560], [429.5, 394]], end: true, waits: true },
    { symbol: 'SBS', name: 'Sabesp', says: 'R$38.09B in sales, 2025', x: 378, y: 530, width: 57, tie: [[386, 530], [386, 404], [374.2, 366.9]], end: true, great: true, waits: true },
    { symbol: 'ITUB', name: 'Itaú Unibanco', says: 'R$167.78B in revenue, 2025', x: 855.7, y: 37.3, width: 110, tie: [[846.7, 37.3]], great: true, inland: true },
    { symbol: 'MBRF3.SA', name: 'MBRF', says: 'R$163.96B in sales, 2025', x: 247, y: 652, width: 45, tie: [[239, 652], [239, 560.9]], waits: true },
    { symbol: 'RADL3.SA', name: 'RD Saúde', says: 'R$44.25B in sales, 2025', x: 423.2, y: 620.7, width: 74, tie: [[414.2, 620.7]], waits: true },
    { symbol: 'BBD', name: 'Bradesco', says: 'R$137.68B in revenue, 2025', x: 275, y: 771.6, width: 73, tie: [[266, 771.6]], great: true },
    { symbol: 'NU', name: 'Nu Holdings', says: '$16.3B in revenue, 2025', x: 376.2, y: 216.3, width: 95, tie: [[367.2, 216.3]], great: true, inland: true },
    { symbol: 'UGP', name: 'Ultrapar', says: 'R$142.37B in sales, 2025', x: 381.3, y: 36.9, width: 63, tie: [[372.3, 36.9]], inland: true, waits: true },
    { symbol: 'PSSA3.SA', name: 'Porto', says: 'R$40.88B in revenue, 2025', x: 213.6, y: 26.7, width: 42, tie: [[204.6, 26.7]], inland: true, waits: true },
  ],
  phone: [
    { symbol: 'VIV', name: 'Vivo', says: 'R$59.60B in sales, 2025', x: 277, y: 240, width: 25, tie: [[270, 240], [270, 206], [264.9, 193.1]], waits: true },
    { symbol: 'CSAN3.SA', name: 'Cosan', says: 'R$40.42B in sales, 2025', x: 257, y: 267, width: 36, tie: [[250, 267], [250, 198], [212.1, 147.7]], waits: true },
    { symbol: 'BSBR', name: 'Santander Brasil', says: 'R$75.00B in revenue, 2025', x: 233, y: 294, width: 99, tie: [[226, 294], [226, 190], [211.9, 173.4]], great: true, waits: true },
    { symbol: 'ABEV', name: 'Ambev', says: 'R$88.24B in sales, 2025', x: 211, y: 321, width: 42, tie: [[204, 321], [204, 182], [198, 118.5]], great: true },
    { symbol: 'SID', name: 'CSN', says: 'R$44.80B in sales, 2025', x: 193, y: 348, width: 25, tie: [[186, 348], [186, 186], [192.3, 152.9]] },
    { symbol: 'GGB', name: 'Gerdau', says: 'R$69.86B in sales, 2025', x: 167, y: 375, width: 43, tie: [[160, 375], [160, 204], [147.6, 191.1]] },
    { symbol: 'BAK', name: 'Braskem', says: 'R$70.72B in sales, 2025', x: 140, y: 290, width: 52, tie: [[147, 290], [147, 224], [141.6, 212.8]], end: true, waits: true },
    { symbol: 'ITUB', name: 'Itaú Unibanco', says: 'R$167.78B in revenue, 2025', x: 350.1, y: 28.3, width: 84, tie: [[357.3, 28.3]], end: true, great: true, inland: true },
    { symbol: 'MBRF3.SA', name: 'MBRF', says: 'R$163.96B in sales, 2025', x: 50, y: 360, width: 35, tie: [[43, 360], [43, 299.1]], waits: true },
    { symbol: 'RADL3.SA', name: 'RD Saúde', says: 'R$44.25B in sales, 2025', x: 126.5, y: 330, width: 57, tie: [[133.7, 330]], end: true, waits: true },
    { symbol: 'BBD', name: 'Bradesco', says: 'R$137.68B in revenue, 2025', x: 64.2, y: 408.1, width: 56, tie: [[57, 408.1]], great: true },
    { symbol: 'NU', name: 'Nu Holdings', says: '$16.3B in revenue, 2025', x: 102.2, y: 120.8, width: 72, tie: [[109.4, 120.8]], end: true, great: true, inland: true },
    { symbol: 'SBS', name: 'Sabesp', says: 'R$38.09B in sales, 2025', x: 105.8, y: 198.7, width: 44, tie: [[113, 198.7]], end: true, great: true, inland: true, waits: true },
    { symbol: 'UGP', name: 'Ultrapar', says: 'R$142.37B in sales, 2025', x: 119.2, y: 28, width: 48, tie: [[112, 28]], inland: true, waits: true },
    { symbol: 'PSSA3.SA', name: 'Porto', says: 'R$40.88B in revenue, 2025', x: 32.5, y: 22.8, width: 32, tie: [[25.3, 22.8]], inland: true, waits: true },
  ],
}
