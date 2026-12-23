/**
 * Apple's consolidated statements of operations as filed with the SEC, fiscal
 * years 2007 to 2026, USD millions. Read from the SEC's XBRL company facts
 * (CIK 0000320193). Each year names the first filing that reports the figures
 * shown; 2007 to 2009 are the restated figures of the amended 10-K. In every
 * year the lines add up to the filed subtotals.
 */
export type FiledYear = {
  fiscalYear: number
  periodEnd: string
  form: '10-K' | '10-K/A'
  filed: string
  accession: string
  sales: number
  costOfSales: number
  grossProfit: number
  research: number
  selling: number
  operatingIncome: number
  otherIncome: number
  incomeTax: number
  netIncome: number
}

export const APPLE_YEARS: readonly FiledYear[] = [
  { fiscalYear: 2007, periodEnd: '2007-09-29', form: '10-K/A', filed: '2010-01-25', accession: '0001193125-10-012091', sales: 24578, costOfSales: 16426, grossProfit: 8152, research: 782, selling: 2963, operatingIncome: 4407, otherIncome: 599, incomeTax: 1511, netIncome: 3495 },
  { fiscalYear: 2008, periodEnd: '2008-09-27', form: '10-K/A', filed: '2010-01-25', accession: '0001193125-10-012091', sales: 37491, costOfSales: 24294, grossProfit: 13197, research: 1109, selling: 3761, operatingIncome: 8327, otherIncome: 620, incomeTax: 2828, netIncome: 6119 },
  { fiscalYear: 2009, periodEnd: '2009-09-26', form: '10-K/A', filed: '2010-01-25', accession: '0001193125-10-012091', sales: 42905, costOfSales: 25683, grossProfit: 17222, research: 1333, selling: 4149, operatingIncome: 11740, otherIncome: 326, incomeTax: 3831, netIncome: 8235 },
  { fiscalYear: 2010, periodEnd: '2010-09-25', form: '10-K', filed: '2010-10-27', accession: '0001193125-10-238044', sales: 65225, costOfSales: 39541, grossProfit: 25684, research: 1782, selling: 5517, operatingIncome: 18385, otherIncome: 155, incomeTax: 4527, netIncome: 14013 },
  { fiscalYear: 2011, periodEnd: '2011-09-24', form: '10-K', filed: '2011-10-26', accession: '0001193125-11-282113', sales: 108249, costOfSales: 64431, grossProfit: 43818, research: 2429, selling: 7599, operatingIncome: 33790, otherIncome: 415, incomeTax: 8283, netIncome: 25922 },
  { fiscalYear: 2012, periodEnd: '2012-09-29', form: '10-K', filed: '2012-10-31', accession: '0001193125-12-444068', sales: 156508, costOfSales: 87846, grossProfit: 68662, research: 3381, selling: 10040, operatingIncome: 55241, otherIncome: 522, incomeTax: 14030, netIncome: 41733 },
  { fiscalYear: 2013, periodEnd: '2013-09-28', form: '10-K', filed: '2013-10-30', accession: '0001193125-13-416534', sales: 170910, costOfSales: 106606, grossProfit: 64304, research: 4475, selling: 10830, operatingIncome: 48999, otherIncome: 1156, incomeTax: 13118, netIncome: 37037 },
  { fiscalYear: 2014, periodEnd: '2014-09-27', form: '10-K', filed: '2014-10-27', accession: '0001193125-14-383437', sales: 182795, costOfSales: 112258, grossProfit: 70537, research: 6041, selling: 11993, operatingIncome: 52503, otherIncome: 980, incomeTax: 13973, netIncome: 39510 },
  { fiscalYear: 2015, periodEnd: '2015-09-26', form: '10-K', filed: '2015-10-28', accession: '0001193125-15-356351', sales: 233715, costOfSales: 140089, grossProfit: 93626, research: 8067, selling: 14329, operatingIncome: 71230, otherIncome: 1285, incomeTax: 19121, netIncome: 53394 },
  { fiscalYear: 2016, periodEnd: '2016-09-24', form: '10-K', filed: '2016-10-26', accession: '0001628280-16-020309', sales: 215639, costOfSales: 131376, grossProfit: 84263, research: 10045, selling: 14194, operatingIncome: 60024, otherIncome: 1348, incomeTax: 15685, netIncome: 45687 },
  { fiscalYear: 2017, periodEnd: '2017-09-30', form: '10-K', filed: '2017-11-03', accession: '0000320193-17-000070', sales: 229234, costOfSales: 141048, grossProfit: 88186, research: 11581, selling: 15261, operatingIncome: 61344, otherIncome: 2745, incomeTax: 15738, netIncome: 48351 },
  { fiscalYear: 2018, periodEnd: '2018-09-29', form: '10-K', filed: '2018-11-05', accession: '0000320193-18-000145', sales: 265595, costOfSales: 163756, grossProfit: 101839, research: 14236, selling: 16705, operatingIncome: 70898, otherIncome: 2005, incomeTax: 13372, netIncome: 59531 },
  { fiscalYear: 2019, periodEnd: '2019-09-28', form: '10-K', filed: '2019-10-31', accession: '0000320193-19-000119', sales: 260174, costOfSales: 161782, grossProfit: 98392, research: 16217, selling: 18245, operatingIncome: 63930, otherIncome: 1807, incomeTax: 10481, netIncome: 55256 },
  { fiscalYear: 2020, periodEnd: '2020-09-26', form: '10-K', filed: '2020-10-30', accession: '0000320193-20-000096', sales: 274515, costOfSales: 169559, grossProfit: 104956, research: 18752, selling: 19916, operatingIncome: 66288, otherIncome: 803, incomeTax: 9680, netIncome: 57411 },
  { fiscalYear: 2021, periodEnd: '2021-09-25', form: '10-K', filed: '2021-10-29', accession: '0000320193-21-000105', sales: 365817, costOfSales: 212981, grossProfit: 152836, research: 21914, selling: 21973, operatingIncome: 108949, otherIncome: 258, incomeTax: 14527, netIncome: 94680 },
  { fiscalYear: 2022, periodEnd: '2022-09-24', form: '10-K', filed: '2022-10-28', accession: '0000320193-22-000108', sales: 394328, costOfSales: 223546, grossProfit: 170782, research: 26251, selling: 25094, operatingIncome: 119437, otherIncome: -334, incomeTax: 19300, netIncome: 99803 },
  { fiscalYear: 2023, periodEnd: '2023-09-30', form: '10-K', filed: '2023-11-03', accession: '0000320193-23-000106', sales: 383285, costOfSales: 214137, grossProfit: 169148, research: 29915, selling: 24932, operatingIncome: 114301, otherIncome: -565, incomeTax: 16741, netIncome: 96995 },
  { fiscalYear: 2024, periodEnd: '2024-09-28', form: '10-K', filed: '2024-11-01', accession: '0000320193-24-000123', sales: 391035, costOfSales: 210352, grossProfit: 180683, research: 31370, selling: 26097, operatingIncome: 123216, otherIncome: 269, incomeTax: 29749, netIncome: 93736 },
  { fiscalYear: 2025, periodEnd: '2025-09-27', form: '10-K', filed: '2025-10-31', accession: '0000320193-25-000079', sales: 416161, costOfSales: 220960, grossProfit: 195201, research: 34550, selling: 27601, operatingIncome: 133050, otherIncome: -321, incomeTax: 20719, netIncome: 112010 },
  { fiscalYear: 2026, periodEnd: '2026-09-26', form: '10-K', filed: '2026-11-03', accession: '0000320193-26-000026', sales: 478834, costOfSales: 245232, grossProfit: 233602, research: 45765, selling: 29774, operatingIncome: 158063, otherIncome: 1174, incomeTax: 27062, netIncome: 132175 },
]

/** Cash flow and balance sheet from the same filings, USD millions. `cash` is cash and all marketable securities; `debt` is term debt and commercial paper. */
export type OwnersYear = { fiscalYear: number; dividends: number; buybacks: number; cash: number; debt: number }

export const APPLE_OWNERS: readonly OwnersYear[] = [
  { fiscalYear: 2015, dividends: 11561, buybacks: 35253, cash: 205666, debt: 64328 },
  { fiscalYear: 2016, dividends: 12150, buybacks: 29722, cash: 237585, debt: 87032 },
  { fiscalYear: 2017, dividends: 12769, buybacks: 32900, cash: 268895, debt: 115680 },
  { fiscalYear: 2018, dividends: 13712, buybacks: 72738, cash: 237100, debt: 114483 },
  { fiscalYear: 2019, dividends: 14119, buybacks: 66897, cash: 205898, debt: 108047 },
  { fiscalYear: 2020, dividends: 14081, buybacks: 72358, cash: 191830, debt: 112436 },
  { fiscalYear: 2021, dividends: 14467, buybacks: 85971, cash: 190516, debt: 124719 },
  { fiscalYear: 2022, dividends: 14841, buybacks: 89402, cash: 169109, debt: 120069 },
  { fiscalYear: 2023, dividends: 15025, buybacks: 77550, cash: 162099, debt: 111088 },
  { fiscalYear: 2024, dividends: 15234, buybacks: 94949, cash: 156650, debt: 106629 },
  { fiscalYear: 2025, dividends: 15421, buybacks: 90711, cash: 132420, debt: 98657 },
  { fiscalYear: 2026, dividends: 15721, buybacks: 86390, cash: 136935, debt: 80111 },
]
