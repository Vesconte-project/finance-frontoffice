/**
 * Sales and net profit of ten large companies for the latest fiscal year each has reported, USD
 * millions, from the SEC's XBRL frames: `NetIncomeLoss` for the profit and, for the sales, the
 * larger of `Revenues` and `RevenueFromContractWithCustomerExcludingAssessedTax`, both over the
 * same fiscal year. `end` is the fiscal year end; `accession` is the report the sales are read from.
 */
export type KeptCompany = { name: string; ticker: string; sales: number; profit: number; end: string; accession: string }

export const KEPT_COMPANIES: readonly KeptCompany[] = [
  { name: 'Nvidia', ticker: 'NVDA', sales: 215938, profit: 120067, end: '2026-01-25', accession: '0001045810-26-000021' },
  { name: 'Visa', ticker: 'V', sales: 45903, profit: 23504, end: '2026-09-30', accession: '0001403161-26-000134' },
  { name: 'Microsoft', ticker: 'MSFT', sales: 331839, profit: 133749, end: '2026-06-30', accession: '0001193125-26-323660' },
  { name: 'McDonald’s', ticker: 'MCD', sales: 26885, profit: 8563, end: '2025-12-31', accession: '0000063908-26-000035' },
  { name: 'Apple', ticker: 'AAPL', sales: 478834, profit: 132175, end: '2026-09-26', accession: '0000320193-26-000026' },
  { name: 'Coca-Cola', ticker: 'KO', sales: 47941, profit: 13107, end: '2025-12-31', accession: '0001628280-26-010047' },
  { name: 'Disney', ticker: 'DIS', sales: 102344, profit: 9899, end: '2026-10-03', accession: '0001744489-26-000066' },
  { name: 'Nike', ticker: 'NKE', sales: 46398, profit: 3108, end: '2026-05-31', accession: '0000320187-26-000088' },
  { name: 'Tesla', ticker: 'TSLA', sales: 94827, profit: 3855, end: '2025-12-31', accession: '0001628280-26-003952' },
  { name: 'Walmart', ticker: 'WMT', sales: 713163, profit: 21893, end: '2026-01-31', accession: '0000104169-26-000055' },
]
