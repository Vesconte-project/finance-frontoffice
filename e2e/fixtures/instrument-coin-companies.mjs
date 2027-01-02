/**
 * Invented companies that hold a coin, as the backend sends them (`holders` of `/v1/instruments/<id>/related` of `crypto:`): no name
 * and no figure here is a real one. The coins that have them are in `instrument-markets.mjs`.
 */
const paper = (code, form) => `https://example.org/filings/${code.toLowerCase()}/${form.toLowerCase().replace(/\W/g, '')}`
const later = (code, filedOn) => ({ form: '10-Q', filedOn, reason: 'without_figures', documentUrl: `${paper(code, '10-Q')}-later` })
/** One for each thing that a row can say, in the order of the backend: the most coins first, then those without a number, by name. */
const COMPANIES = [
  { id: 'QHMIN', name: 'Qa Harbour Digital Mining Holdings International, Inc.', units: 41250, value: 3_402_118_000, note: 'Includes coins loaned or pledged as collateral' },
  { id: 'QHTRE', name: 'Qa Treasury Corp', units: 12034.5678, value: 992_400_000, date: '2026-06-30', form: '10-K', filedOn: '2026-08-14', refusedReport: later('QHTRE', '2026-11-12') },
  { id: 'QHCAD', name: 'Qa Northern Vaults Ltd.', units: 0.04217, value: 3478, currency: 'CAD' },
  { id: 'QHNIL', name: 'Qa Former Holder PLC', units: 0, value: 0 },
  { id: 'QHNOT', name: 'Qa Payments Group', missing: 'not_stated', refusedReport: later('QHNOT', '2026-12-02') },
  { id: 'QHOLD', name: 'Qa Quiet Software', missing: 'report_too_old', date: '2025-03-31', form: '10-K', filedOn: '2025-05-20' },
  { id: 'QHODD', name: 'Qa Uneven Figures Co.', missing: 'not_confirmed' },
]
const row = ({ id, name, units = null, value = null, currency = 'USD', date = '2026-09-30', form = '10-Q', filedOn = '2026-11-05', missing = null, note = null, refusedReport = null }) => ({
  company: { id, kind: 'company', name }, units, value: missing ? null : { value, currency }, date: missing ? null : date, missing, note,
  report: { form, periodEnd: date, filedOn, documentUrl: paper(id, form) }, refusedReport,
})
const MOST = 60
/** The first `total` of them; past those above, more of the same kind. */
export function coinCompanies(total, { notChecked = 3, coinNotNamed = 2 } = {}) {
  const all = total <= COMPANIES.length ? COMPANIES.slice(0, total) : Array.from({ length: total }, (_, at) => ({ id: `QHM${at}`, name: `Qa Holder ${at + 1}`, units: 9000 - at * 100, value: (9000 - at * 100) * 82_500 }))
  return { holders: { missing: null, count: total, more: total > MOST, companies: all.slice(0, MOST).map(row), notChecked, coinNotNamed } }
}
export const NO_COIN_COMPANIES = (missing) => ({ holders: { missing, count: missing === 'unavailable' ? null : 0, more: false, companies: [], notChecked: missing === 'none_reviewed' ? 3 : null, coinNotNamed: missing === 'none_reviewed' ? 2 : null } })
