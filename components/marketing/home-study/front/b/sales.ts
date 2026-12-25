/**
 * Freeport-McMoRan's revenue as the company's page draws it (Fundamentals, "Revenue"): in billions of dollars, by quarter
 * where the page has the quarters, and the amount it writes over each year. Read from the page on December 25, 2026.
 */
export const LAST = '$25.92B'
export const SALES: readonly { year: number; says: string; parts: readonly number[] }[] = [
  { year: 2011, says: '$20.9B', parts: [20.88] },
  { year: 2012, says: '$18.0B', parts: [18.01] },
  { year: 2013, says: '$20.9B', parts: [4.58, 4.29, 6.17, 5.88] },
  { year: 2014, says: '$20.0B', parts: [20.0] },
  { year: 2015, says: '$14.6B', parts: [3.77, 3.94, 3.38, 3.52] },
  { year: 2016, says: '$14.8B', parts: [3.24, 3.33, 3.88, 4.38] },
  { year: 2017, says: '$16.4B', parts: [3.34, 3.71, 4.31, 5.04] },
  { year: 2018, says: '$18.6B', parts: [4.87, 5.17, 4.91, 3.68] },
  { year: 2019, says: '$14.4B', parts: [3.79, 3.55, 3.15, 3.91] },
  { year: 2020, says: '$14.2B', parts: [2.8, 3.05, 3.85, 4.5] },
  { year: 2021, says: '$22.8B', parts: [4.85, 5.75, 6.08, 6.16] },
  { year: 2022, says: '$22.8B', parts: [6.6, 5.42, 5.0, 5.76] },
  { year: 2023, says: '$22.9B', parts: [5.39, 5.74, 5.82, 5.9] },
  { year: 2024, says: '$25.5B', parts: [6.32, 6.62, 6.79, 5.72] },
  { year: 2025, says: '$25.9B', parts: [5.73, 7.58, 6.97, 5.63] },
]
