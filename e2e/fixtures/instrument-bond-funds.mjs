/**
 * Invented funds that hold the bonds of a page, as the backend sends them (`/v1/instruments/<id>/related` of `yields:` and `credit:`):
 * no name and no figure here is a real one.
 *
 * - `yields:qa-held`          many funds, and a group of those linked to inflation; among them two classes of one fund and each figure that can be missing
 * - `yields:qa-held-few`      fewer than three funds
 * - `yields:qa-held-away`     bonds that no list tells
 * - `yields:qa-held-soon`     still being worked out when first asked for
 * - `yields:qa-held-stuck`    still being worked out however often it is asked for
 * - `yields:qa-held-down`     the backend fails
 * - `yields:qa-held-long`, `-long-few`, `-long-away`, `-long-old`, `-long-down`   the same, long after the page; `-old` is a backend from before these funds
 * - `credit:qa-loans`         two funds, and no page for one of them
 * - `credit:qa-loans-new`     two funds, one of which has no list
 * - `credit:qa-loans-soon`, `credit:qa-loans-stuck`, `credit:qa-loans-long`   as above: the funds are there from the start, and their years are not
 * - `credit:qa-bonds`         a backend from before these figures: the two funds without them
 *
 * Their pages are in `instrument-rates.mjs` and `instrument-markets.mjs`.
 */
const LATE_MS = 1500, SOON_MS = 2500, AGAIN_MS = 10_000
const round = (value, digits = 2) => Number(value.toFixed(digits))
const FROM = '2025-12-24', TO = '2026-12-24'

/** A year with payouts: the longer the bonds, the more it moves. */
function yearOf(place, years) {
  const values = Array.from({ length: 40 }, (_, at) => round(100 + at * 0.09 + Math.sin(at / 5 + place / 9) * years * 0.42 - Math.sin(place / 9) * years * 0.42))
  return { change: { value: round(values.at(-1) - 100, 4), unit: 'percent', from: FROM, to: TO, basis: 'payouts' }, line: { from: FROM, to: TO, values: [100, ...values.slice(1)] } }
}
const sizeOf = (value, date, source = 'filings') => ({ value, currency: 'USD', date, missing: null, source })
const costOf = (value, afterWaivers = false) => ({ value, afterWaivers, prospectus: '2026-04-28' })
const fund = (id, name, place, years, more = {}) => {
  const date = place % 3 ? '2026-09-30' : '2026-08-31'
  return {
    cost: costOf(round(0.0003 + (place % 7) * 0.0004, 4)), netAssets: sizeOf(48_200_000_000 / (place + 1) ** 1.6, date), date,
    ...(years ? { years: years[0], yearsFrom: years[1], yearsTo: years[2] } : {}), currency: 'USD', missing: null, ...yearOf(place, years?.[0] ?? 5),
    instrument: { id, kind: 'fund', name }, tie: null, weeks: 0, basis: null, ...more,
  }
}
const without = (row, ...keys) => Object.fromEntries(Object.entries(row).filter(([key]) => !keys.includes(key)))

const held = (row, linked = false) => ({ ...row, share: 0.98, linked })
const LADDER = Array.from({ length: 11 }, (_, index) => held(fund(`QHL${index + 1}`, `Qa Ladder ${2028 + index} Government Bond ETF`, index + 6, [round(1.4 + index, 1), round(1.1 + index, 1), round(1.8 + index, 1)])))
/** The first class of a fund, and its second: the same bonds. */
const CLASSES = [fund('QHTWA', 'Qa Two Classes Government Fund, Investor Shares', 4, [6.1, 1.4, 9.8]), fund('QHTWB', 'Qa Two Classes Government Fund, Institutional Shares', 4, [6.1, 1.4, 9.8], { cost: costOf(0.0004) })]
const MANY = [
  held(fund('QHBIL', 'Qa Treasury Bill ETF', 0, [0.2, 0.1, 0.5])),
  held(fund('QHSHT', 'Qa Short Government Bond ETF', 1, [1.3, 0.9, 1.9], { cost: costOf(0.0007, true) })),
  ...LADDER.slice(0, 5), ...CLASSES.map((row) => held(row)), ...LADDER.slice(5),
  // Young: no year of prices, no prospectus, and no filed list that says its size.
  held({ ...without(fund('QHNEW', 'Qa New Government Bond ETF', 9, [14.2, 9.6, 19.7], { netAssets: sizeOf(310_000_000, '2026-12-23', 'yahoo') }), 'cost'), currency: null, change: null, line: null }),
  held(fund('QHLNG', 'Qa Long Government Bond ETF', 2, [22.4, 15.3, 28.6])),
  held(fund('QHXLG', 'Qa Longest Government Bond Exchange-Traded Fund of the Whole Market', 3, [26, 22, 29.2])),
  // No day of repayment for enough of its bonds, and a size in no known currency.
  held(fund('QHODD', 'Qa Unsorted Government Bond Fund', 5, null, { noYears: 'few_dated', netAssets: { value: null, currency: null, date: '2026-09-30', missing: 'currency_unknown', source: 'filings' } })),
  held(fund('QHIST', 'Qa Short Inflation-Linked Bond ETF', 7, [2.6, 0.8, 4.4]), true),
  held(fund('QHIAL', 'Qa Inflation-Linked Bond ETF', 5, [7.2, 1.6, 19.4]), true),
  held(fund('QHILG', 'Qa Long Inflation-Linked Bond ETF', 11, [21.3, 15.1, 28.1]), true),
]
const LOANS = [
  { ...fund('QLSAF', 'Qa Safer Company Bond ETF', 1, [12.8, 3.1, 27.4]), role: 'fund_high_grade' },
  { ...fund('QLRSK', 'Qa Riskier Company Bond ETF', 4, [4.3, 2.2, 6.6]), role: 'fund_high_yield' },
].map((row, index) => ({ ...row, instrument: { ...row.instrument, hasPage: index === 0 } }))
const unsaid = (rows) => rows.map((row) => without(row, 'years', 'yearsFrom', 'yearsTo'))

const asked = new Map()
/** Being worked out for a while after it is first asked for. */
function isSoon(id) {
  const now = Date.now(), first = asked.get(id)
  if (first === undefined || now - first > AGAIN_MS) { asked.set(id, now); return true }
  return now - first < SOON_MS
}
const yields = (more) => ({ own: null, peers: [], pending: [], ...more }), credit = (peers, pending = []) => ({ own: { currency: null, missing: 'no_return', change: null, line: null }, peers, pending })
const ANSWERS = {
  'yields:qa-held': () => yields({ peers: MANY }),
  'yields:qa-held-few': () => yields({ noFunds: 'few_funds' }),
  'yields:qa-held-away': () => yields({ noFunds: 'not_here' }),
  'yields:qa-held-soon': (id) => yields(isSoon(id) ? { pending: ['bonds'] } : { peers: MANY }),
  'yields:qa-held-stuck': () => yields({ pending: ['bonds'] }),
  'yields:qa-held-down': null,
  'yields:qa-held-old': () => yields({}),
  'credit:qa-loans': () => credit(LOANS),
  'credit:qa-loans-new': () => credit([LOANS[0], { ...without(unsaid(LOANS)[1], 'cost', 'netAssets', 'date'), noYears: 'no_list' }]),
  'credit:qa-loans-soon': (id) => (isSoon(id) ? credit(unsaid(LOANS), ['bonds']) : credit(LOANS)),
  'credit:qa-loans-stuck': () => credit(unsaid(LOANS), ['bonds']),
  'credit:qa-bonds': () => credit(unsaid(LOANS).map((row) => without(row, 'cost', 'netAssets', 'date'))),
}

/** `{ status, body, delayMs }`, or null for another address. */
export function instrumentBondFundsFixture(path) {
  const id = decodeURIComponent(path.match(/^\/v1\/instruments\/([^/]+)\/related$/)?.[1] ?? ''), late = id.includes('-long'), like = id.replace('-long', '')
  if (!Object.hasOwn(ANSWERS, like)) return null
  const delayMs = late ? LATE_MS : 0
  if (!ANSWERS[like]) return { status: 500, body: { detail: 'fixture failure' }, delayMs }
  return { status: 200, body: structuredClone({ instrument: { id, kind: id.split(':')[0], name: 'Qa bonds' }, ...ANSWERS[like](id) }), delayMs }
}
