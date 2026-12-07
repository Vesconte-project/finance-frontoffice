/**
 * PROTOTYPE FIXTURE (quarterly exploration, round 3, 2026-12-07). Not served by the backend.
 *
 * US consumer prices (CPI-U, all items, annual average, 1982-84 = 100), rounded; 2025 is
 * an estimate. Only for drawing the "vs inflation" lens in the prototype. In production a
 * CPI series would come from the feature store's macro family (`MACRO_SERIES_CPI`, an
 * optional input in `feature_store/macro/config.py`) through a backend route that does not
 * exist yet, and the inflation-only path would be computed there, not in the browser.
 */
export const PROTOTYPE_CPI: Record<number, number> = {
  2011: 224.9, 2012: 229.6, 2013: 233.0, 2014: 236.7, 2015: 237.0, 2016: 240.0, 2017: 245.1, 2018: 251.1,
  2019: 255.7, 2020: 258.8, 2021: 271.0, 2022: 292.7, 2023: 304.7, 2024: 313.7, 2025: 321.5,
}
