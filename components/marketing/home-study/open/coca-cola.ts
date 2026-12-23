/**
 * What Coca-Cola earned and paid for one share in each year, US dollars, from the SEC's XBRL
 * company facts (CIK 0000021344): `EarningsPerShareDiluted` and
 * `CommonStockDividendsPerShareCashPaid`, 10-K. 2010 and 2011 are the figures the 2012 report
 * restates for the two-for-one split of August 2012, so every year counts the same share.
 */
export type ShareYear = { year: number; earned: number; paid: number }

export const COCA_COLA_YEARS: readonly ShareYear[] = [
  { year: 2010, earned: 2.53, paid: 0.88 },
  { year: 2011, earned: 1.85, paid: 0.94 },
  { year: 2012, earned: 1.97, paid: 1.02 },
  { year: 2013, earned: 1.9, paid: 1.12 },
  { year: 2014, earned: 1.6, paid: 1.22 },
  { year: 2015, earned: 1.67, paid: 1.32 },
  { year: 2016, earned: 1.49, paid: 1.4 },
  { year: 2017, earned: 0.29, paid: 1.48 },
  { year: 2018, earned: 1.5, paid: 1.56 },
  { year: 2019, earned: 2.07, paid: 1.6 },
  { year: 2020, earned: 1.79, paid: 1.64 },
  { year: 2021, earned: 2.25, paid: 1.68 },
  { year: 2022, earned: 2.19, paid: 1.76 },
  { year: 2023, earned: 2.47, paid: 1.84 },
  { year: 2024, earned: 2.46, paid: 1.94 },
  { year: 2025, earned: 3.04, paid: 2.04 },
]

/** The latest of those reports. */
export const COCA_COLA_FILED = '2026-02-20'
