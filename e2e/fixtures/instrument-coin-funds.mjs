/**
 * Invented funds that hold a coin, as the backend sends them (`funds` of `/v1/instruments/<id>/related` of `crypto:`): no name and no
 * figure here is a real one. The coins that have them are in `instrument-markets.mjs`.
 */
const FROM = '2025-12-24', TO = '2026-12-24'
const round = (value, digits = 2) => Number(value.toFixed(digits))
/** `year`: percent, or null for a fund whose prices do not cover it. */
const FUNDS = [
  { id: 'QCLNG', name: 'Qa Bit Genuine Exchange-Traded Trust of the Whole Market Two', hasPage: true, size: 33_800_000_000, year: -12.3456 },
  { id: 'QCWAI', name: 'Qa Bit Trust', hasPage: true, size: 12_640_000_000, date: '2026-12-22', year: -12.1, cost: { value: 0.0025, afterWaivers: true, prospectus: '2026-04-28' } },
  { id: 'QCOLD', name: 'Qa First Bit Trust ETF', hasPage: false, size: 11_020_000_000, date: '2026-09-30', source: 'filings', year: -13.4021, cost: { value: 0.015, afterWaivers: false, prospectus: '2026-02-11' } },
  { id: 'QCNEW', name: 'Qa New Bit ETF', hasPage: true, size: 940_000_000, year: null },
  { id: 'QCSML', name: 'Qa Small Bit ETF', hasPage: false, size: 4_200_000, date: '2026-12-01', year: 3.25 },
  { id: 'QCNOS', name: 'Qa Bit Fund Without a Size', hasPage: true, size: null, year: -12.7 },
  // One that the registry holds and does not know yet.
  { id: 'QCUNK', name: null, kind: 'unclassified', hasPage: false, size: null, year: null },
]
/** How many of them, in a money that is worth `rate` dollars. Without a rate there is a size, and not in that money. */
export const coinFunds = (count, currency, rate) => ({ funds: FUNDS.slice(0, count).map(({ id, name, kind = 'fund', hasPage, size, date = '2026-12-23', source = 'yahoo', year, cost }, place) => {
  const known = year !== null && rate !== null, from = { from: FROM, to: TO }
  return {
    instrument: { id, kind, name, hasPage }, currency, missing: rate === null && year !== null ? 'no_rate' : null,
    change: known ? { value: year, unit: 'percent', ...from, basis: 'payouts' } : null,
    line: known ? { ...from, values: Array.from({ length: 40 }, (_, at) => round(100 + year * at / 39 + 14 * Math.sin(at / 5) * (1 - at / 39) + (at % 39 ? place / 10 : 0))) } : null,
    tie: null, weeks: 0, basis: null, ...(cost ? { cost } : {}),
    ...(size === null ? {} : { netAssets: rate === null ? { value: null, currency, date, missing: 'no_rate', source } : { value: size / rate, currency, date, missing: null, source } }),
  }
}) })
export const NO_COIN_FUNDS = { funds: [], noFunds: 'few_funds' }
