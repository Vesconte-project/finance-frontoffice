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
  1990: 130.7, 1991: 136.2, 1992: 140.3, 1993: 144.5, 1994: 148.2, 1995: 152.4, 1996: 156.9, 1997: 160.5,
  1998: 163.0, 1999: 166.6, 2000: 172.2, 2001: 177.1, 2002: 179.9, 2003: 184.0, 2004: 188.9, 2005: 195.3,
  2006: 201.6, 2007: 207.3, 2008: 215.3, 2009: 214.5, 2010: 218.1,
  2011: 224.9, 2012: 229.6, 2013: 233.0, 2014: 236.7, 2015: 237.0, 2016: 240.0, 2017: 245.1, 2018: 251.1,
  2019: 255.7, 2020: 258.8, 2021: 271.0, 2022: 292.7, 2023: 304.7, 2024: 313.7, 2025: 321.5,
}

/**
 * PROTOTYPE FIXTURE (round 6, 2026-12-07). Euro-area consumer prices (HICP), yearly change,
 * rounded. Inflation is read in the reporting currency's own index: a company that reports
 * in EUR is compared with euro-area prices, never with US CPI.
 */
export const PROTOTYPE_HICP_CHANGE: Record<number, number> = {
  2000: 0.021, 2001: 0.024, 2002: 0.023, 2003: 0.021, 2004: 0.022, 2005: 0.022, 2006: 0.022, 2007: 0.021,
  2008: 0.033, 2009: 0.003, 2010: 0.016, 2011: 0.027, 2012: 0.025, 2013: 0.013, 2014: 0.004, 2015: 0.002,
  2016: 0.002, 2017: 0.015, 2018: 0.018, 2019: 0.012, 2020: 0.003, 2021: 0.026, 2022: 0.084, 2023: 0.054,
  2024: 0.024, 2025: 0.021,
}

/** Yearly consumer-price change in a currency's own index, from the fixtures; null when there is none. */
export function prototypeInflation(currency: string | null, year: number): number | null {
  if (currency === 'EUR') return PROTOTYPE_HICP_CHANGE[year] ?? null
  if (currency === 'USD') {
    const now = PROTOTYPE_CPI[year]
    const before = PROTOTYPE_CPI[year - 1]
    return now === undefined || before === undefined ? null : now / before - 1
  }
  return null
}
