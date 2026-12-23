/**
 * Apple's dividends declared per share in each full fiscal year since they began in 2012, US
 * dollars, from the SEC's XBRL company facts (CIK 0000320193, CommonStockDividendsPerShareDeclared,
 * 10-K). 2018 to 2026 are as filed after the four-for-one split of August 2020; 2013 to 2017 are
 * the filed $1.64, $1.82, $1.98, $2.18 and $2.40 divided by four.
 */
export const APPLE_DIVIDENDS_PER_SHARE: readonly { fiscalYear: number; paid: number }[] = [
  { fiscalYear: 2013, paid: 1.64 / 4 },
  { fiscalYear: 2014, paid: 1.82 / 4 },
  { fiscalYear: 2015, paid: 1.98 / 4 },
  { fiscalYear: 2016, paid: 2.18 / 4 },
  { fiscalYear: 2017, paid: 2.4 / 4 },
  { fiscalYear: 2018, paid: 0.68 },
  { fiscalYear: 2019, paid: 0.75 },
  { fiscalYear: 2020, paid: 0.795 },
  { fiscalYear: 2021, paid: 0.85 },
  { fiscalYear: 2022, paid: 0.9 },
  { fiscalYear: 2023, paid: 0.94 },
  { fiscalYear: 2024, paid: 0.98 },
  { fiscalYear: 2025, paid: 1.02 },
  { fiscalYear: 2026, paid: 1.06 },
]
