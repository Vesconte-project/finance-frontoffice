/**
 * What eight well-known companies earned, owed and paid out in the latest fiscal year each has
 * reported, USD millions, read from the SEC's XBRL company facts of one annual report each.
 *
 * `profit` is NetIncomeLoss. `debt` is long-term debt with its current part, plus commercial paper
 * and other short-term borrowings; leases are left out (Coca-Cola's long-term line may hold a few
 * finance leases it does not tell apart). `paid` is dividends plus share buybacks
 * from the cash flow statement. `sales` is the figure of the sales map.
 */
export type ComparedCompany = { name: string; ticker: string; cik: number; sales: number; profit: number; debt: number; paid: number; end: string; filed: string; accession: string }

export const COMPARED: readonly ComparedCompany[] = [
  { name: 'Nvidia', ticker: 'NVDA', cik: 1045810, sales: 215938, profit: 120067, debt: 8468, paid: 974 + 40086, end: '2026-01-25', filed: '2026-02-25', accession: '0001045810-26-000021' },
  { name: 'Visa', ticker: 'V', cik: 1403161, sales: 45903, profit: 23504, debt: 2716 + 19355, paid: 5112 + 20451, end: '2026-09-30', filed: '2026-11-05', accession: '0001403161-26-000134' },
  { name: 'Microsoft', ticker: 'MSFT', cik: 789019, sales: 331839, profit: 133749, debt: 9227 + 31067, paid: 26445 + 22271, end: '2026-06-30', filed: '2026-07-29', accession: '0001193125-26-323660' },
  { name: 'Apple', ticker: 'AAPL', cik: 320193, sales: 478834, profit: 132175, debt: 9906 + 68208 + 1997, paid: 15721 + 86390, end: '2026-09-26', filed: '2026-11-03', accession: '0000320193-26-000026' },
  { name: 'Coca-Cola', ticker: 'KO', cik: 21344, sales: 47941, profit: 13107, debt: 1822 + 42119 + 1495 + 56, paid: 8779 + 746, end: '2025-12-31', filed: '2026-02-20', accession: '0001628280-26-010047' },
  { name: 'Disney', ticker: 'DIS', cik: 1744489, sales: 102344, profit: 9899, debt: 7331 + 37142, paid: 2634 + 9000, end: '2026-10-03', filed: '2026-11-17', accession: '0001744489-26-000066' },
  { name: 'Nike', ticker: 'NKE', cik: 320187, sales: 46398, profit: 3108, debt: 2000 + 5942, paid: 2407 + 146, end: '2026-05-31', filed: '2026-07-15', accession: '0000320187-26-000088' },
  { name: 'Walmart', ticker: 'WMT', cik: 104169, sales: 713163, profit: 21893, debt: 3542 + 34624 + 6596, paid: 7507 + 8088, end: '2026-01-31', filed: '2026-03-13', accession: '0000104169-26-000055' },
]
