/**
 * BP: sales and other operating revenues in millions, by financial year, Forms 20-F (CIK 0000313807). 2019 and 2020 as
 * restated in the report filed March 18, 2022; 2025 from the one filed March 6, 2026 (0000313807-26-000006).
 */
export const BP: readonly (readonly [year: number, millions: number])[] = [[2019, 159307], [2020, 105944], [2021, 157739], [2022, 241392], [2023, 210130], [2024, 189185], [2025, 189335]]

/** Millions as billions, half up, counted in whole numbers so that 24,250 is 24.3. */
export function billions(millions: number, digits: 0 | 1 | 2): string {
  const unit = 10 ** (3 - digits)
  return (Math.floor((millions + unit / 2) / unit) / 10 ** digits).toFixed(digits)
}
