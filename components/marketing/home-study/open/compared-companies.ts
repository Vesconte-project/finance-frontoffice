/**
 * Nine large companies in the latest fiscal year each has reported, USD millions, from the SEC's
 * XBRL company facts (10-K). `sales` is `Revenues` or
 * `RevenueFromContractWithCustomerExcludingAssessedTax`, whichever is the statement's total;
 * `profit` is `NetIncomeLoss`; `dividends` is the cash paid to common shareholders in the year;
 * `debt` is what the balance sheet shows as borrowed at the year's end, short and long term, with
 * commercial paper. Leases a company lists on lines of their own are not in it.
 */
export type ComparedCompany = {
  name: string
  ticker: string
  sales: number
  profit: number
  debt: number
  dividends: number
  /** The last day of the fiscal year. */
  end: string
  filed: string
  accession: string
}

export const COMPARED_COMPANIES: readonly ComparedCompany[] = [
  { name: 'Nvidia', ticker: 'NVDA', sales: 215938, profit: 120067, debt: 7469 + 999, dividends: 974, end: '2026-01-25', filed: '2026-02-25', accession: '0001045810-26-000021' },
  { name: 'Visa', ticker: 'V', sales: 45903, profit: 23504, debt: 19355 + 2716, dividends: 5112, end: '2026-09-30', filed: '2026-11-05', accession: '0001403161-26-000134' },
  { name: 'Microsoft', ticker: 'MSFT', sales: 331839, profit: 133749, debt: 31067 + 9227, dividends: 26445, end: '2026-06-30', filed: '2026-07-29', accession: '0001193125-26-323660' },
  { name: 'Johnson & Johnson', ticker: 'JNJ', sales: 94193, profit: 26804, debt: 39438 + 8500, dividends: 12381, end: '2025-12-28', filed: '2026-02-11', accession: '0000200406-26-000016' },
  { name: 'Apple', ticker: 'AAPL', sales: 478834, profit: 132175, debt: 68208 + 9906 + 1997, dividends: 15721, end: '2026-09-26', filed: '2026-11-03', accession: '0000320193-26-000026' },
  { name: 'Coca-Cola', ticker: 'KO', sales: 47941, profit: 13107, debt: 42119 + 1822 + 1551, dividends: 8779, end: '2025-12-31', filed: '2026-02-20', accession: '0001628280-26-010047' },
  { name: 'Disney', ticker: 'DIS', sales: 102344, profit: 9899, debt: 37142 + 7331, dividends: 2634, end: '2026-10-03', filed: '2026-11-17', accession: '0001744489-26-000066' },
  { name: 'Starbucks', ticker: 'SBUX', sales: 37910.6, profit: 2526.7, debt: 11777.9 + 1499, dividends: 2824.7, end: '2026-09-27', filed: '2026-11-12', accession: '0000829224-26-000162' },
  { name: 'Walmart', ticker: 'WMT', sales: 713163, profit: 21893, debt: 34624 + 3542 + 6596, dividends: 7507, end: '2026-01-31', filed: '2026-03-13', accession: '0000104169-26-000055' },
]
